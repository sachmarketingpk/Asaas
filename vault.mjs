const db = new Promise((resolve,reject) => {
  const open = indexedDB.open('property-workspace',1);
  open.onupgradeneeded = () => open.result.createObjectStore('vault');
  open.onsuccess = () => resolve(open.result);
  open.onerror = () => reject(open.error);
});

let vaultRecord = 'active';
export function selectPasswordVault(email,companyId) {
  vaultRecord = 'password:' + JSON.stringify([email,companyId]);
}
export async function getVault() {
  const record = vaultRecord;
  const connection = await db;
  return new Promise((resolve,reject) => {
    const request = connection.transaction('vault').objectStore('vault').get(record);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getRecoveryVaults(email, companyId) {
  const record = 'password:' + JSON.stringify([email, companyId]);
  const prefix = 'recovery:' + JSON.stringify([record]).slice(0, -1) + ',';
  const connection = await db;
  return new Promise((resolve, reject) => {
    const request = connection.transaction('vault').objectStore('vault')
      .getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putVault(value,expected,keepPrevious=false) {
  const record = vaultRecord;
  const connection = await db;
  return new Promise((resolve,reject) => {
    const tx = connection.transaction('vault','readwrite',{durability:'strict'});
    const values = tx.objectStore('vault');
    let conflict = false;
    const current = values.get(record);
    current.onsuccess = () => {
      if (current.result?.generation !== expected) {
        conflict = true;
        tx.abort();
      } else if (value) {
        if (keepPrevious && current.result) {
          values.add(current.result, 'recovery:' + JSON.stringify([record,current.result.generation]));
        }
        const biometric = !keepPrevious && value.biometric === undefined && current.result?.biometric;
        const fastPin=!keepPrevious && value.fastPin===undefined ? current.result?.fastPin : value.fastPin;
        values.put({...value,...(biometric?{biometric}:{}),fastPin},record);
      }
      else values.delete(record);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(conflict ? new Error('Another tab changed this workspace. Lock and reopen it.') :
      tx.error ?? new Error('Local save rolled back'));
    tx.onerror = () => reject(tx.error);
  });
}

async function derivePinKey(pin,salt,extractable=false) {
  const source = await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},
    source,{name:'AES-GCM',length:256},extractable,['encrypt','decrypt']);
}

export const makeKey = (pin,salt) => derivePinKey(pin,salt);

export async function seal(key,salt,data,expected,biometric,keepPrevious=false) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,
    new TextEncoder().encode(JSON.stringify(data)));
  const generation = crypto.randomUUID();
  await putVault({salt,iv,ciphertext,generation,biometric},expected,keepPrevious);
  return generation;
}

export async function unlock(pin,vault) {
  const key = await makeKey(pin,vault.salt);
  try { return await openWithKey(key,vault); }
  catch { throw new Error('Account password is incorrect or saved data is damaged'); }
}

async function openWithKey(key,vault) {
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:vault.iv},key,vault.ciphertext);
  return {key,data:JSON.parse(new TextDecoder().decode(plain))};
}

export function canUseDeviceUnlock() {
  return Boolean(globalThis.isSecureContext&&globalThis.PublicKeyCredential&&navigator.credentials?.get);
}

const randomBytes = size => crypto.getRandomValues(new Uint8Array(size));

async function deviceKey(credentialId,seed,signal) {
  const credential=await navigator.credentials.get({signal,publicKey:{
    challenge:randomBytes(32),timeout:60000,userVerification:'required',
    allowCredentials:[{type:'public-key',id:credentialId}],
    extensions:{prf:{eval:{first:seed}}}
  }});
  const output=credential?.getClientExtensionResults().prf?.results?.first;
  const returned=credential&&new Uint8Array(credential.rawId);
  const expected=new Uint8Array(credentialId);
  if (!returned||returned.length!==expected.length||!expected.every((byte,index)=>byte===returned[index])||output?.byteLength!==32)
    throw new Error('This browser or passkey provider did not return the encryption key needed for device unlock. Your CRM PIN still works.');
  return crypto.subtle.importKey('raw',output,'AES-GCM',false,['wrapKey','unwrapKey']);
}

export async function enableDeviceUnlock(password,vault,accountLabel) {
  if (!canUseDeviceUnlock()||!await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    throw new Error('This browser or device does not support built-in device unlock.');
  const pinKey=await derivePinKey(password,vault.salt,true);
  try { await openWithKey(pinKey,vault); }
  catch { throw new Error('Account password is incorrect or saved data is damaged'); }
  const seed=randomBytes(32);
  const credential=await navigator.credentials.create({publicKey:{
    rp:{name:'Property Workspace CRM'},
    user:{id:randomBytes(32),name:accountLabel,displayName:accountLabel},
    challenge:randomBytes(32),timeout:60000,attestation:'none',
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},
    extensions:{prf:{eval:{first:seed}}}
  }});
  if (!credential?.rawId) throw new Error('Device verification was cancelled. You can still use your CRM PIN.');
  // Confirm the credential can derive the encryption key during unlock,
  // even when the browser omits the PRF result or flag during creation.
  const credentialId=credential.rawId;
  const wrappingKey=await deviceKey(credentialId,seed);
  const iv=randomBytes(12);
  const wrappedKey=await crypto.subtle.wrapKey('raw',pinKey,wrappingKey,{name:'AES-GCM',iv});
  const generation=crypto.randomUUID();
  await putVault({...vault,biometric:{credentialId,seed,iv,wrappedKey},generation},vault.generation);
  return generation;
}

export async function removeDeviceUnlock(vault) {
  const generation=crypto.randomUUID();
  await putVault({...vault,biometric:null,generation},vault.generation);
  return generation;
}

export async function unlockWithDevice(vault,signal) {
  if (!vault?.biometric||!canUseDeviceUnlock()) throw new Error('Use your CRM PIN to open this device.');
  const {credentialId,seed,iv,wrappedKey}=vault.biometric;
  const wrappingKey=await deviceKey(credentialId,seed,signal);
  const key=await crypto.subtle.unwrapKey('raw',wrappedKey,wrappingKey,{name:'AES-GCM',iv},
    'AES-GCM',false,['encrypt','decrypt']);
  return openWithKey(key,vault);
}

export async function clearVault(expected) { await putVault(null,expected); }

export async function enableQuickPin(pin,password,vault) {
  if (!/^\d{6}$/.test(pin) || /^(\d)\1{5}$/.test(pin) || ['123456','654321'].includes(pin))
    throw new Error('Choose a less predictable six-digit PIN.');
  const original=await derivePinKey(password,vault.salt,true);
  try {await openWithKey(original,vault);}
  catch {throw new Error('Current password is incorrect.');}
  const salt=randomBytes(16);
  const iv=randomBytes(12);
  const wrappingKey=await derivePinKey(pin,salt);
  const rawKey=await crypto.subtle.exportKey('raw',original);
  const wrappedKey=await crypto.subtle.encrypt({name:'AES-GCM',iv},wrappingKey,rawKey);
  const generation=crypto.randomUUID();
  await putVault({...vault,generation,fastPin:{salt,iv,wrappedKey}},vault.generation);
  return generation;
}

export async function unlockWithQuickPin(pin,vault) {
  if (!/^\d{6}$/.test(pin) || !vault?.fastPin) throw new Error('Enter your six-digit device PIN.');
  const {salt,iv,wrappedKey}=vault.fastPin;
  try {
    const wrappingKey=await derivePinKey(pin,salt);
    const rawKey=await crypto.subtle.decrypt({name:'AES-GCM',iv},wrappingKey,wrappedKey);
    const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['encrypt','decrypt']);
    return await openWithKey(key,vault);
  } catch {throw new Error('Device PIN is incorrect or the saved workspace changed.');}
}
