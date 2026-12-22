function unescapeValue(value) {
  return value.replace(/\\([nN,;\\])/g, (_, char) => char.toLowerCase() === 'n' ? '\n' : char);
}

function decodeContactValue(value, metadata) {
  if (!/;ENCODING="?QUOTED-PRINTABLE"?(?:;|$)/i.test(metadata)) return value;
  const charset = metadata.match(/;CHARSET="?([^";]+)"?/i)?.[1] || 'utf-8';
  const bytes = new TextEncoder().encode(value);
  const decoded = [];
  for (let i = 0; i < bytes.length; i++) {
    const hex = String.fromCharCode(...bytes.subarray(i + 1, i + 3));
    if (bytes[i] === 61 && /^[0-9a-f]{2}$/i.test(hex)) {
      decoded.push(Number.parseInt(hex,16));
      i += 2;
    } else decoded.push(bytes[i]);
  }
  try { return new TextDecoder(charset).decode(Uint8Array.from(decoded)); }
  catch { return new TextDecoder().decode(Uint8Array.from(decoded)); }
}

export function parseContacts(text) {
  const cards = [];
  let card;
  let hasMobile = false;
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  for (let index = 0; index < lines.length; index++) {
    let line = lines[index];
    const quoted = /;ENCODING="?QUOTED-PRINTABLE"?(?:;|:)/i.test(line.split(':')[0] + ':');
    while (index + 1 < lines.length) {
      const next = lines[index + 1];
      if (quoted && line.endsWith('=')) line = line.slice(0,-1) + next.replace(/^[ \t]/,'');
      else if (/^[ \t]/.test(next)) line += next.slice(1);
      else break;
      index++;
    }
    if (/^BEGIN:VCARD$/i.test(line)) {
      card = {name:'', phone:'', email:''};
      hasMobile = false;
      continue;
    }
    if (!card) continue;
    if (/^END:VCARD$/i.test(line)) {
      if (card.name || card.phone || card.email) cards.push(card);
      card = undefined;
      continue;
    }
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const metadata = line.slice(0, separator);
    const property = metadata.split(';')[0].split('.').pop().toUpperCase();
    const raw = decodeContactValue(line.slice(separator + 1), metadata);
    const value = unescapeValue(raw).trim();
    if (!value) continue;
    if (property === 'FN') card.name = value;
    if (property === 'N' && !card.name) {
      const [family, given, additional] = raw.split(/(?<!\\);/).map(unescapeValue);
      card.name = [given, additional, family].filter(Boolean).join(' ');
    }
    if (property === 'TEL') {
      const mobile = /(?:^|[;=,"])(?:CELL|MOBILE)(?=[;,"]|$)/i.test(metadata);
      if (!card.phone || (mobile && !hasMobile)) {
        card.phone = value.replace(/^tel:/i, '').split(';')[0];
        hasMobile = mobile;
      }
    }
    if (property === 'EMAIL' && !card.email) card.email = value.replace(/^mailto:/i, '');
  }
  return cards;
}

function localPhone(digits) {
  return digits.replace(/^(?:0092|92)0?(?=[1-9]\d{8,9}$)/,'0');
}

function phoneKey(value) {
  const digits = String(value || '').replace(/[^0-9]/g,'');
  return localPhone(digits);
}

export function matchingClients(records, details) {
  const phone = phoneKey(details.phone);
  const email = String(details.email || '').trim().toLowerCase();
  if (!phone && !email) return [];
  return records.filter(({values}) => (phone && phoneKey(values.phone) === phone) ||
    (email && String(values.email || '').trim().toLowerCase() === email));
}

export function isPhoneMatch(client, details) {
  const phone = phoneKey(details.phone);
  return Boolean(phone && phoneKey(client.values.phone) === phone);
}

export function searchContacts(cards, value) {
  const query = value.trim().toLowerCase();
  const phone = /^[+\d\s().-]+$/.test(query) ? query.replace(/\D/g,'') : '';
  return cards.map((card,index)=>({card,index})).filter(({card}) =>
    !query || [card.name,card.phone,card.email].some(field=>field.toLowerCase().includes(query)) ||
    (phone && phoneIncludes(card.phone,phone)));
}

function phoneIncludes(value,query) {
  const digits = value.replace(/\D/g,'');
  if (digits.includes(query) || localPhone(digits).includes(localPhone(query))) return true;
  if (!/^0\d{10}$/.test(localPhone(digits))) return false;
  const national = localPhone(digits).slice(1);
  return ['92','0092'].some(prefix=>(prefix+national).includes(query));
}

export function bindClientContacts(form) {
  const picker = form.querySelector('[data-pick-contact]');
  if (!picker) return;
  const file = form.querySelector('[data-contact-file]');
  const list = form.querySelector('[data-contact-list]');
  const search = form.querySelector('[data-contact-search]');
  const status = form.querySelector('[data-contact-status]');
  const contacts = navigator.contacts;
  let cards = [];
  let importVersion = 0;
  let appliedValues;
  const names = ['name','phone','email'];
  const isOpen = () => form.isConnected && (form.closest('dialog')?.open ?? true);
  const isCurrent = version => version === importVersion && isOpen();

  function fill(contact) {
    if (!contact || !isOpen()) return false;
    const fields = names.map(name => form.elements.namedItem(name));
    const current = fields.map(field => field.value);
    const incoming = names.map(name => (contact[name] || '').slice(0, name === 'name' ? 160 : undefined));
    const replacesManualDetails = current.some((value,index) =>
      value.trim() && value !== appliedValues?.[index] && value !== incoming[index]);
    if (replacesManualDetails && !window.confirm('Replace the name, phone and email with this contact?')) return false;
    fields.forEach((field,index) => {
      if (field.value === incoming[index]) return;
      field.value = incoming[index];
      field.dispatchEvent(new Event('input', {bubbles:true}));
    });
    appliedValues = fields.map(field => field.value);
    status.textContent = 'Contact added to the form. Review the details before saving.';
    return true;
  }

  function resetList() {
    cards = [];
    list.hidden = true;
    search.hidden = true;
    search.value = '';
    list.replaceChildren();
    status.textContent = '';
  }

  picker.hidden = typeof contacts?.select !== 'function';
  picker.onclick = async () => {
    const version = ++importVersion;
    try {
      const [selected] = await contacts.select(['name','tel','email'], {multiple:false});
      if (selected && isCurrent(version) && fill({name:selected.name?.[0], phone:selected.tel?.[0], email:selected.email?.[0]})) {
        resetList();
        status.textContent = 'Contact added to the form. Review the details before saving.';
      }
    } catch (error) {
      if (isCurrent(version) && error.name !== 'AbortError') status.textContent = 'Contact access is unavailable here. Import a .vcf file instead.';
    }
  };
  form.querySelector('[data-import-contact]').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    const version = ++importVersion;
    resetList();
    try {
      if (selected.size > 5_000_000) throw new Error('Choose a .vcf file under 5 MB.');
      const contents = await selected.text();
      if (!isCurrent(version)) return;
      cards = parseContacts(contents);
      if (!cards.length) throw new Error('No contacts found in this .vcf file.');
      if (cards.length === 1) return fill(cards[0]);
      search.hidden = false;
      showResults();
    } catch (error) {
      if (isCurrent(version)) status.textContent = error.message;
    }
  };
  function showResults() {
    const matches = searchContacts(cards, search.value);
    list.hidden = !matches.length;
    list.replaceChildren(new Option('Choose a contact', ''));
    const options = document.createDocumentFragment();
    for (const {card,index} of matches.slice(0,200)) {
      options.append(new Option([card.name,card.phone || card.email].filter(Boolean).join(' · '), String(index)));
    }
    list.append(options);
    status.textContent = !matches.length ? 'No matching contacts.' : matches.length > 200
      ? 'Showing 200 of '+matches.length+' contacts. Search to narrow the list.'
      : 'Choose a contact to fill the client form.';
  }
  search.oninput = showResults;
  search.onkeydown = event => { if (event.key === 'Enter') event.preventDefault(); };
  list.onchange = () => {
    if (list.value !== '' && !fill(cards[Number(list.value)])) list.value = '';
  };
}
