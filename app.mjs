import {briefingRows,speakOffice,voiceCommand} from './office-voice.mjs';
import {surveySocieties,surveyCategories,surveySizes,surveyTerms,surveySources,surveyDealChecks,surveyLegal,surveyPossession,surveyDemand,surveyWeights,surveyFields,surveyScore,surveyNormalize,surveyFilter,surveyComparison,surveyRank,surveyBuyerMatches} from './core/market-survey.mjs';
import {applyRecordView,recordView,recordViewControls,saveRecordView} from './catalog-view.mjs';
import {bindClientContacts,matchingClients,isPhoneMatch} from './client-contacts.mjs';
import {API_URL,GOOGLE_CLIENT_ID} from './config.mjs';
import {applyCommand,attendanceByShift,bookingBalance,campaignReport,closingBalances,leadSourceReport,matchingPlots,monthlyPayroll,modules,officeForecast,permitted,planAllows,scheduleBalances,stages} from './core/workspace.mjs';
import {trialBalance} from './core/ledger.mjs';
import {getVault,getRecoveryVaults,selectPasswordVault,makeKey,seal,unlock,clearVault,canUseDeviceUnlock,enableDeviceUnlock,removeDeviceUnlock,unlockWithDevice,enableQuickPin,unlockWithQuickPin} from './vault.mjs';

const one = (selector,root=document) => root.querySelector(selector);
const app = one('#app');
const modal = one('#dialog');
const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[char]);
const today = () => new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
const icon = {
  dashboard:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  crm:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 3a4 4 0 0 1 0 8',
  inventory:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  sales:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  finance:'M3 8h18l-9-5z M6 10v7 M12 10v7 M18 10v7 M3 20h18',
  work:'M9 6h11 M9 12h11 M9 18h11 M3 6l1 1 2-2 M3 12l1 1 2-2 M3 18l1 1 2-2',
  settings:'M10 3h4l1 3 3 1 3 3v4l-3 1-1 3-3 3h-4l-1-3-3-1-3-3v-4l3-1 1-3z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  search:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l5 5',
  fingerprint:'M3 12a9 9 0 0 1 18 0m-15 1v-1a6 6 0 0 1 12 0c0 3-1 6-2 8m-7-3c.7-2 .8-3 .8-5a2.2 2.2 0 0 1 4.4 0c0 4-1 7-2.2 9m-7-5 1 2m13-3 .4 3',
  lock:'M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4', back:'M19 12H5m7-7-7 7 7 7',
  arrow:'M4 12h15 M13 6l6 6-6 6', sync:'M20 7a8 8 0 0 0-13-2L4 8m0-5v5h5 M4 17a8 8 0 0 0 13 2l3-3m0 5v-5h-5',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  download:'M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4', plus:'M12 5v14 M5 12h14', calendar:'M4 6h16v14H4z M8 3v6m8-6v6M4 10h16',
  menu:'M4 6h16M4 12h16M4 18h16', close:'M5 5l14 14M19 5L5 19'
};
const svg = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(icon[name] ?? icon.work)+'"/></svg>';
const groups = {
  dashboard:['Dashboard',[]],crm:['CRM',['enquiries','leads','clients','dealers','leadSources','campaigns','campaignSpend','campaignAnalytics','plotMatchAlerts']],
  inventory:['Inventory',['inventory','marketSurvey','verifiedMaps','documents']],sales:['Sales',['booking','payments','commissions','approvals','dealFiles','salesVisits','visitRequests']],
  finance:['Finance',['finance','dailyClose','officePayments','expenses','homeExpenses','vouchers','accounts','budgets','reportViews','audit']],
  work:['Work',['followups','tasks','staff','staffChat','attendance','payroll','templates']],
  settings:['Settings',['design','company','members','alerts','billing','health','connections','tickets']]
};
const labels = {campaignAnalytics:'Campaign Analytics',visitRequests:'Visit Requests',plotMatchAlerts:'Plot Match Alerts',leadSources:'Lead Sources',dailyClose:'Daily Closing',staffChat:'Staff Chat',finance:'Reports',design:'Design Center',company:'Company',health:'Health & backup',connections:'Lead connections',platform:'Platform admin'};
const title = id => labels[id] ?? modules[id]?.name ?? 'Dashboard';
const statuses = ['Available','On Hold','Booked','Sold'];
const options = {
  stage:stages,status:['Open','In progress','Done'],source:['Walk-in','Referral','Facebook','Instagram','WhatsApp','Website','Google Business','Other'],
  cash:['cash','bank','jazzcash','easypaisa'],frequency:['monthly','weekly','quarterly'],
  role:['Admin','Manager','Accountant','Sales Agent','Dealer','Viewer','Client','Chat Only','Chat Client']
};
const amountKeys = new Set(['price','salary','budget','amount']);
const displayDate = value => value ? new Date(value).toLocaleString() : '—';
let saved, key, salt, generation, workspace, session, actor, authEmail = '', emailRequested = false;
let route = 'dashboard', filter = '', statusFilter = '', sort = 'recent', limit = 50, pipeline = false;
let queuedSyncTimer;
let syncRunning = false, writing = false, nextRetry = 0, retryDelay = 1000, onlineError = '';
let passwordMode=false, resetPasswordMode=false, staffCodeMode=false;
let reportFrom='',reportTo='',dashboardFrom='',dashboardTo='';
let pinTries = 0, nextPin = 0, firstResult, openedAt = 0, activityAt = Date.now(), updateWorker;
let followupView='All';
const sessionRecordViews=new Map();
const viewFor=section=>sessionRecordViews.get(section) ?? recordView(section);
let versionCounter = 0, themePreview = null, historyReady = false, lockQueued = false;
let scrollPositions = new Map();
let dialogDirty = false;
let installPrompt;
let camera;
let superRows = null;
let workspaceChoices = [];
let resumeRequested = false;
let deviceUnlockEnabled = false;
let deviceUnlockAttempt;

let currencyFormatter;
let formattedCurrency;
function amount(cents) {
  const currency = workspace?.currency ?? 'PKR';
  if (currency !== formattedCurrency) {
    currencyFormatter = new Intl.NumberFormat('en-PK',{style:'currency',currency,
      maximumFractionDigits:2,minimumFractionDigits:0});
    formattedCurrency = currency;
  }
  return currencyFormatter.format(Number(cents ?? 0)/100);
}
function cents(value) {
  const text = String(value ?? '0').trim() || '0';
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Enter a valid amount with up to two decimal places');
  const [whole,fraction=''] = text.split('.');
  const n = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
  if (!Number.isSafeInteger(n)) throw new Error('Amount is too large');
  return n;
}

function toast(message) {
  const node = one('#toast');
  node.textContent = message;
  node.classList.add('shown');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('shown'),4500);
}

function errorText(error) {return error instanceof Error ? error.message : String(error);}
function download(name,blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),12000);
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"','""') + '"';
}

async function api(action,extra={},token=session?.token) {
  if (!navigator.onLine) throw new Error('You are offline');
  if (!API_URL) throw new Error('This web build needs an Apps Script deployment URL in config.mjs');
  const timeout = action==='sync' ? 40000 :
    ['startEmail','publicChatCode','publicChatVerify'].includes(action) ? 50000 : 18000;
  const controller = new AbortController();
  const deadline = setTimeout(()=>controller.abort(),timeout);
  try {
    const response = await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},
      credentials:'omit',body:JSON.stringify({action,token,...extra}),signal:controller.signal});
    if (!response.ok) throw new Error('Cloud request failed (' + response.status + ')');
    let payload;
    try { payload=await response.json(); }
    catch (error) {
      if (controller.signal.aborted) throw error;
      throw new Error('Invalid cloud response. Check the Apps Script deployment.');
    }
    if (!payload || typeof payload.ok!=='boolean') throw new Error('Invalid cloud response. Check the Apps Script deployment.');
    if (!payload.ok) throw new Error(payload.error);
    return payload.data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(action==='sync' ? 'Sync timed out. The app will retry.' : 'The cloud request timed out. Try again.');
    }
    if (action==='sync' && error instanceof TypeError) {
      throw new Error('Connection to Apps Script failed. The app will retry.');
    }
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

const activeRows=new WeakMap();
const recordIndexes=new WeakMap();
const noRecords=[];
function active(section) {
  const records=workspace?.collections?.[section];
  if (!records) return noRecords;
  if (!activeRows.has(records)) activeRows.set(records,records.filter(item=>!item.deletedAt));
  return activeRows.get(records);
}

function plotHold(row) {
  return row?.plotHold?.expiresAt>Date.now() ? row.plotHold : null;
}

let holdRefreshAt=0;
function plotStatus(row) {
  const hold=plotHold(row);
  if (hold && (!holdRefreshAt || hold.expiresAt<holdRefreshAt)) holdRefreshAt=hold.expiresAt;
  return hold ? 'Held' : row.values.status;
}

function plotAvailable(row) {
  return row.values.status==='Available' && !plotHold(row);
}

function available(id) {return availableFor(id,actor);}

function availableFor(id,subject) {
  if (['suppliers','stock','purchases'].includes(id)) return false;
  if (saved?.revoked) return id==='health';
  if (chatOnly(subject)) return id==='staffChat' && canOpenStaffChat(subject);
  if (id === 'dashboard' || ['design','health'].includes(id)) return true;
  if (id === 'staffChat') return canOpenStaffChat(subject);
  if (id === 'visitRequests') return ['Owner','Admin'].includes(subject?.role);
  if (id === 'plotMatchAlerts') return planAllows(workspace?.subscription?.plan,'alerts') &&
    permitted(subject,'leads','view') && permitted(subject,'inventory','view');
  if (id === 'campaignAnalytics') return permitted(subject,'campaignSpend','view');
  if (id === 'leadSources') return permitted(subject,'leads','view');
  if (id === 'connections') return ['Owner','Admin'].includes(subject?.role);
  if (id === 'platform') return session?.superAdmin === true;
  if (!planAllows(workspace?.subscription?.plan,id)) return false;
  if (id === 'company') return permitted(subject,'alerts','edit');
  if (id === 'finance' || id === 'dailyClose') return permitted(subject,'vouchers','view');
  return permitted(subject,id,'view');
}

function info(section,id) {
  const rows=active(section);
  if (!recordIndexes.has(rows)) recordIndexes.set(rows,new Map(rows.map(row=>[row.id,row])));
  return recordIndexes.get(rows).get(id)?.values.name ?? '—';
}
function choices(section) {return active(section).map(row => [row.id,row.values.name]);}

function applyLocal(state,command) {
  if (['holdPlot','releasePlot'].includes(command.type)) return state;
  const hasAccounts = state.accounts.length > 0;
  const prepared = !hasAccounts && ['book','receipt'].includes(command.type) ? {
    ...state,accounts:[['cash','Asset'],['bank','Asset'],['jazzcash','Asset'],
      ['easypaisa','Asset'],['ar','Asset'],['sales','Income']].map(([id,type]) => ({id,type}))
  } : state;
  const result = applyCommand(prepared,actor,command,Date.now(),false);
  return !hasAccounts && prepared !== state ? {...result,accounts:[],vouchers:[],audit:[]} : result;
}

function project() {
  if (saved.revoked) {
    const {companyId,name,currency,revision}=saved.base;
    workspace={companyId,name,currency,revision,settings:{},subscription:{},collections:{},bookings:[],
      payments:[],commissions:[],vouchers:[],accounts:[],audit:[],conflicts:[],themes:{}};
    return;
  }
  workspace = saved.base;
  for (const cmd of saved.queue) {
    try {workspace = applyLocal(workspace,cmd);} catch { /* The authoritative server will return a rejection. */ }
  }
}

const loginHintKey='asaas-login-workspace-v1';
function rememberLoginWorkspace(data) {
  try {
    if (data.revoked || !data.access || data.base.revision<0) localStorage.removeItem(loginHintKey);
    else localStorage.setItem(loginHintKey,JSON.stringify({companyId:data.base.companyId,
      actorId:data.actor.id,revision:data.base.revision,access:data.access}));
  } catch { /* Storage is optional. */ }
}
function loginWorkspaceHint() {
  try {return JSON.parse(localStorage.getItem(loginHintKey));}
  catch {return null;}
}

async function commit(next) {
  const newGeneration = await seal(key,salt,next,generation);
  saved = next;
  generation = newGeneration;
  rememberLoginWorkspace(next);
}

let pendingSave = Promise.resolve();
function command(partial) {
  const version = versionCounter;
  const next = pendingSave.then(async () => {
    while (writing && version === versionCounter) await new Promise(resolve=>setTimeout(resolve,20));
    if (version !== versionCounter) throw new Error('Workspace changed before this save');
    return saveCommand(partial);
  });
  pendingSave = next.catch(()=>{});
  return next;
}

async function saveCommand(partial) {
  if (!workspace || !key || saved.revoked) throw new Error('Verify your workspace access first');
  if (Date.now() > saved.leaseUntil) throw new Error('Reconnect and verify your license before entering changes');
  writing = true;
  const cmd = {id:crypto.randomUUID(),deviceId:saved.deviceId,companyId:workspace.companyId,
    at:Date.now(),date:today(),...partial};
  try {
    const next = applyLocal(workspace,cmd);
    await commit({...saved,queue:[...saved.queue,cmd]});
    workspace = next;
    statusView();
    if (cmd.section === 'clients' && cmd.type === 'upsert') toast('Client saved on this device. Sync pending.');
    if (cmd.type==='book') toast('Booking saved on this device. Sync pending.');
  } finally { writing = false; }
  scheduleQueuedSync();
  return cmd;
}

function updateSpreadsheetImports(imports,batch,results) {
  const progress=new Map((imports ?? []).map(report=>[report.id,report]));
  const updated=new Map();
  for (const command of batch) {
    const report=progress.get(command.spreadsheetImportId);
    const result=results.get(command.id);
    if (!report || !result || (!result.rejected && result.accepted!==true)) continue;
    const next=updated.get(report.id) ?? {...report,rejections:[...report.rejections]};
    if (result.rejected) next.rejections.push({row:command.spreadsheetRow,reason:result.rejected});
    else next.accepted++;
    updated.set(next.id,next);
  }
  return {imports:updated.size ? [...progress.values()].map(report=>updated.get(report.id) ?? report) : imports,
    changed:[...updated.values()]};
}

function spreadsheetImportStatus(report) {
  const rejected=report.rejections.length;
  const pending=report.total-report.accepted-rejected;
  return report.accepted+' accepted, '+rejected+' rejected'+(pending ? ', '+pending+' pending' : '');
}

function scheduleQueuedSync(delay=180) {
  if (queuedSyncTimer !== undefined || !navigator.onLine) return;
  const counter=versionCounter;
  queuedSyncTimer=setTimeout(()=>{
    queuedSyncTimer=undefined;
    if (counter===versionCounter && saved?.queue.length) void sync();
  },delay);
}

function buildSyncBatch(queue) {
  const batch=[];
  let size=0;
  for (const command of queue.slice(0,20)) {
    const length=JSON.stringify(command).length+1;
    if (batch.length && size+length>1800000) break;
    batch.push(command);
    size+=length;
  }
  return batch;
}

function workspaceBusy(message) {
  return /^Workspace is busy\. Try again\.$/.test(message);
}

async function sync(force=false) {
  if (onlineError.includes('Sign in again') || !session || !workspace || !key || !navigator.onLine || syncRunning || writing ||
    (Date.now() < nextRetry && (!force || workspaceBusy(onlineError)))) return;
  syncRunning = true;
  const counter = versionCounter;
  const batch=buildSyncBatch(saved.queue);
  let advanced=false;
  statusView();
  try {
    const result = await api('sync',{companyId:workspace.companyId,revision:saved.base.revision,access:saved.access,commands:batch});
    while (writing && counter === versionCounter) await new Promise(resolve=>setTimeout(resolve,20));
    if (counter !== versionCounter || !key) return;
    if (result.actor.id !== actor.id || result.actor.companyId !== workspace.companyId) throw new Error('Workspace identity changed');
    const results = new Map(result.results.map(row => [row.id,row]));
    const rejected = batch.filter(cmd => results.get(cmd.id)?.rejected)
      .map(cmd => ({command:cmd,reason:results.get(cmd.id).rejected,at:Date.now()}));
    const queue = saved.queue.filter(cmd => !results.has(cmd.id));
    const importProgress=updateSpreadsheetImports(saved.spreadsheetImports,batch,results);
    const base = result.workspace ?? saved.base;
    const scopeChanged = result.access !== saved.access || saved.revoked;
    const refreshLease = result.serverAt + 7*86400000 - saved.leaseUntil > 30*60000;
    if (!result.workspace && !results.size && !scopeChanged && !refreshLease) {
      retryDelay=1000;nextRetry=0;onlineError='';
      return;
    }
    writing = true;
    try {
      await commit({...saved,base,actor:result.actor,access:result.access,queue,spreadsheetImports:importProgress.imports,revoked:false,leaseUntil:result.serverAt+7*86400000,
        failures:[...saved.failures,...rejected].slice(-100)});
      actor = result.actor;
      project();
      advanced=batch.some(command=>results.has(command.id));
    } finally {writing = false;}
    retryDelay = 1000;
    nextRetry = 0;
    onlineError = '';
    if (!rejected.length && batch.some(cmd => cmd.type === 'upsert' && cmd.section === 'clients' && !cmd.spreadsheetImportId && results.get(cmd.id)?.accepted === true)) toast('Client synced.');
    const rejectedBookings=rejected.filter(entry=>entry.command.type==='book');
    const acceptedBookings=batch.filter(cmd=>cmd.type==='book' && results.get(cmd.id)?.accepted===true);
    if (rejectedBookings.length) {
      const otherFailures=rejected.length-rejectedBookings.length;
      const reasons=[...new Set(rejectedBookings.map(entry=>entry.reason))].join(' / ');
      toast('Booking rejected: '+reasons+(otherFailures ? ' Other changes also failed. Review Health & backup.' : ''));
    } else if (rejected.some(entry=>!entry.command.spreadsheetImportId)) {
      toast(rejected.length + ' change(s) rejected. Review Health & backup.');
    } else if (importProgress.changed.length) {
      const report=importProgress.changed.at(-1);
      const first=report.rejections[0];
      toast('Import sync: '+spreadsheetImportStatus(report)+'.'+
        (first?' Row '+first.row+': '+first.reason+' See Health & backup for import results.':
          importProgress.changed.length>1?' See Health & backup for all import results.':''));
    } else if (rejected.length) toast(rejected.length + ' change(s) rejected. Review Health & backup.');
    else if (acceptedBookings.length) {
      const outcomes=acceptedBookings.map(cmd=>results.get(cmd.id).bookingOutcome ||
        (base.bookings?.some(booking=>booking.id===cmd.id) ? 'confirmed' :
          base.approvals?.some(approval=>approval.id===cmd.id && approval.status==='Pending') ? 'approvalPending' : ''));
      if (outcomes.every(value=>value==='confirmed')) toast(outcomes.length===1 ? 'Booking confirmed.' : outcomes.length+' bookings confirmed.');
      else if (outcomes.every(value=>value==='approvalPending')) toast('Discount approval request synced.');
      else toast('Booking changes synced. Check Bookings or Approvals for the current status.');
    }
    if (scopeChanged) {closeDialog(true);modal.replaceChildren();}
    if (!modal.open && (result.workspace || rejected.length || scopeChanged || (route==='health' && importProgress.changed.length))) render({preserve:true});
  } catch (error) {
    if (counter !== versionCounter || !key) return;
    onlineError = errorText(error);
    const jitter=workspaceBusy(onlineError) ? Math.floor(Math.random()*retryDelay/2) : 0;
    nextRetry = Date.now()+retryDelay+jitter;
    retryDelay = Math.min(60000,retryDelay*2);
    if (/Sign in again|Workspace access denied/.test(onlineError) && key) {
      if (/Workspace access denied/.test(onlineError) && !writing) {
        writing = true;
        try {
          const {companyId,name,currency}=saved.base;
          await commit({...saved,base:{companyId,name,currency,revision:-1},access:null,leaseUntil:0,revoked:true});
          closeDialog(true);
          modal.replaceChildren();
          project();
          route='health';
          render();
        } catch (saveError) {
          scheduleLock();
          toast(errorText(saveError));
        } finally {writing = false;}
      }
      toast('Cloud access needs verification. Reconnect from Health & backup.');
    }
  } finally {
    syncRunning = false;
    statusView();
    if (advanced && counter===versionCounter && saved?.queue.length) scheduleQueuedSync(0);
  }
}

function statusView() {
  if (!saved || !workspace) return;
  const pending = saved.queue.length;
  const offline = !navigator.onLine;
  const reconnect=onlineError.includes('Sign in again');
  const busy=workspaceBusy(onlineError);
  const status = offline ? 'Offline' : reconnect ? 'Reconnect required' : syncRunning ? 'Syncing' :
    busy ? 'Retrying sync' : onlineError ? 'Sync error' : pending ? pending + ' pending' : 'Synced';
  const diagnostics = one('[data-sync-diagnostics]');
  if (diagnostics) {
    const values = {Queued:String(pending),Rejected:String(saved.failures.length),
      'Cloud revision':String(saved.base.revision),'Last sync result':onlineError||status};
    for (const detail of diagnostics.querySelectorAll('dl > div')) {
      const label=detail.querySelector('dt')?.textContent;
      if (!Object.hasOwn(values,label)) continue;
      const value=detail.querySelector('dd');
      if (value.textContent!==values[label]) value.textContent=values[label];
    }
  }
  const reconnectButton=one('[data-sync-reconnect]');
  if (reconnectButton) reconnectButton.hidden=!reconnect;
  const pill = one('.sync-pill');
  if (pill) {
    pill.textContent=status;
    pill.dataset.state = !offline && onlineError && !busy ? 'error' : offline || pending || busy ? 'pending' : 'ok';
    pill.title=onlineError || status;
    pill.setAttribute('aria-label',status+' · Sync');
  }
  const banner = one('#notice');
  if (banner) {
    const text = offline ? 'Working offline. ' + pending + ' change(s) waiting to sync.' :
      saved.leaseUntil < Date.now() ? 'Offline access needs a fresh license check. Reconnect before editing.' :
      busy ? (pending ? pending+' change(s) saved on this device. Sync will retry automatically.' : 'Sync will retry automatically.') :
      onlineError ? onlineError+(pending ? ' '+pending+' change(s) still queued.' : '') :
      updateWorker ? 'A new version is available.' : '';
    const nextAction=!offline && onlineError ?
      (reconnect ? ' <button type="button" data-go="reconnect">Reconnect account</button>' :
        ' <button type="button" data-go="health">View sync details</button>') : '';
    const value = text ? '<div class="notice">'+html(text)+nextAction+(updateWorker ? ' <button data-go="update">Update</button>' : '')+'</div>' : '';
    if (banner.innerHTML !== value) banner.innerHTML=value;
  }
}

function scheduleLock() {
  if (!key || !workspace) return;
  if (writing) {lockQueued = true; return;}
  versionCounter++;
  clearTimeout(queuedSyncTimer);
  queuedSyncTimer=undefined;
  key = null;
  saved = null;
  workspace = null;
  actor = null;
  session = null;
  themePreview = null;
  closeDialog(true);
  void initialize();
}

function navigation(go,replace=false) {
  if (!available(go) && go !== 'platform') {
    toast('This page is unavailable for your role');
    return;
  }
  if (modal.open && !closeDialog()) return;
  const previous = history.state?.section;
  if (previous) scrollPositions.set(previous,{filter,statusFilter,sort,limit,pipeline,y:window.scrollY});
  route=go;
  if (replace) history.replaceState({section:go},'',go === 'dashboard' ? location.pathname : '#'+go);
  else if (previous !== go) history.pushState({section:go},'',go === 'dashboard' ? location.pathname : '#'+go);
  const view=scrollPositions.get(go);
  filter=view?.filter ?? ''; statusFilter=view?.statusFilter ?? '';
  sort=view?.sort ?? 'recent'; limit=view?.limit ?? 50; pipeline=view?.pipeline ?? false;
  render();
  window.scrollTo(0,view?.y ?? 0);
}

function currentGroup() {
  return Object.entries(groups).find(([id,[,pages]]) => id === route || pages.includes(route))?.[0] ?? 'settings';
}

const profilePhotos = new Map();
function profilePhotoKey() {
  return 'crm-profile-photo:'+JSON.stringify([workspace.companyId,actor.id]);
}
function profilePhoto() {
  const storageKey=profilePhotoKey();
  if (profilePhotos.has(storageKey)) return profilePhotos.get(storageKey);
  try {return localStorage.getItem(storageKey)||'';} catch {return '';}
}
function saveProfilePhoto(photo) {
  const storageKey=profilePhotoKey();
  try {
    if (photo) localStorage.setItem(storageKey,photo);
    else localStorage.removeItem(storageKey);
  } catch (error) {
    if (error.name!=='SecurityError') throw error;
  }
  profilePhotos.set(storageKey,photo);
}
function profileAvatar() {
  return smallImage(profilePhoto(),'')||html((actor.email||actor.role).slice(0,1).toUpperCase());
}

function sidebar(theme) {
  const buttons = [...Object.entries(groups).map(([id,[label,pages]]) => {
    const first = id === 'dashboard' ? 'dashboard' : pages.find(available);
    return first ? '<button class="nav-item '+(currentGroup()===id?'selected':'')+'" data-go="'+first+
      '" title="'+label+'">'+svg(id)+'<span>'+label+'</span></button>' : '';
  }),session?.superAdmin ? '<button class="nav-item" data-go="platform">'+svg('settings')+'<span>Platform admin</span></button>' : ''];
  return '<aside class="sidebar"><button class="brand" data-go="dashboard"><img src="'+appIcon+'" alt="">'+
    '<span><strong>'+appName+'</strong></span></button>'+
    '<nav aria-label="Main navigation">'+buttons.join('')+'</nav><div class="sidebar-bottom">'+
    '<button class="nav-item" data-go="health">'+svg('sync')+'<span>Sync & backup</span></button>'+
    '<button class="nav-item" data-go="lock">'+svg('lock')+'<span>Lock workspace</span></button><button class="nav-item" data-go="logout"><span>Sign out</span></button></div></aside>';
}

function mobileDock() {
  const links = [['dashboard','Home','dashboard'],['leads','Leads','crm'],
    ['inventory','Inventory','inventory'],['followups','Follow-ups','calendar']];
  return '<nav class="mobile-dock" aria-label="Mobile navigation">'+links
    .filter(([id])=>id==='dashboard'||available(id))
    .map(([id,label,glyph])=>'<button data-go="'+id+'"'+(route===id?' aria-current="page"':'')+
      '>'+svg(glyph)+'<span>'+label+'</span></button>').join('')+
    '<button data-go="allSections">'+svg('menu')+'<span>More</span></button></nav>';
}

const themes = {
  'Violet Studio': ['#5b35b5','#f5f1fb','#ffffff','#211738','violet-studio'],
  'Dark Glass': ['#63e4db','#0b1628','#19283c','#eef8ff','dark-glass'],
  'Light Glass': ['#174dc8','#e7f5fb','#f5fcff','#122b4e','light-glass'],
  'Premium Dark Glass': ['#ffd498','#0e1023','#20243d','#fbf4ff','premium-glass'],
  'Onyx Gold': ['#f2cc77','#141311','#25221c','#fcf3dc','onyx-gold'],
  'Emerald Signature': ['#17634b','#eef6ef','#fcfff9','#132e26','emerald-signature'],
  'Slate Blue': ['#2957af','#edf3fc','#ffffff','#152748','slate-blue'],
  'Teal Command': ['#5aefe0','#091b22','#142d36','#eafcf9','teal-command']
};
const defaultPreset = 'Violet Studio';
const interfaceVersion = 'V19';
const appName = 'Asaas';
const appIcon = './icon-192.png';

function currentTheme() {return themePreview ?? workspace?.themes?.[actor?.id] ?? {};}
function themeApply(theme) {
  const root = document.documentElement;
  const name = Object.hasOwn(themes,theme.preset) ? theme.preset : defaultPreset;
  const [brand,background,surface,ink,preset] = themes[name];
  const previous = root.dataset.preset;
  const safe = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
  root.style.setProperty('--brand',safe(theme.primary) ? theme.primary : brand);
  root.style.setProperty('--bg',safe(theme.background) ? theme.background : background);
  root.style.setProperty('--accent',safe(theme.accent) ? theme.accent : brand);
  root.style.setProperty('--surface',surface);
  root.style.setProperty('--ink',ink);
  root.style.setProperty('--radius',({Sharp:'3px',Pill:'26px',Rounded:'14px'})[theme.radius] ?? '14px');
  root.style.setProperty('--density',({Compact:'9px',Comfortable:'14px',Spacious:'19px'})[theme.density] ?? '14px');
  const size = Math.max(13,Math.min(20,Number(theme.size)||15));
  root.style.fontSize = size+'px';
  root.style.setProperty('--font',({System:'Segoe UI, system-ui, sans-serif',Humanist:'Aptos, Calibri, system-ui, sans-serif',Serif:'Georgia, serif','Urdu Nastaliq':'Noto Nastaliq Urdu, serif'})[theme.font] ?? 'Segoe UI, system-ui, sans-serif');
  root.dataset.preset = preset;
  root.dataset.motion = theme.motion ?? 'On';
  root.dataset.animation = ['Fade','Slide','Scale'].includes(theme.animation) ? theme.animation : 'Slide';
  root.dataset.cards = name === defaultPreset ? 'Shadow' : 'Glass';
  root.dir = theme.direction === 'RTL' ? 'rtl' : 'ltr';
  if (previous && previous!==preset && root.dataset.motion==='On' &&
      matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    requestAnimationFrame(()=>one('#main')?.animate([
      {opacity:.82,transform:'translateY(4px)'},{opacity:1,transform:'none'}
    ],{duration:240,easing:'ease-out'}));
  }
}

function groupTabs() {
  const pages=groups[currentGroup()]?.[1].filter(available) ?? [];
  if (!pages.length || route==='platform') return '';
  return '<nav class="tabs" aria-label="Section pages">'+pages.map(id =>
    '<button class="'+(route===id?'active':'')+'" data-go="'+id+'">'+html(title(id))+'</button>').join('')+'</nav>';
}

function chatOnly(user=actor) {return ['Chat Only','Chat Client'].includes(user?.role);}
function canOpenStaffChat(user=actor) {
  return Boolean(user && !saved?.revoked && user.chatEnabled !== false &&
    ['Owner','Admin','Manager','Accountant','Sales Agent','Viewer','Chat Only','Chat Client'].includes(user.role));
}

const staffChatOptions = {
  getContext: () => !resumeRequested && key && workspace && session?.token && canOpenStaffChat() ? {
    scope: [versionCounter, workspace.companyId, actor.id, actor.role, session.token].join(':'),
    version: versionCounter, actorId: actor.id, canFindStaff:actor.role!=='Chat Client' && !actor.restrictStaffLookup, canFollowup:actor.role!=='Chat Client', canManageChat: ['Owner','Admin'].includes(actor.role), companyId: workspace.companyId,
    token: session.token, biometric: canUseDeviceUnlock(), outbox: saved.staffChatOutbox ?? []
  } : null,
  openNotifications: phoneNotifications,
  verifyDevice: async (context, pin) => {
    const vault = await getVault();
    if (!vault) throw new Error('Set up the CRM device PIN first.');
    if (pin === undefined && !vault.biometric) throw new Error('Set up device unlock in CRM Settings first.');
    const verified = pin === undefined ? await unlockWithDevice(vault) : await unlock(pin,vault);
    if (context.version !== versionCounter || !key ||
        verified.data.actor?.id !== context.actorId || verified.data.base?.companyId !== context.companyId ||
        vault.generation !== generation) throw new Error('Open the original workspace to unlock this chat.');
  },
  request: (context, action, payload) => api(action, {...payload,companyId:context.companyId},context.token),
  updateOutbox: (context, update) => {
    const operation = pendingSave.then(async () => {
      while (writing && context.version === versionCounter) await new Promise(resolve => setTimeout(resolve,20));
      if (context.version !== versionCounter || !key || !canOpenStaffChat() ||
          actor.id !== context.actorId || workspace.companyId !== context.companyId ||
          session?.token !== context.token) throw new Error('Open the original workspace to send this message.');
      writing = true;
      try {
        const outbox = update(saved.staffChatOutbox ?? []);
        if (outbox.length > 100) throw new Error('The chat queue is full. Reconnect to send queued messages.');
        await commit({...saved,staffChatOutbox:outbox});
      } finally {writing = false;}
    });
    pendingSave = operation.catch(() => {});
    return operation;
  }
};

let staffChat, staffChatLoading, staffChatWarmup;
function loadStaffChat() {
  if (staffChatLoading) return staffChatLoading;
  staffChatLoading=import('./staff-chat.mjs').then(({attachStaffChat})=>{
    staffChat=attachStaffChat(staffChatOptions);
    staffChat?.reset();
    if (route==='staffChat' && canOpenStaffChat() && key) {
      staffChat.mountPage(one('#staff-chat-page'));
    }
  }).catch(()=>{
    staffChatLoading=undefined;
    const panel=one('#staff-chat-page');
    if (panel) panel.textContent='Chat could not load. Reopen Staff Chat to try again.';
  });
  return staffChatLoading;
}

let signupMode = false;
let loginPassword;

function render({preserve=false}={}) {
  staffChat?.reset();
  if (!workspace || !actor) return;
  if (!available(route)) route=saved?.revoked?'health':chatOnly()?'staffChat':'dashboard';
  document.title=appName;
  const y=window.scrollY;
  const theme=currentTheme();
  themeApply(theme);
  const nav=['Default','Bottom Tab Bar','Floating Dock','Left Sidebar','Icon Rail','Top Tabs','Hamburger Drawer','Command Palette'].includes(theme.nav) ? theme.nav : 'Default';
  const navClass = nav.toLowerCase().replaceAll(' ','-');
  staffChat?.detachPage(route === 'staffChat');
  const view=viewFor(route);
  if (chatOnly() && route==='staffChat') {
    app.innerHTML='<main id="main" class="workarea"><header class="topbar"><strong>'+html(workspace.name)+
      ' · Office Chat</strong><div class="top-actions">'+button('Play briefing','voicePlay')+button('My profile','myProfile')+
      button('Sign out','logout')+'</div></header><div id="notice"></div>'+
      '<p class="muted">Your office Owner or Admin can review office conversations.</p>'+
      recordViewControls(view,'recordView')+'<section id="staff-chat-page"></section></main>';
    applyRecordView(one('#main'),view);
    if (staffChat) staffChat.mountPage(one('#staff-chat-page'));
    else void loadStaffChat();
    statusView();
    return;
  }
  const contents=page();
  const hasRecords=route==='staffChat' || Boolean(modules[route]?.fields) || contents.includes('data-record-layout');
  app.innerHTML='<div class="shell nav-'+navClass+'">'+sidebar(theme)+'<div class="workarea">'+
    '<header class="topbar"><div class="top-left"><button class="icon-btn menu-toggle" title="All sections" aria-label="All sections" data-go="allSections">'+svg('menu')+'</button>'+
    (workspace.settings.logoVisible!==false&&smallImage(workspace.settings.logo,'Company logo')?'<span class="header-logo">'+smallImage(workspace.settings.logo,'Company logo')+'</span>':'')+
    '<button class="search-launch" aria-label="Search workspace" data-go="search">'+svg('search')+'<span>Search workspace</span><kbd>Ctrl K</kbd></button></div>'+
    '<div class="top-actions"><button type="button" class="icon-btn" aria-label="Play briefing" title="Play briefing" data-go="voicePlay">▶</button>'+
    '<button type="button" class="icon-btn" aria-label="Voice command" title="Voice command" data-go="voiceMic">🎙</button>'+
    '<button class="sync-pill" data-go="sync">Synced</button>'+
    (canOpenStaffChat()?'<button class="icon-btn" title="Staff Chat" aria-label="Staff Chat" data-go="staffChat">💬</button>':'')+
    '<button class="icon-btn" title="Notifications" data-go="notifications">'+svg('bell')+'</button>'+
    '<button class="avatar" title="My profile" aria-label="My profile" data-go="myProfile">'+profileAvatar()+'</button>'+installControl()+'</div></header>'+
    mobileDock()+'<main id="main" tabindex="-1"><div id="notice"></div>'+
    (route === 'dashboard' ? '' : '<div class="crumb"><button data-go="back">'+svg('back')+' Back</button><span>Dashboard <span class="muted">/</span> '+html(title(route))+'</span></div>')+
    groupTabs()+'<div id="welcome-playback" class="welcome-playback" '+(pendingWelcome?'':'hidden')+'><button type="button" class="secondary" data-go="voiceWelcome">▶ Play welcome</button></div>'+
    (hasRecords?recordViewControls(view,'recordView'):'')+contents+'</main></div></div>';
  applyRecordView(one('#main'),view);
  if (route==='staffChat') {
    if (staffChat) staffChat.mountPage(one('#staff-chat-page'));
    else void loadStaffChat();
  } else if (!staffChatLoading && !staffChatWarmup && canOpenStaffChat()) {
    staffChatWarmup=setTimeout(()=>{
      staffChatWarmup=undefined;
      if (key && canOpenStaffChat()) void loadStaffChat();
    },100);
  }
  if (!preserve) one('#main')?.classList.add('page-enter');
  statusView();
  if (preserve) window.scrollTo(0,y);
}

function heading(name,detail,actions='') {
  return '<section class="page-head"><div><h1>'+html(name)+'</h1><p>'+html(detail)+'</p></div><div class="head-actions">'+actions+'</div></section>';
}

function button(label,action,primary=false) {
  return '<button class="'+(primary?'primary':'secondary')+'" data-go="'+html(action)+'">'+html(label)+'</button>';
}

function sections(rows,columns,renderer) {
  if (!rows.length) return '<div class="empty" data-record-layout><div class="empty-icon">'+svg('work')+'</div><strong>No records to show</strong><p>New records will appear here.</p></div>';
  return '<div class="table-wrap" data-record-layout><table><thead><tr>'+columns.map(label => '<th scope="col">'+html(label)+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(renderer).join('')+'</tbody></table></div>';
}
const tr = (...cells) => '<tr>'+cells.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>';
const tag = text => '<span class="tag '+(['Booked','Pending','Held','On Hold'].includes(text) ? 'warm' : ['Available','Approved','Paid','Sold','Done','Won'].includes(text) ? 'green' : '')+'">'+html(text || '—')+'</span>';
const actionLink = (label,action) => '<button class="text-button" data-go="'+html(action)+'">'+html(label)+'</button>';

function matchesDashboardDate(date) {
  return Boolean(date) && (!dashboardFrom || date >= dashboardFrom) && (!dashboardTo || date <= dashboardTo);
}

function totals() {
  const current=workspace.bookings.filter(row=>!row.cancelledAt);
  const bookings=current.filter(row=>matchesDashboardDate(row.date));
  const receipts=workspace.payments.filter(row=>matchesDashboardDate(row.date));
  const sales=bookings.reduce((sum,row)=>sum+row.net,0);
  const collections=receipts.reduce((sum,row)=>sum+row.amount,0);
  const pending=current.reduce((sum,row)=>sum+bookingBalance(row),0);
  const leads=active('leads').filter(row=>!dashboardFrom&&!dashboardTo||
    matchesDashboardDate(row.createdAt?new Date(row.createdAt).toLocaleDateString('en-CA'):''));
  const open=leads.filter(row=>!['Won','Lost'].includes(row.values.stage)).length;
  const available=active('inventory').filter(plotAvailable).length;
  return {sales,collections,pending,open,available,leads,bookings,receipts};
}

function upcoming(includeFollowups=false) {
  const rows=workspace.bookings.filter(booking=>!booking.cancelledAt).flatMap(booking=>scheduleBalances(booking)
    .filter(row=>row.balance && row.due <= new Date(Date.now()+3*86400000).toISOString().slice(0,10))
    .map(row=>({name:info('clients',booking.client),reference:booking.id,due:row.due,
      status:row.due < today() ? 'Overdue' : 'Due soon',amount:row.balance})));
  if (includeFollowups&&available('followups')) rows.push(...active('followups')
    .filter(row=>row.values.due&&row.values.due<=today()&&row.values.status!=='Done')
    .map(row=>({name:row.values.name,due:row.values.due,status:'Follow-up',followup:row.id})));
  return rows.sort((a,b)=>a.due.localeCompare(b.due));
}

function alertsTable(rows) {
  return sections(rows,['Record','Due date','Status','Balance'],row=>tr(
    actionLink(row.name,row.followup ? 'details:followups:'+row.followup : 'bookingDetail:'+row.reference),
    html(row.due),tag(row.status),row.amount ? html(amount(row.amount)) : '—'));
}

function contactActions(value) {
  const digits=String(value??'').replace(/\D/g,'');
  const international=digits.startsWith('00')?digits.slice(2):digits.startsWith('0')?'92'+digits.slice(1):digits;
  const phone=international.replace(/^920(?=[1-9]\d{8,9}$)/,'92');
  return phone.length>=7 ? '<span class="contact-actions"><a class="contact-call" href="tel:+'+phone+
    '">Call</a><a class="contact-wa" href="https://wa.me/'+phone+
    '" target="_blank" rel="noopener noreferrer">WhatsApp</a></span>' : '';
}

function followupTiming(row,date=today()) {
  const due=row.values.due;
  return row.values.status==='Done'?'Done':!due?'Unscheduled':due<date?'Overdue':due===date?'Today':'Upcoming';
}

function followupCards(rows) {
  if (!rows.length) return '<p class="quiet-empty">No follow-ups here.</p>';
  return '<div class="followup-grid">'+rows.map(row=>{
    const {name,lead,due}=row.values;
    const contact=available('leads')&&active('leads').find(item=>item.id===lead)?.values;
    const timing=followupTiming(row);
    const formatted=due?new Date(due+'T00:00:00').toLocaleDateString('en-PK',{day:'numeric',month:'short',year:'numeric'}):'No date set';
    return '<article class="followup-card" data-timing="'+timing+'"><div class="followup-meta"><span class="followup-icon">'+
      svg('calendar')+'</span><span class="followup-badge">'+timing+'</span></div><h3>'+
      actionLink(name,'details:followups:'+row.id)+'</h3><p>'+html(contact?.name||'')+'</p>'+
      '<div class="followup-foot"><time datetime="'+html(due||'')+'">'+html(formatted)+'</time>'+
      contactActions(contact?.phone)+(timing!=='Done'&&permitted(actor,'followups','edit')?button('Done','followupDone:'+row.id):'')+'</div></article>';
  }).join('')+'</div>';
}

function followupDashboard() {
  if (!available('followups')) return '';
  const rows=active('followups').filter(row=>row.values.status!=='Done')
    .sort((a,b)=>(a.values.due||'9999').localeCompare(b.values.due||'9999'));
  const filters=['All','Today','Upcoming','Overdue'];
  const matching=rows.filter(row=>followupView==='All'||followupTiming(row)===followupView);
  return '<section class="panel followup-panel"><div class="panel-head"><div><h2>Follow-ups &amp; visits</h2></div>'+
    '<div class="head-actions">'+(permitted(actor,'followups','add')?button('Add follow-up','new:followups',true):'')+
    button('View all','followups')+'</div></div><div class="followup-filters" aria-label="Follow-up status">'+
    filters.map(label=>'<button aria-pressed="'+(label===followupView)+'" data-go="followupFilter:'+label+'">'+label+
      ' <span>'+(label==='All'?rows.length:rows.filter(row=>followupTiming(row)===label).length)+'</span></button>').join('')+
    '</div>'+followupCards(matching.slice(0,8))+'</section>';
}

function dashboardCollections(receipts,total) {
  const months=new Map();
  for (const receipt of receipts) {
    const month=receipt.date.slice(0,7);
    months.set(month,(months.get(month)??0)+receipt.amount);
  }
  const points=[...months].sort(([a],[b])=>a.localeCompare(b)).slice(-8);
  const peak=Math.max(1,...points.map(([,value])=>value));
  const shape=points.length>1?points.map(([,value],index)=>
    (index*100/(points.length-1)).toFixed(2)+'% '+(100-value/peak*92).toFixed(2)+'%'
  ).join(','):'';
  return '<section class="panel overview-cash"><div class="panel-head"><div><h2>Collections</h2>'+
    '<p>Payments received in the selected date range</p></div>'+button('Receipts','dashboardList:payments')+'</div>'+
    '<strong class="cash-total">'+html(amount(total))+'</strong>'+
    (shape?'<div class="cash-area" aria-hidden="true"><i style="--area:polygon('+shape+',100% 100%,0 100%)"></i></div>':'')+
    (points.length?'<div class="cash-trend" role="group" aria-label="Collections by month">'+points.map(([month,value])=>
      '<div><span>'+html(amount(value))+'</span><i aria-hidden="true" style="--height:'+Math.max(3,value/peak*100)+'%"></i><small>'+html(month)+'</small></div>'
    ).join('')+'</div>':'<p class="muted">No receipts in this date range.</p>')+'</section>';
}

function dashboardCommissions() {
  const rows=workspace.commissions;
  const eligible=rows.filter(row=>row.eligible&&['Pending','Approved'].includes(row.status))
    .reduce((sum,row)=>sum+row.amount-row.paid,0);
  const paid=rows.reduce((sum,row)=>sum+row.paid,0);
  return '<section class="panel overview-commission"><div class="panel-head"><h2>Commissions</h2>'+
    button('View all','commissions')+'</div><div class="pair"><span>Eligible balance</span><b>'+html(amount(eligible))+
    '</b></div><div class="pair"><span>Total paid</span><b>'+html(amount(paid))+'</b></div></section>';
}

const karachiDate = new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',weekday:'long',day:'numeric',month:'short'});
const karachiTime = new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
const karachiHour = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',hour:'numeric',hourCycle:'h23'});
function displayName() {
  const custom = workspace?.displayNames?.[actor?.id];
  if (custom) return custom;
  const email = actor?.email?.toLowerCase() || '';
  const member = active('staff').find(row => row.values.email?.toLowerCase() === email);
  return member?.values.name || actor?.name || email.split('@')[0] || '';
}

function dashboardClock(now = new Date()) {
  const hour = Number(karachiHour.format(now));
  const name = displayName();
  const prefix = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return {date:karachiDate.format(now),time:karachiTime.format(now),prefix,name};
}

function isUnansweredEnquiry(row) {
  return !row.conversion && row.values.status !== 'Closed' && enquiryNeedsReply(row);
}

function dashboardWork() {
  const rows = [];
  const add = (type, name, date, target) => rows.push({type, name, date, target});
  if (available('followups')) {
    for (const row of active('followups').filter(row=>['Today','Overdue'].includes(followupTiming(row)))) {
      add('Follow-up',row.values.name,row.values.due,'details:followups:'+row.id);
    }
  }
  if (available('booking') && ['Owner','Admin','Accountant'].includes(actor.role)) {
    for (const row of upcoming().filter(row=>row.due<=today())) {
      add('Installment',row.name,row.due,'bookingDetail:'+row.reference);
    }
  }
  if (available('visitRequests')) {
    for (const row of (workspace.visitRequests || []).filter(row=>row.status==='Pending')) {
      add('Visit request',info('inventory',row.item),row.day,'visitRequests');
    }
  }
  if (available('approvals')) {
    for (const row of (workspace.approvals || []).filter(row=>row.status==='Pending')) {
      add('Approval',row.kind || 'Pending review',row.date || '', 'approvals');
    }
  }
  return '<section class="panel"><h2>Aaj ka Kaam</h2>'+
    sections(rows.sort((a,b)=>a.date.localeCompare(b.date)),['Work','Record','Due date'],row=>
      tr(html(row.type),actionLink(row.name,row.target),html(row.date || '—')))+'</section>';
}

function dashboardFinanceWork() {
  if (!['Owner','Admin','Accountant'].includes(actor.role)) return '';
  const days = Array.from({length:7},(_,offset)=>{
    const day = new Date(today()+'T00:00:00Z');
    day.setUTCDate(day.getUTCDate()+offset);
    return day.toISOString().slice(0,10);
  });
  const expected = new Map(days.map(day=>[day,0]));
  const actual = new Map(days.map(day=>[day,0]));
  for (const booking of workspace.bookings.filter(row=>!row.cancelledAt)) {
    for (const row of scheduleBalances(booking)) {
      if (expected.has(row.due)) expected.set(row.due,expected.get(row.due)+row.balance);
    }
  }
  for (const row of workspace.payments) {
    if (actual.has(row.date)) actual.set(row.date,actual.get(row.date)+row.amount);
  }
  const receivables = available('booking') && available('payments') ?
    '<section class="panel"><h2>Next 7 days</h2>'+
      sections(days,['Date','Installments still due','Receipts posted'],day=>
        tr(html(day),html(amount(expected.get(day))),html(amount(actual.get(day)))))+'</section>' : '';
  const exceptions = [];
  if (available('dailyClose')) {
    for (const row of (workspace.bankStatement || []).filter(row=>!row.paymentId))
      exceptions.push(['Unmatched bank credit',row.ref,row.date,'matchBank:'+encodeURIComponent(row.id)]);
    const latest = new Map((workspace.dailyReviews || []).map(row=>[row.day,row]));
    for (const row of latest.values()) {
      if (row.status==='Returned') exceptions.push(['Returned closing',row.day,row.day,'dashboardClose:'+row.day]);
    }
  }
  if (saved.failures.length || onlineError) exceptions.push(['Sync needs review','Health & backup',today(),'health']);
  return receivables+(exceptions.length?'<section class="panel"><h2>Exceptions</h2>'+
    sections(exceptions,['Type','Record','Date'],([type,name,day,target])=>
      tr(html(type),actionLink(name,target),html(day)))+'</section>':'');
}

function dashboard() {
  const stats=totals();
  const preset=currentTheme().preset;
  const layout=({'Onyx Gold':'onyx','Emerald Signature':'emerald','Slate Blue':'slate','Teal Command':'teal'})[preset]||'classic';
  const teal=layout==='teal';
  const feature=layout!=='classic';
  const dueFollowups=available('followups') ? active('followups')
    .filter(row=>['Today','Overdue'].includes(followupTiming(row))).length : 0;
  const unanswered=active('enquiries').filter(isUnansweredEnquiry);
  const receiptsToday=workspace.payments.filter(row=>row.date===today());
  const statsCards=[
    ['Unanswered enquiries',unanswered.length,'crm','enquiries','violet'],
    ['Leads in range',stats.leads.length,'crm','leads','violet'],
    ['Follow-ups due',dueFollowups,'calendar','followups','peach'],
    ['Today’s collections',amount(receiptsToday.reduce((sum,row)=>sum+row.amount,0)),'finance','payments','mint'],
    ['Bookings',stats.bookings.length,'sales','booking','blue'],
    ['Current outstanding',amount(stats.pending),'calendar','booking','peach'],
    ['Booking sales',amount(stats.sales),'sales','booking','violet'],
    ['Receipts',stats.receipts.length,'finance','payments','mint'],
    ['Current available stock',stats.available,'inventory','inventory','violet']
  ];
  const quick=[['Add lead','new:leads','leads','crm'],['New booking','newBooking','booking','sales'],
    ['Record payment','newReceipt','payments','finance'],['Add property','new:inventory','inventory','inventory']];
  const highlights=new Set(['Unanswered enquiries','Leads in range','Follow-ups due','Today’s collections','Bookings']);
  const metricCard=([name,value,glyph,go,tint])=>'<button data-go="'+
    ('dashboardList:'+go+(name==='Current outstanding'?':current':name==='Today’s collections'?':today':''))+'" class="metric"><span class="metric-icon '+tint+'">'+
    svg(glyph)+'</span><span class="metric-label">'+html(name)+'</span><strong>'+html(value)+'</strong>'+svg('arrow')+'</button>';
  const visibleStats=statsCards.filter(([,,,section])=>available(section));
  const grouped=new Map();
  for (const booking of stats.bookings) {
    const month=booking.date.slice(0,7);
    grouped.set(month,(grouped.get(month)??0)+booking.net);
  }
  const monthly=[...grouped.entries()].sort(([a],[b])=>a.localeCompare(b));
  const high=Math.max(...monthly.map(([,n])=>n),1);
  const leadCount = stats.leads.length;
  const won=stats.leads.filter(row=>row.values.stage==='Won').length;
  const conversion=leadCount ? Math.round(won/leadCount*100) : 0;
  const dealerSales=new Map();
  for (const booking of stats.bookings) {
    if (booking.dealer) dealerSales.set(booking.dealer,(dealerSales.get(booking.dealer) ?? 0)+booking.net);
  }
  const dealerTotals=active('dealers').map(row=>[row.values.name,dealerSales.get(row.id) ?? 0])
    .sort((a,b)=>b[1]-a[1]).slice(0,5);
  const financial=available('finance') ? financeTotals(true,dashboardFrom,dashboardTo) : null;
  const sources=new Map();
  for(const lead of stats.leads){
    const source=lead.values.source||'Unspecified';
    const count=sources.get(source)??[0,0];
    count[0]++;
    if(lead.values.stage==='Won') count[1]++;
    sources.set(source,count);
  }
  const todayCount=layout==='emerald'&&available('followups')?active('followups')
    .filter(row=>followupTiming(row)==='Today').length:null;
  const {date,time,prefix,name} = dashboardClock();
  return '<div class="overview layout-'+layout+'"><section class="dashboard-intro"><div class="overview-heading"><div class="date-label">'+svg('calendar')+
    '<span data-dashboard-date>'+html(date)+'</span><time data-dashboard-clock>'+html(time)+'</time>'+
    '</div><h1><span data-dashboard-greeting>'+html(prefix+', ')+'</span>'+
    '<button type="button" data-go="editDisplayName" data-dashboard-name title="Change display name" '+
    'style="font:inherit;letter-spacing:inherit;color:inherit;background:transparent;border:0;padding:0;text-align:start;cursor:pointer;overflow-wrap:anywhere">'+
    html(name||'Set your name')+'</button></h1><p>'+html(workspace.name)+'</p></div>'+
    (todayCount!==null?'<div class="overview-balance"><span>Today’s follow-ups</span><strong>'+todayCount+'</strong>'+
      button('Open today’s list','followupFilter:Today')+'</div>':
      available('payments')?'<div class="overview-balance"><span>Collections</span><strong>'+html(amount(stats.collections))+'</strong></div>':'')+
    '</section><div class="overview-tools"><div class="intro-actions">'+quick.filter(([, ,section])=>available(section)&&permitted(actor,section,'add')).map(([label,go,,glyph])=>
      '<button class="quick-tile" data-go="'+go+'">'+svg(glyph)+'<span>'+label+'</span></button>').join('')+(canOpenStaffChat()?'<button class="quick-tile" data-go="staffChat"><span>💬 Staff Chat</span></button>':'')+'</div>'+
    '<details class="overview-dates"'+(dashboardFrom||dashboardTo?' open':'')+'><summary>'+svg('calendar')+' Date range'+
    '<small>'+html(dashboardFrom||dashboardTo ? [dashboardFrom,dashboardTo].filter(Boolean).join(' – ') : 'All dates')+'</small></summary>'+
    '<form id="dashboard-filter" class="dashboard-filter">'+input('from','From date',dashboardFrom,'date')+input('to','To date',dashboardTo,'date')+
    '<div class="head-actions"><button type="submit" class="primary">Apply dates</button>'+
    button('All dates','clearDashboardDates')+'</div></form></details>'+
    (['Owner','Admin'].includes(actor.role)?button('Office overview','officeOverview'):'')+'</div>'+
    dashboardWork()+dashboardFinanceWork()+
    '<div class="dashboard-priority"><div class="metrics">'+visibleStats.filter(([label])=>highlights.has(label)).map(metricCard).join('')+'</div>'+
    (feature?'<div class="overview-focus">'+(layout!=='slate'&&available('payments')?dashboardCollections(stats.receipts,stats.collections):'')+
      followupDashboard()+'</div>':followupDashboard())+'</div>'+
    '<div class="dashboard-grid overview-trends"><section class="panel overview-sales"><div class="panel-head"><div><h2>Monthly sales</h2><p>'+
    html((dashboardFrom||'All dates')+' — '+(dashboardTo||'Latest'))+'</p></div>'+tag('Bookings')+'</div>'+
    '<div class="bar-chart" role="img" aria-label="Sales by month">'+monthly.map(([day,n])=>
      '<div class="bar-column"><div class="bar" style="height:'+Math.max(2,Math.round(n/high*100))+
      '%" title="'+html(amount(n))+'"></div><small>'+day+'</small></div>').join('')+'</div></section>'+
    '<section class="panel overview-conversion"><div class="panel-head"><div><h2>Lead conversion</h2><p>Won leads as a share of all leads</p></div></div>'+
    '<div class="donut-area"><div class="donut" style="--progress:'+conversion+'%"><div><strong>'+conversion+
    '%</strong><span>Conversion</span></div></div><div><p><b>'+won+'</b> Won</p><p><b>'+stats.open+
    '</b> Active</p><p><b>'+leadCount+'</b> Total</p></div></div></section></div>'+
    '<div class="dashboard-grid overview-operations"><section class="panel"><div class="panel-head"><div><h2>Upcoming & overdue</h2><p>Installments</p></div></div>'+
    alertsTable(upcoming().slice(0,6))+'</section><section class="panel"><div class="panel-head"><div><h2>Top dealers</h2><p>Booked sales value</p></div></div>'+
    (dealerTotals.length ? dealerTotals.map(([name,n])=>'<div class="pair"><span>'+html(name)+'</span><b>'+html(amount(n))+'</b></div>').join('') :
      '<p class="muted">Assigned dealer sales appear here.</p>')+
    (financial ? '<div class="pair"><span>Income / expense</span><b>'+html(amount(financial.income))+' / '+html(amount(financial.expense))+'</b></div>' : '')+
    '</section></div>'+
    '<div class="dashboard-grid overview-insights">'+
    (available('leads')?'<section class="panel overview-pipeline"><h2>Lead pipeline</h2>'+
      stages.map(stage=>{
        const count=stats.leads.filter(row=>row.values.stage===stage).length;
        return '<div class="pair funnel-stage"><span>'+html(stage)+'</span><b>'+count+'</b>'+
          '<div class="funnel-track" aria-hidden="true"><i style="--fill:'+Math.round(count/Math.max(1,leadCount)*100)+'%"></i></div></div>';
      }).join('')+'</section>':'')+
      (available('inventory')?'<section class="panel overview-inventory"><div class="panel-head"><h2>Inventory status</h2>'+button('View inventory','inventory')+'</div>'+
        [...new Set([...statuses,'Held'])].map(status=>{
          const inventory=active('inventory');
          const count=inventory.filter(row=>plotStatus(row)===status).length;
          return '<div class="pair funnel-stage"><span>'+actionLink(status,'dashboardList:inventory:'+status)+'</span><b>'+count+'</b>'+
            '<div class="funnel-track" aria-hidden="true"><i style="--fill:'+Math.round(count/Math.max(1,inventory.length)*100)+'%"></i></div></div>';
        }).join('')+'</section>':'')+
      (teal&&available('commissions')?dashboardCommissions():'')+'</div>'+
    (available('leads')?'<section class="panel overview-sources"><h2>Lead sources</h2>'+
      sections([...sources],['Source','Leads','Won','Conversion'],([name,[count,wins]])=>
        tr(html(name),html(count),html(wins),html(Math.round(wins/count*100)+'%')))+'</section>':'')+
    '<div class="metrics overview-secondary">'+visibleStats.filter(([label])=>!highlights.has(label)).map(metricCard).join('')+'</div></div>';
}

function filteredRows(section) {
  const q=filter.trim().toLowerCase();
  const rows=active(section).filter(row=>(!statusFilter || [row.values.status,row.values.stage,row.values.category].includes(statusFilter)) &&
    (!q || Object.entries(row.values).some(([key,value])=>!['cover','attachment'].includes(key) && value.toLowerCase().includes(q))));
  if (sort==='name') rows.sort((a,b)=>a.values.name.localeCompare(b.values.name));
  if (sort==='price') rows.sort((a,b)=>Number(a.values.price||0)-Number(b.values.price||0));
  if (sort==='recent') rows.sort((a,b)=>b.updatedAt-a.updatedAt);
  return rows;
}

function selectOptions(items,current='',blank='') {
  return (blank ? '<option value="">'+html(blank)+'</option>' : '')+items.map(item=>{
    const [value,label]=Array.isArray(item)?item:[item,item];
    return '<option value="'+html(value)+'" '+(String(value)===String(current)?'selected':'')+'>'+html(label)+'</option>';
  }).join('');
}

function canExport(section) {return permitted(actor,section,'export');}
function exportsBar(section) {
  return canExport(section) ? button('PDF','pdf:'+section)+button('CSV','csv:'+section)+button('Excel','xlsx:'+section) : '';
}

function listTools(section,rows) {
  const tags=[...new Set(active(section).flatMap(row=>[row.values.status,row.values.stage,row.values.category]).filter(Boolean))];
  return '<div class="list-tools"><label class="inline-search">'+svg('search')+
    '<input id="list-filter" aria-label="Filter records" placeholder="Filter records…" value="'+html(filter)+'"></label>'+
    '<select id="status-filter" aria-label="Status or category">'+selectOptions(tags,statusFilter,'All statuses')+'</select>'+
    '<select id="sort-filter" aria-label="Sort">'+selectOptions([['recent','Most recent'],['name','Name A–Z'],['price','Price low to high']],sort)+'</select>'+
    (section === 'leads' ? button(pipeline?'Exit pipeline':'Pipeline','togglePipeline') : '')+
    (section === 'followups' ? button('Calendar','calendar') : '')+'<span class="muted">'+rows.length+' records</span></div>';
}

function smallImage(value,name) {
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value ?? '') ?
    '<img loading="lazy" src="'+html(value)+'" alt="'+html(name)+'">' : '';
}

function inventoryCards(rows) {
  if (!rows.length) return sections([],[],()=>{});
  return '<div class="card-grid">'+rows.map(row=>{
    const v=row.values;
    return '<button class="item-card property-card" data-go="details:inventory:'+row.id+'"><div class="cover property-cover">'+
      (smallImage(v.cover,v.name)||'<span class="property-symbol">'+svg('inventory')+'</span>')+
      '<span class="property-status">'+tag(plotStatus(row))+'</span></div><div class="item-body"><h3>'+html(v.name)+'</h3>'+
      '<p>'+html([v.category,v.size,v.location].filter(Boolean).join(' · '))+'</p><b>'+
      html(v.price ? amount(Math.round(Number(v.price)*100)) : '—')+'</b></div></button>';
  }).join('')+'</div>';
}

function peopleCards(section,rows) {
  if (!rows.length) return '<p class="quiet-empty">No records match.</p>';
  return '<div class="people-grid">'+rows.map(row=>{
    const v=row.values;
    const initials=v.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
    return '<article class="person-card"><button type="button" class="person-open" aria-label="'+html(v.name)+'" data-go="details:'+section+':'+row.id+
      '"><span class="person-top"><span class="person-avatar">'+html(initials)+'</span>'+(v.stage?tag(v.stage):'')+
      '</span><strong>'+html(v.name)+'</strong><span class="muted">'+
      html([v.phone,v.interest||v.email||v.source].filter(Boolean).join(' · '))+'</span></button>'+contactActions(v.phone)+'</article>';
  }).join('')+'</div>';
}

function pipelineTable(rows) {
  return '<div class="kanban">'+stages.map(stage=>{
    const matches=rows.filter(item=>(item.values.stage || 'New')===stage);
    return '<section class="kanban-col" data-stage="'+stage+'"><header><b>'+stage+'</b><span>'+matches.length+'</span></header>'+
      matches.slice(0,limit).map(row=>'<button draggable="true" data-drag="'+row.id+'" data-go="details:leads:'+row.id+
      '"><b>'+html(row.values.name)+'</b><small>'+html(row.values.source ?? '')+'</small></button>').join('')+'</section>';
  }).join('')+'</div>';
}

function enquiryNeedsReply(row) {
  const latest=(row.messages ?? []).slice().reverse().find(entry=>entry.direction!=='Internal note');
  return latest ? latest.direction==='Inbound' : ['New','Waiting'].includes(row.values.status || 'New');
}

function enquiryConversation(row) {
  const messages=row.messages ?? [];
  const latest=messages.slice(-50).reverse();
  return '<section class="panel"><h3>Conversation log</h3><p class="muted">Record messages received or sent outside Asaas.</p>'+
    sections(latest,['When','Direction','Channel','Message'],entry=>tr(
      html(displayDate(entry.at)),tag(entry.direction),html(entry.channel),html(entry.body)))+
    (messages.length>50?'<p>Showing the latest 50 entries.</p>':'')+
    (permitted(actor,'enquiries','edit')?button('Log message','enquiryMessage:'+row.id,true):'')+'</section>';
}

function enquiriesPage() {
  const rows=active('enquiries');
  const history=filter==='converted';
  return heading('Online Enquiries',history?'Completed transfers and linked records.':'Reply, assign an agent or transfer an enquiry.',
    button(history?'Active inbox':'Converted history','enquiryHistory')+
    (permitted(actor,'enquiries','add')?button('Add enquiry','new:enquiries',true):''))+
    sections(rows.filter(row=>Boolean(row.conversion)===history).slice().reverse(),['Contact','Source','Assigned','Status','Action'],row=>tr(
      actionLink(row.values.name,'details:enquiries:'+row.id),html(row.values.source || 'Other'),
      html(row.values.assigned || 'Unassigned'),
      tag(row.conversion?'Converted':row.values.status || 'New')+
        (enquiryNeedsReply(row) && row.values.status!=='Closed'?tag('Needs reply'):''),row.conversion && available(row.conversion.section)
        ?actionLink('Open '+(row.conversion.section==='leads'?'lead':'client'),'details:'+row.conversion.section+':'+row.conversion.recordId)
        :actionLink('Open enquiry','details:enquiries:'+row.id)));
}

let attendanceDate='';
let attendanceMonth='';
let homeExpenseMonth='';
function attendancePage() {
  const day=attendanceDate || today();
  const rows=active('attendance').filter(row=>row.values.due===day);
  const month=attendanceMonth || day.slice(0,7);
  const monthly=new Map();
  for (const {values} of attendanceByShift(active('attendance'))) {
    if (!values.employee || !values.due?.startsWith(month)) continue;
    if (!monthly.has(values.employee)) monthly.set(values.employee,{Present:0,Late:0,Absent:0,Leave:0,overtime:0});
    const totals=monthly.get(values.employee);
    if (['Present','Late','Absent','Leave'].includes(values.status)) totals[values.status]++;
    const minutes=Number(values.overtime || 0);
    if (Number.isInteger(minutes) && minutes>0 && minutes<=1440) totals.overtime+=minutes;
  }
  return heading('Attendance','Review daily entries and monthly totals.',permitted(actor,'attendance','add')?
    button('Add attendance','new:attendance',true):'')+
    '<div class="panel">'+input('attendanceDate','Date',day,'date')+'</div>'+
    sections(rows,['Employee','Status','Shift','Check-in','Check-out','Overtime (min)',''],row=>tr(
      html(info('staff',row.values.employee)),tag(row.values.status),html(row.values.shift || '—'),
      html(row.values.checkIn || '—'),html(row.values.checkOut || '—'),html(row.values.overtime || '0'),
      actionLink('Open','details:attendance:'+row.id)))+
    '<section class="panel"><h2>Monthly summary</h2>'+input('attendanceMonth','Month',month,'month')+
    sections([...monthly],['Employee','Present','Late','Absent','Leave','Overtime (min)'],([id,totals])=>tr(
      html(info('staff',id)),html(totals.Present),html(totals.Late),html(totals.Absent),html(totals.Leave),html(totals.overtime)))+'</section>';
}

function homeExpensesPage() {
  const month=homeExpenseMonth || today().slice(0,7);
  const rows=active('homeExpenses').filter(row=>row.values.due?.startsWith(month)).sort((a,b)=>b.values.due.localeCompare(a.values.due));
  return heading('Home Expenses','Private household spending.',button('Add expense','new:homeExpenses',true))+
    '<div class="panel">'+input('homeExpenseMonth','Month',month,'month')+
    '<p><strong>'+html(amount(rows.reduce((sum,row)=>sum+Math.round(Number(row.values.amount)*100),0)))+'</strong> spent</p></div>'+
    sections(rows,['Date','Expense','Category','Amount'],row=>tr(html(row.values.due),
      actionLink(row.values.name,'details:homeExpenses:'+row.id),html(row.values.category || '—'),
      html(amount(Math.round(Number(row.values.amount)*100)))));
}

function recordFieldLabel(key,value) {
  if (!value) return value;
  if (key==='booking') {
    const booking=workspace.bookings.find(row=>row.id===value);
    return booking ? bookingChoice(booking) : '—';
  }
  if (key==='dealer') return available('dealers')?info('dealers',value):'Linked dealer';
  if (key==='campaign' && available('campaigns')) return info('campaigns',value);
  if (key==='lead' && available('leads')) return info('leads',value);
  if (key==='client') return clientLabel(value);
  if (key==='item' && available('inventory')) return info('inventory',value);
  return value;
}

function collection(section) {
  if (section==='enquiries') return enquiriesPage();
  if (section==='attendance') return attendancePage();
  if (section==='homeExpenses') return homeExpensesPage();
  const rows=filteredRows(section);
  const add=permitted(actor,section,'add') ? button('+ Add '+title(section).replace(/s$/,''),'new:'+section,true) : '';
  const details={leads:'Track inquiries and move leads through the sales pipeline.',clients:'Find client records, bookings, payments and documents.',
    inventory:'Manage properties, project locations, prices and availability.',dealers:'Track dealer assignments, sales and commission balances.',
    followups:'Manage upcoming and overdue outreach.',tasks:'Assign work and track completion.'};
  const catalog=viewFor(section)==='catalog';
  const fields=Object.entries(modules[section].fields).filter(([key])=>!['cover','attachment','cnic','notes','body','description'].includes(key)).slice(0,6);
  if (section==='inventory') fields.push(['status','Status']);
  const cell=(key,value)=>['status','stage'].includes(key)?tag(value):amountKeys.has(key) && value?html(amount(Math.round(Number(value)*100))):html(value || '—');
  return heading(title(section),details[section] ?? 'Manage '+title(section).toLowerCase()+' for this workspace.',exportsBar(section)+(permitted(actor,section,'add')?button('Import','import:'+section):'')+
    (section==='inventory'?button('Scan QR','scan')+button('Project map','plotMap')+(available('marketSurvey')?button('Market Survey','marketSurvey'):''):'')+add)+
    listTools(section,rows)+'<div id="list-body">'+(catalog && section==='inventory' ? inventoryCards(rows.slice(0,limit)) :
    section==='leads' && pipeline ? pipelineTable(rows) :
    catalog && section==='followups' ? followupCards(rows.slice(0,limit)) :
    catalog && ['leads','clients','dealers','staff'].includes(section) ? peopleCards(section,rows.slice(0,limit)) :
    sections(rows.slice(0,limit),[...fields.map(([,label])=>label),...(['verifiedMaps','dealFiles'].includes(section)?['Review']:[]),''],row=>tr(...fields.map(([key])=>
      key==='name'?actionLink(row.values.name,'details:'+section+':'+row.id):
      key==='status' && section==='inventory'?tag(plotStatus(row)):cell(key,recordFieldLabel(key,row.values[key]))),
      ...(['verifiedMaps','dealFiles'].includes(section)?[tag(isReviewed(row)?'Verified':'Awaiting review')]:[]),
      actionLink('Open','details:'+section+':'+row.id)+
        (section==='followups'&&available('leads')?
          contactActions(active('leads').find(item=>item.id===row.values.lead)?.values.phone):''))))+
    (rows.length>limit ? '<div class="more">'+button('Show more','more')+'</div>' : '')+'</div>';
}

function bookingsPage() {
  const data=workspace.bookings.filter(row=>!filter || [row.id,info('clients',row.client),info('inventory',row.item)].some(v=>v.toLowerCase().includes(filter.toLowerCase())));
  return heading('Bookings','Manage sales, token receipts and installment schedules.',
    exportsBar('booking')+(permitted(actor,'booking','add')?button('+ New booking','newBooking',true):''))+
    '<div class="list-tools"><label class="inline-search">'+svg('search')+
    '<input id="list-filter" aria-label="Filter records" placeholder="Filter bookings…" value="'+html(filter)+'"></label></div>'+
    sections(data.slice().reverse(),['Client','Item','Date','Sale amount','Paid','Balance','Status'],row=>tr(
      actionLink(info('clients',row.client),'bookingDetail:'+row.id),html(info('inventory',row.item)),html(row.date),
      html(amount(row.net)),html(amount(row.paid)),html(amount(bookingBalance(row))),
      tag(row.cancelledAt?'Cancelled':bookingBalance(row)===0?'Sold':'Booked')));
}

function paymentsPage() {
  return heading('Receipts','Review money collected across cash and bank accounts.',exportsBar('payments')+
    (permitted(actor,'payments','add')?button('+ Record receipt','newReceipt',true):''))+
    sections(workspace.payments.slice().reverse(),['Date','Client','Account','Amount',''],row=>{
      const booking=workspace.bookings.find(item=>item.id===row.booking);
      return tr(html(row.date),html(clientLabel(booking?.client)),html(row.account),html(amount(row.amount)),
        canExport('payments') ? actionLink('Receipt PDF','receiptPdf:'+row.id)+' '+actionLink('Print','printReceipt:'+row.id) : '');
    });
}

function commissionsPage() {
  return heading('Commissions','Dealer bookings create commission records automatically. Review eligibility, approvals and payouts.',
    exportsBar('commissions')+(available('company')?button('Commission settings','companyCommission'):'') )+
    '<div class="summary-grid">'+[['Pending','Pending'],['Approved','Approved'],['Paid','Paid']].map(([label,status])=>
      '<section class="panel"><span class="muted">'+label+'</span><h2>'+html(amount(workspace.commissions
        .filter(row=>row.status===status).reduce((total,row)=>total+(status==='Paid'?row.paid:row.amount-row.paid),0)))+'</h2></section>').join('')+'</div>'+
    sections(workspace.commissions,['Dealer','Earned','Paid','Balance','Status',''],row=>tr(html(info('dealers',row.payeeId)),
      html(amount(row.amount)),html(amount(row.paid)),html(amount(row.status==='Cancelled'?0:row.amount-row.paid)),
      tag(row.status==='Pending'&&row.eligible?'Eligible':row.status),
      permitted(actor,'commissions','approve') ? row.status==='Pending'&&row.eligible?actionLink('Approve','commission:approve:'+row.id):
        row.status==='Approved'?actionLink('Pay','commission:pay:'+row.id):'' : ''));
}

function financeTotals(filtered=true,from=reportFrom,to=reportTo) {
  const vouchers=workspace.vouchers.filter(row=>!filtered||
    ((!from||row.payload.date>=from)&&(!to||row.payload.date<=to)));
  const asOf=workspace.vouchers.filter(row=>!filtered||!to||row.payload.date<=to);
  const sheet=new Map(trialBalance({...workspace,vouchers:asOf}).map(row=>[row.accountId,row.debit-row.credit]));
  const balance=trialBalance({...workspace,vouchers});
  const byId=new Map(balance.map(row=>[row.accountId,row.debit-row.credit]));
  const sum=(type,balances=byId)=>Number(workspace.accounts.filter(account=>account.type===type)
    .reduce((n,a)=>n+(balances.get(a.id)??0n),0n));
  return {assets:sum('Asset',sheet),liabilities:-sum('Liability',sheet),equity:-sum('Equity',sheet),
    earnings:-sum('Income',sheet)-sum('Expense',sheet),income:-sum('Income'),
    expense:sum('Expense'),balance,byId,vouchers};
}

function financePage() {
  const f=financeTotals();
  const unpaid=workspace.bookings.filter(row=>!row.cancelledAt&&bookingBalance(row)>0);
  const cash=f.vouchers.flatMap(row=>row.payload.lines.filter(line=>options.cash.includes(line.accountId))
    .map(line=>({...line,date:row.payload.date})));
  const cashIn=cash.reduce((sum,row)=>sum+row.debit,0);
  const cashOut=cash.reduce((sum,row)=>sum+row.credit,0);
  const shortcuts=[['Receipts','payments'],['Expenses','expenses'],['Staff payments','payroll'],['Vouchers','vouchers']];
  return heading('Finance','Cash movement, profit and loss, trial balance and receivables.',
    exportsBar('finance')+button('Save report view','saveReport')+(permitted(actor,'vouchers','add')?button('+ Post voucher','voucher',true):''))+
    '<section class="panel"><form id="report-filter" class="form-grid">'+
    input('from','From date',reportFrom,'date')+input('to','Through date',reportTo,'date')+
    '<div class="wide"><button class="primary" type="submit">Apply dates</button></div></form></section>'+
    '<nav class="intro-actions finance-shortcuts" aria-label="Finance shortcuts">'+
    shortcuts.filter(([,id])=>available(id)).map(([label,id])=>button(label,id)).join('')+'</nav>'+
    '<div class="summary-grid">'+[['Cash in',cashIn],['Cash out',cashOut],['Net cash movement',cashIn-cashOut],['Income',f.income],['Expenses',f.expense],['Net profit',f.income-f.expense],
      ['Assets',f.assets],['Liabilities',f.liabilities],['Equity incl. earnings',f.equity+f.earnings]].map(([name,n])=>
      '<div class="panel"><span class="muted">'+name+'</span><h2>'+html(amount(n))+'</h2></div>').join('')+
    '</div><section class="panel"><h2>Trial balance</h2>'+
    sections(f.balance,['Account','Debit','Credit'],row=>tr(
      actionLink(workspace.accounts.find(a=>a.id===row.accountId)?.name,'ledger:'+row.accountId),
      html(amount(row.debit)),html(amount(row.credit))))+'</section><section class="panel"><h2>Receivable aging</h2>'+
    sections(unpaid.flatMap(row=>scheduleBalances(row).filter(due=>due.balance).map(due=>({...due,client:row.client}))),
      ['Client','Due','Age','Balance'],row=>tr(html(info('clients',row.client)),html(row.due),
        html(Math.max(0,Math.floor((Date.parse(today())-Date.parse(row.due))/86400000))+' days'),html(amount(row.balance))))+
    '</section><section class="panel"><h2>Cash and bank activity</h2>'+
    sections(cash,
      ['Date','Account','In','Out'],row=>tr(html(row.date),html(row.accountId),html(amount(row.debit)),html(amount(row.credit))))+'</section>'+
    ((workspace.purchases??[]).some(row=>row.status==='Received'&&row.amount>row.paid)?
    '<section class="panel"><h2>Supplier payable aging</h2>'+
    sections((workspace.purchases??[]).filter(row=>row.status==='Received'&&row.amount>row.paid),
      ['Supplier','Received','Age','Balance'],row=>tr(html(info('suppliers',row.supplier)),html(row.receivedDate),
        html(Math.max(0,Math.floor((Date.parse(today())-Date.parse(row.receivedDate))/86400000))+' days'),
        html(amount(row.amount-row.paid))))+'</section>':'')+
    '<section class="panel"><h2>Expected installment collections</h2>'+
    sections(installmentForecast(),['Due month','Scheduled balance'],row=>tr(html(row.month),html(amount(row.total))))+
    '</section><section class="panel"><h2>Budget vs. actual</h2>'+
    sections(budgetPerformance(),['Budget','Month','Planned','Actual expense','Remaining'],row=>tr(html(row.name),html(row.period),
      html(amount(row.planned)),html(amount(row.actual)),html(amount(row.planned-row.actual))))+'</section>';
}

function vouchersPage() {
  return heading('Vouchers','Review the day book. Posted entries can be corrected with a reversal.',exportsBar('vouchers')+
    (permitted(actor,'vouchers','approve') ? button('Close a period','closePeriod'):'')+(permitted(actor,'vouchers','add') ? button('+ Post voucher','voucher',true):''))+
    sections(workspace.vouchers.slice().reverse(),['Date','Type','Reference','Amount',''],row=>tr(html(row.payload.date),
      tag(row.payload.type),html(row.payload.memo||row.id.slice(0,8)),html(amount(row.payload.lines.reduce((total,line)=>total+line.debit,0))),
      actionLink('Open','voucherDetail:'+row.id)));
}

function accountsPage() {
  return heading('Chart of accounts','Review ledgers and add business-specific accounts.',exportsBar('accounts')+
    (permitted(actor,'accounts','add')?button('+ New account','account',true):''))+
    sections(workspace.accounts,['Account','Type','Ledger'],row=>tr(html(row.name),tag(row.type),actionLink('Open','ledger:'+row.id)));
}

function input(name,label,value='',type='text',attributes='') {
  return '<label>'+html(label)+'<input name="'+name+'" type="'+type+'" value="'+html(value)+'" '+attributes+'></label>';
}
function textarea(name,label,value='') {
  return '<label>'+html(label)+'<textarea name="'+name+'">'+html(value)+'</textarea></label>';
}
function select(name,label,items,value='',blank='') {
  return '<label>'+html(label)+'<select aria-label="'+html(label)+'" name="'+name+'">'+selectOptions(items,value,blank)+'</select></label>';
}
function formPanel(name,detail,fields,save,options={}) {
  if (!showDialog(name,'<p class="muted">'+html(detail)+'</p><form class="dialog-form">'+
    '<div class="form-grid">'+fields+'</div>'+(options.checkClients?'<div class="client-matches" role="status" hidden></div>':'')+'<p class="form-error" role="alert" hidden></p>'+
    '<div class="dialog-actions"><button type="button" class="secondary" data-go="dialogClose">Cancel</button>'+
    '<button class="primary" type="submit">'+html(options.label ?? 'Save')+'</button></div></form>')) return;
  const form=one('form',modal);
  if (options.className) form.classList.add(options.className);
  if (options.clientContacts) bindClientContacts(form);
  let allowSharedEmail=false;
  form.addEventListener('input',event=>{
    if (event.target.matches('[data-contact-search]')) return;
    dialogDirty=true;
    allowSharedEmail=false;
    const warning=one('.client-matches',form);
    if (warning) warning.hidden=true;
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=one('[type=submit]',form);
    const errorNode=one('.form-error',form);
    submit.disabled=true;
    errorNode.hidden=true;
    try {
      const data=Object.fromEntries(new FormData(form));
      const matches=options.checkClients?.(data) ?? [];
      const phoneInUse=matches.some(match=>isPhoneMatch(match,data));
      const canSaveSeparate=Boolean(String(data.phone || '').replace(/\D/g,'').length>=7);
      const confirmedSharedEmail=allowSharedEmail && canSaveSeparate && !phoneInUse;
      allowSharedEmail=false;
      if (matches.length && !confirmedSharedEmail) {
        const warning=one('.client-matches',form);
        warning.innerHTML='<p>'+(phoneInUse ? 'A client already uses this phone number.' :
          canSaveSeparate ? 'A client already uses this email. If this is a different client, you can save a separate record.' :
          'A client already uses this email. Enter a different phone number to save a separate client.')+'</p>'+
          matches.map(match=>'<button type="button" class="secondary" data-go="'+html('details:clients:'+match.id)+'">'+
            html('Open existing client · '+(match.values.name || 'Client'))+'</button>').join('')+
          (!phoneInUse && canSaveSeparate ? '<button type="button" class="secondary" data-save-separate>Save separate client</button>' : '');
        const separate=one('[data-save-separate]',warning);
        if (separate) separate.onclick=()=>{
          allowSharedEmail=true;
          form.requestSubmit(submit);
          allowSharedEmail=false;
        };
        warning.hidden=false;
        submit.disabled=false;
        return;
      }
      const result=await save(data);
      closeDialog(true);
      render();
      options.afterSave?.(result);
    } catch (error) {
      errorNode.textContent=errorText(error);
      errorNode.hidden=false;
      submit.disabled=false;
    }
  });
}
function showDialog(name,body) {
  if (modal.open && !closeDialog()) return false;
  const view=viewFor(route);
  modal.innerHTML='<div class="dialog-head"><h2>'+html(name)+'</h2><button class="icon-btn" title="Close" data-go="dialogClose">'+svg('close')+'</button></div>'+
    (body.includes('data-record-layout')?recordViewControls(viewFor('recordDialog'),'dialogRecordView'):'')+body;
  applyRecordView(modal,body.includes('data-record-layout')?viewFor('recordDialog'):view);
  dialogDirty=false;
  modal.classList.remove('nav-sheet');
  modal.showModal();
  return true;
}
  const isBackdrop = event => {
    const bounds = modal.getBoundingClientRect();
    return event.target === modal && (event.clientX < bounds.left || event.clientX >= bounds.right ||
      event.clientY < bounds.top || event.clientY >= bounds.bottom);
  };
  let startedOutside = false;
  modal.addEventListener('pointerdown',event => {startedOutside = isBackdrop(event);});
  modal.addEventListener('click',event => {
    if (startedOutside && isBackdrop(event)) closeDialog();
    startedOutside = false;
  });

function closeDialog(force=false) {
  if (!modal.open) return true;
  if (dialogDirty && !force && !confirm('Discard unsaved changes?')) return false;
  dialogDirty=false;
  if (camera) {camera.getTracks().forEach(track=>track.stop());camera=null;}
  stopBriefingAudio();
  modal.close();
  return true;
}

async function readFile(file,image,maxSize=1150) {
  if (!file?.size) return '';
  if (image) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 16000000) throw new Error('Choose a JPG, PNG or WebP image under 16 MB');
    const bitmap = await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,maxSize/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    bitmap.close();
    let quality=.77, output=canvas.toDataURL('image/jpeg',quality);
    while (output.length>270000&&quality>.25) output=canvas.toDataURL('image/jpeg',quality-=.1);
    if (output.length>270000) throw new Error('Could not compress this image enough');
    return output;
  }
  if (!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)||file.size>320000) {
    throw new Error('Choose a PDF or image under 320 KB');
  }
  return new Promise((resolve,reject)=>{
    const fileReader=new FileReader();
    fileReader.onload=()=>resolve(fileReader.result);
    fileReader.onerror=()=>reject(fileReader.error);
    fileReader.readAsDataURL(file);
  });
}

const list = columns => '<dl class="details-grid">'+columns.map(([label,value])=>'<div><dt>'+html(label)+'</dt>'+
  '<dd>'+html(value || '—')+'</dd></div>').join('')+'</dl>';

function recordForm(section,row,prefill={},afterSave) {
  if (section==='marketSurvey') return marketSurveyForm(row,prefill);
  if (!permitted(actor,section,row?'edit':'add')) throw new Error('Record permission denied');
  const values=row?.values ?? prefill;
  const entries = Object.entries(modules[section].fields)
    .filter(([name])=>section!=='inventory'||!['quantity','reorder'].includes(name))
    .map(([name,label])=>{
    const value=values[name] ?? '';
    if (name==='portalVisibility') return ['Owner','Admin'].includes(actor.role)
      ? select(name,label,['Private','Shared'],value || 'Private') : '';
    if (['notes','description','body'].includes(name)) return textarea(name,label,value);
    if (['cover','attachment'].includes(name)) return input(name,label,'','file',
      'accept="'+(name==='cover'?'image/png,image/jpeg,image/webp':'image/png,image/jpeg,image/webp,application/pdf')+'"');
    if (section==='attendance' && ['checkIn','checkOut'].includes(name)) return input(name,label,value,'time');
    if (section==='attendance' && name==='overtime') return input(name,label,value,'number','min="0" max="1440" step="1"');
    if (name==='status' && section==='officePayments') return select(name,label,['Planned','Paid','Cancelled'],value || 'Planned');
    if (name==='booking' && section==='dealFiles') return select(name,label,workspace.bookings.filter(row=>!row.cancelledAt)
      .map(row=>[row.id,bookingChoice(row)]),value,'Choose booking');
    if (name==='category' && section==='dealFiles') return select(name,label,dealChecklist,value,'Choose checklist item');
    if (name==='status' && section==='salesVisits') return select(name,label,['Planned','Completed','Cancelled'],value || 'Planned');
    if (name==='status' && section==='enquiries') return select(name,label,['New','Replied','Waiting','Closed'],value || 'New');
    if (name==='status' && section==='attendance') return select(name,label,
      [...new Set(['Present','Late','Absent','Leave',...(value?[value]:[])])],value || 'Present');
    if (name==='status') return select(name,label,section==='inventory' ?
      ['Available','On Hold',...(['Booked','Sold'].includes(value)?[value]:[])] : options.status,value);
    if (name==='stage' || name==='source') return select(name,label,options[name],value);
    const map={campaign:'campaigns',dealer:'dealers',client:'clients',item:'inventory',lead:'leads',employee:'staff'};
    if (map[name]) return select(name,label,name==='client'?clientChoices():choices(map[name]),value,'Select '+label.toLowerCase());
    if (name==='account') return select(name,label,workspace.accounts.map(a=>[a.id,a.name]),value,'Select account');
    return input(name,label,value,name==='due'?'date':name==='email'?'email':['phone','customerPhone'].includes(name)?'tel':'text',
      name==='name'?'required maxlength="160"':amountKeys.has(name)?'inputmode="decimal"':name==='rate'?'inputmode="decimal"':'');
  });
  const formSections=[
    ['Contact details','crm',['name','phone','email','cnic']],
    ['Property interest','inventory',['interest','budget','desiredSize','desiredSociety','desiredBlock','source']],
    ['Lead tracking','work',['stage','assigned','campaign','notes']]
  ];
  const fields=section==='leads'?formSections.map(([label,glyph,names])=>
    '<fieldset class="lead-section"><legend>'+svg(glyph)+html(label)+'</legend><div class="lead-fields">'+
    names.map(name=>entries[Object.keys(modules.leads.fields).indexOf(name)]).join('')+'</div></fieldset>').join(''):entries.join('');
  const clientContacts=section==='clients' && !row;
  const contactTools=clientContacts ? '<div class="client-contact-tools wide">'+
    '<button type="button" class="secondary" data-pick-contact hidden>Choose from Contacts</button>'+
    '<button type="button" class="secondary" data-import-contact>Import contact (.vcf)</button>'+
    '<input type="file" accept=".vcf,.vcard,text/vcard,text/x-vcard" data-contact-file hidden>'+
    '<input type="search" aria-label="Search imported contacts" placeholder="Search by name, phone or email" data-contact-search hidden>'+
    '<select aria-label="Choose an imported contact" data-contact-list hidden></select>'+
    '<p class="muted" role="status" data-contact-status></p></div>' : '';
  formPanel((row?'Edit ':'Add ')+title(section).replace(/s$/,''),
    section==='leads'?'Capture contact details, property interest and the sales stage.':'',
    (['leads','followups'].includes(section)
      ?'<div><button type="button" class="secondary" data-go="dictateNotes">🎙 Roman Urdu voice</button><p class="muted" role="status" data-dictation-status></p></div>'
      :'')+contactTools+fields,async data=>{
    for (const name of ['cover','attachment']) if (Object.hasOwn(data,name)) {
      const proofImage=['dealFiles','verifiedMaps'].includes(section) && data[name]?.type?.startsWith('image/');
      const encoded=await readFile(data[name],name==='cover' || proofImage,proofImage?2000:1150);
      if (encoded) data[name]=encoded; else delete data[name];
    }
    for (const name of amountKeys) if (data[name]) cents(data[name]);
    const patch=Object.fromEntries(Object.entries(data).filter(([key,value])=>!row||value!==values[key]));
    const recordId=row?.id ?? crypto.randomUUID();
    await command({type:'upsert',section,recordId,baseVersion:row?.version ?? 0,patch});
    if (section!=='clients') toast('Record saved');
    return recordId;
  },{className:section==='leads'?'lead-form':'',afterSave,clientContacts,
    checkClients:section==='clients' ? details=>matchingClients(
      active('clients').filter(client=>client.id!==row?.id),
      {phone:details.phone!==row?.values.phone ? details.phone : '',
        email:details.email!==row?.values.email ? details.email : ''}
    ) : undefined});
}

function clientProfile(row,tab='overview') {
  const {id,values:v}=row;
  const bookings=workspace.bookings.filter(entry=>entry.client===id);
  const bookingIds=new Set(bookings.map(entry=>entry.id));
  const receipts=workspace.payments.filter(entry=>bookingIds.has(entry.booking));
  const documents=active('documents').filter(entry=>entry.values.client===id);
  const visits=available('salesVisits')?active('salesVisits').filter(entry=>entry.values.client===id)
    .sort((a,b)=>String(b.values.due).localeCompare(String(a.values.due))):[];
  const tabs=[...(available('salesVisits')?[['visits','Plot visits']]:[]),['overview','Overview'],['bookings','Bookings'],['payments','Payments'],['documents','Documents'],['timeline','Timeline']];
  let content;
  if (tab==='visits') content=(permitted(actor,'salesVisits','add')?button('Record plot visit','visitForClient:'+id,true):'')+
    sections(visits,['Date','Plot','Status','Notes'],entry=>tr(
      actionLink(entry.values.due,'details:salesVisits:'+entry.id),html(info('inventory',entry.values.item)),
      html(entry.values.status),html(entry.values.notes||'—')));
  else if (tab==='bookings') content=sections(bookings,['Property','Sale','Paid','Balance'],entry=>tr(actionLink(info('inventory',entry.item),'bookingDetail:'+entry.id),html(amount(entry.net)),html(amount(entry.paid)),html(amount(bookingBalance(entry)))));
  else if (tab==='payments') content=sections(receipts,['Date','Amount'],entry=>tr(html(entry.date),html(amount(entry.amount))));
  else if (tab==='documents') content=sections(documents,['Document'],entry=>tr(actionLink(entry.values.name,'details:documents:'+entry.id)));
  else if (tab==='timeline') {
    const events=[...bookings.map(entry=>[entry.date,'Booking · '+info('inventory',entry.item),'bookingDetail:'+entry.id]),
      ...receipts.map(entry=>[entry.date,'Payment · '+amount(entry.amount),'bookingDetail:'+entry.booking]),
      ...visits.map(entry=>[entry.values.due,'Plot visit · '+info('inventory',entry.values.item),'details:salesVisits:'+entry.id])];
    events.sort((a,b)=>String(b[0]).localeCompare(String(a[0])));
    content=sections(events,['Date','Activity'],([date,label,go])=>tr(html(date),actionLink(label,go)));
  } else content=list(Object.entries(modules.clients.fields).filter(([key])=>v[key]).map(([key,label])=>[label,v[key]]));
  showDialog(v.name,'<section class="client-hero"><span class="person-avatar">'+html(v.name.slice(0,2).toUpperCase())+
    '</span><div><span>Outstanding balance</span><strong>'+html(amount(bookings.reduce((total,entry)=>total+bookingBalance(entry),0)))+
    '</strong></div>'+contactActions(v.phone)+'</section><nav class="profile-tabs" aria-label="Client profile sections">'+
    tabs.map(([key,label])=>'<button aria-pressed="'+(tab===key)+'" data-go="clientTab:'+id+':'+key+'">'+label+'</button>').join('')+'</nav>'+content+
    '<div class="dialog-actions">'+(row.enquiryOrigin && available('enquiries')
      ?button('Original enquiry','details:enquiries:'+row.enquiryOrigin.id):'')+(canExport('clients')?button('Statement PDF','statement:clients:'+id):'')+
    (permitted(actor,'clients','delete')?button('Move to recycle bin','delete:clients:'+id):'')+
    (['Owner','Admin'].includes(actor.role)?button('Assign / transfer chat','assignClientChat:'+id)+button('Share selected plot','shareClientPlot:'+id):'')+
    (permitted(actor,'clients','edit')?button('Edit client','edit:clients:'+id,true):'')+'</div>');
}

function recordDetail(section,id) {
  if(!available(section)) throw new Error('Record permission denied');
  const row=active(section).find(item=>item.id===id);
  if (!row) throw new Error('Record unavailable');
  if (section==='clients') return clientProfile(row);
  const v=row.values;
  let extra = '';
  if (section==='marketSurvey') {
    const score=surveyScore(v);
    const label=score===null?'Not fully scored':score+'/100';
    extra+='<p>Assessment: '+html(label)+'</p>'+button('Rate history','surveyHistory:'+encodeURIComponent(JSON.stringify([v.project,v.block,v.category,v.size,v.terms])));
    if(v.dealer&&available('dealers')&&active('dealers').some(d=>d.id===v.dealer)) extra+=button('Open dealer','details:dealers:'+v.dealer);
    if(v.category==='Residential plot'&&v.terms==='Cash sale'&&available('inventory')) {
      extra+=button('Matching available plots','surveyInventory:'+id);
      if(permitted(actor,'inventory','add')) extra+=button('Add verified listing separately','surveyToInventory:'+id);
    }
  }
  if(section==='leads'&&available('marketSurvey')&&v.budget) extra+=button('Compare survey rates','surveyForLead:'+id);
  if(section==='inventory'&&available('marketSurvey')) extra+=button('Survey this location','surveyForInventory:'+id);

  if (['verifiedMaps','dealFiles'].includes(section)) {
    extra+='<p>'+tag(isReviewed(row)?'Office verified':'Awaiting review')+
      (isReviewed(row)?' '+html(displayDate(row.officeReview.at)):'')+'</p>';
    if (v.attachment?.startsWith('data:image/')) extra+=smallImage(v.attachment,v.name);
    if (permitted(actor,section,'approve')) extra+=button(isReviewed(row)?'Remove verification':'Verify reviewed file',
      'officeReview:'+section+':'+id);
  }
  if (section==='leads' && available('inventory')) {
    const preferences={budget:v.budget,size:v.desiredSize,society:v.desiredSociety,block:v.desiredBlock};
    const hasPreferences=Object.values(preferences).some(value=>String(value ?? '').trim());
    const label=hasPreferences
      ? 'Matching plots ('+matchingPlots(active('inventory'),preferences).length+')'
      : 'Find matching plots';
    extra+=button(label,(hasPreferences?'savedPlotMatches:':'plotMatches:')+id);
    if (hasPreferences) extra+=button('Change match filters','plotMatches:'+id);
  }
  if (row.enquiryOrigin) extra+= list([['Enquiry source',row.enquiryOrigin.source]])+
    (available('enquiries')?button('Original enquiry','details:enquiries:'+row.enquiryOrigin.id):'');
  if (section==='enquiries') {
    extra+=enquiryConversation(row)+contactActions(v.phone);
    if (v.phone && permitted(actor,'enquiries','edit')) extra+=button('Draft WhatsApp reply','enquiryWhatsApp:'+id);
    if (v.email) extra+='<a href="mailto:'+html(encodeURIComponent(v.email))+'">Reply by email</a>';
    if (!row.conversion && permitted(actor,section,'edit')) {
      if (permitted(actor,'leads','add')) extra+=button('Move to Leads','convertEnquiry:'+id+':lead');
      if (permitted(actor,'leads','add') && permitted(actor,'followups','add')) extra+=button('Create Call Lead','convertEnquiry:'+id+':call');
      if (permitted(actor,'clients','add')) extra+=button('Convert to Client','convertEnquiry:'+id+':client');
    }
  }
  if (section==='dealers') {
    if(available('marketSurvey')) {
      const surveyed=active('marketSurvey').filter(r=>r.values.dealer===id).sort((a,b)=>b.values.due.localeCompare(a.values.due));
      extra+='<h3>Dealer market surveys</h3>'+sections(surveyed,['Society / block','Date','Asking range'],r=>tr(actionLink(r.values.project+' · '+r.values.block,'details:marketSurvey:'+r.id),html(r.values.due),html(surveyPriceRange(r.values.priceMin,r.values.priceMax))));
      if(permitted(actor,'marketSurvey','add'))extra+=button('Add dealer survey','surveyForDealer:'+id);
    }
    if (available('inventory')) {
      const linked=active('inventory').filter(item=>item.values.dealer===id);
      extra+='<h3>Dealer inventory</h3>'+sections(linked,['Plot','Project / location','Size','Status','Price'],item=>tr(
        actionLink(item.values.name,'details:inventory:'+item.id),
        html([item.values.project,item.values.location].filter(Boolean).join(' · ')||'—'),
        html(item.values.size||'—'),tag(plotStatus(item)),html(item.values.price||'—')));
      if (permitted(actor,'inventory','add')) extra+=button('Add dealer plot','plotForDealer:'+id,true);
    }

    const rows=workspace.bookings.filter(booking=>booking.dealer===id);
    extra += '<h3>Bookings</h3>'+sections(rows,['Item','Price','Paid','Balance'],booking=>tr(
      actionLink(info('inventory',booking.item),'bookingDetail:'+booking.id),html(amount(booking.net)),
      html(amount(booking.paid)),html(amount(bookingBalance(booking)))));
    extra += '<h3>Commission ledger</h3>'+sections(workspace.commissions.filter(commission=>commission.payeeId===id),
      ['Earned','Paid','Status'],commission=>tr(html(amount(commission.amount)),html(amount(commission.paid)),tag(commission.status)));
    if (canExport(section)) extra += button('Statement PDF','statement:'+section+':'+id);
  }
  if (section==='inventory') {
    const hold=plotHold(row);
    const pending=saved.queue.some(cmd=>cmd.item===id && ['holdPlot','releasePlot'].includes(cmd.type));
    if (hold) extra+=list([['Plot hold expires',displayDate(hold.expiresAt)]]);
    if (pending) extra+='<p role="status">Waiting for server confirmation.</p>';
    else if (available('booking') && permitted(actor,'booking','add') && v.status==='Available') {
      if (!hold) extra+=button('Hold plot','holdPlot:'+id);
      else if (hold.actorId===actor.id || ['Owner','Admin'].includes(actor.role)) {
        extra+=button('Release hold','releasePlot:'+id+':'+hold.id);
      }
    }
    const gallery=active('documents').filter(item=>item.values.item===id&&item.values.attachment?.startsWith('data:image/'));
    if(gallery.length) extra+='<h3>Gallery</h3><div class="gallery-strip">'+gallery.map(item=>
      '<figure>'+smallImage(item.values.attachment,item.values.name)+'<figcaption>'+html(item.values.name)+'</figcaption></figure>').join('')+'</div>';
    extra+=button('Item QR','inventoryQr:'+id);
    if(permitted(actor,'documents','add')) extra+=button('Add gallery photo','galleryPhoto:'+id);
  }
  if (section==='inventory' && permitted(actor,'audit','view')) {
    const history=workspace.audit.filter(audit=>audit.section==='inventory'&&audit.after?.id===id&&
      (audit.before?.values.price!==audit.after.values.price||audit.before?.values.dealer!==audit.after.values.dealer));
    extra += '<h3>Price and assignment history</h3>'+sections(history,['Time','Price','Dealer'],
      audit=>tr(html(displayDate(audit.at)),html(audit.after.values.price || '—'),html(info('dealers',audit.after.values.dealer))));
  }
  if (section==='templates'&&canExport('templates')) extra+=button('Generate PDF','templatePdf:'+id);
  if (v.attachment) extra += button('Download attachment','attachment:'+id+':'+section);
  const linkedLead=section==='followups'&&available('leads')&&active('leads').find(item=>item.id===v.lead);
  const phone=linkedLead?.values?.phone||v.phone||v.customerPhone;
  const stage=section==='leads'&&permitted(actor,'leads','edit')?
    '<label>Pipeline stage <select id="stage-change" data-id="'+id+'">'+selectOptions(stages,v.stage||'New')+'</select></label>':'';
  if(section==='leads') {
    const weights={'New':0,'Contacted':15,'Follow-up':30,'Negotiation':50,'Won':75,'Lost':0};
    const score=Math.min(100,(weights[v.stage]??0)+(v.phone?10:0)+(v.budget?10:0)+(v.interest?5:0));
    extra+='<p class="muted">Lead score: '+score+' / 100</p>';
  }
  const convert=section==='leads'&&v.stage==='Won'&&permitted(actor,'clients','add')?button('Convert to client','convert:'+id):'';
  const schedule=section==='leads'&&available('followups')&&permitted(actor,'followups','add')?
    button('Schedule follow-up / visit','followupFor:'+id):'';
  const edit=permitted(actor,section,'edit')&&!(section==='marketSurvey'&&actor.role==='Sales Agent'&&row.createdBy!==actor.id)?button('Edit','edit:'+section+':'+id,true):'';
  const remove=permitted(actor,section,'delete')?button('Move to recycle bin','delete:'+section+':'+id):'';
  if (section==='followups') {
    const timing=followupTiming(row);
    showDialog(v.name,'<div class="followup-card" data-timing="'+timing+'"><div class="followup-meta">'+
      '<span class="followup-badge">'+timing+'</span><time>'+html(v.due||'No date set')+'</time></div>'+
      list([['Lead',linkedLead?.values?.name||'—'],['Assigned to',v.assigned],['Notes',v.notes]])+'</div>'+
      '<div class="dialog-actions">'+contactActions(phone)+
      (edit&&v.status!=='Done'?button('Mark done','followupDone:'+id):'')+
      (edit?button('Edit / Reschedule','edit:followups:'+id,true):'')+remove+'</div>');
    return;
  }
  showDialog(v.name,(v.cover?'<div class="detail-cover">'+smallImage(v.cover,v.name)+'</div>':'')+
    list(Object.entries(modules[section].fields).filter(([key])=>!['cover','attachment','stage'].includes(key))
      .map(([key,label])=>[label,recordFieldLabel(key,v[key])]))+stage+extra+
    '<div class="dialog-actions">'+contactActions(phone)+schedule+convert+
    (section==='staff'&&['Owner','Admin'].includes(actor.role)&&v.email?button('Set up staff login','staffLogin:'+id):'')+
    (section==='staff'&&available('payroll')?button('Advances & payments','staffPayments:'+id):'')+remove+edit+'</div>');
}

function clientLabel(id) {
  const client=active('clients').find(row=>row.id===id)?.values;
  return client ? [client.name,client.phone].filter(Boolean).join(' · ') : info('clients',id);
}

function clientChoices() {
  return active('clients').map(row=>[row.id,clientLabel(row.id)]);
}

function bookingForm(clientId='',sourceLeadId='') {
  const visits=active('salesVisits').filter(visit=>visit.values.status==='Completed' &&
    (!sourceLeadId || visit.values.client===clientId) && !workspace.bookings.some(row=>!row.cancelledAt && row.salesVisitId===visit.id));
  formPanel('New booking','Select an available item and set up payment terms.',
    (sourceLeadId ? '<div><strong>Client</strong><p>'+html(clientLabel(clientId))+'</p></div>' : select('client','Client',clientChoices(),clientId,'Choose client'))+
    (!sourceLeadId && permitted(actor,'clients','add')?'<div>'+button('Add client','bookingClient')+'</div>':'')+
    select('item','Available item',active('inventory').filter(item=>plotAvailable(item) || plotHold(item)?.actorId===actor.id).map(row=>[row.id,row.values.name]),'','Choose item')+
    (visits.length ? select('salesVisit','Completed sales visit',visits.map(visit=>[
      visit.id,visit.values.due+' · '+clientLabel(visit.values.client)+' · '+info('inventory',visit.values.item)
    ]),'','No linked visit') : '')+
    input('price','Agreed price','','text','required inputmode="decimal"')+input('discount','Discount','0','text','inputmode="decimal"')+
    input('token','Token received','0','text','inputmode="decimal"')+select('cash','Token account',options.cash)+
    select('dealer','Dealer',choices('dealers'),'','Use item assignment')+
    input('date','Booking date',today(),'date','required')+input('count','Number of installments','12','number','required min="1" max="600"')+
    select('frequency','Frequency',options.frequency,'monthly')+input('firstDue','First due date',today(),'date','required'),async data=>{
      await command({...data,...(sourceLeadId ? {client:clientId,sourceLeadId} : {}),type:'book',
        price:cents(data.price),discount:cents(data.discount),token:cents(data.token),count:Number(data.count)});
    });
  one('[name=salesVisit]',modal)?.addEventListener('change',event=>{
    const visit=visits.find(row=>row.id===event.target.value);
    if (!visit) return;
    const clientSelect=one('[name=client]',modal);
    if (clientSelect) clientSelect.value=visit.values.client;
    const item=one('[name=item]',modal);
    item.value=visit.values.item;
    item.dispatchEvent(new Event('change'));
  });
  one('[name=item]',modal)?.addEventListener('change',event=>{
    const found=active('inventory').find(row=>row.id===event.target.value);
    const field=one('[name=price]',modal);
    if (found?.values.price) field.value=found.values.price;
  });
}

function receiptForm(selected='') {
  const rows=workspace.bookings.filter(row=>!row.cancelledAt&&bookingBalance(row)>0);
  formPanel('Record installment receipt',rows.length?'The receipt updates the booking balance and posts to the selected account.':
    'No active bookings have a balance due. Add a booking before recording an installment.',
    select('booking','Booking',rows.map(row=>[row.id,clientLabel(row.client)+' · '+info('inventory',row.item)+
      ' · '+amount(bookingBalance(row))]),selected,'Choose booking')+input('amount','Amount','','text','required inputmode="decimal"')+
    select('cash','Deposit account',options.cash)+input('date','Receipt date',today(),'date','required')+
    input('memo','Reference'),async data=>{
      await command({...data,type:'receipt',amount:cents(data.amount)});
      toast('Receipt saved');
    });
  const form=one('form',modal);
  if (form?.elements.booking) {
    form.elements.booking.required=true;
    if (!rows.length) one('[type=submit]',form).disabled=true;
  }
}

function visitRequestsTable(manage=false) {
  return sections((workspace.visitRequests ?? []).slice().reverse(),
    ['Plot','Requested date','Note','Status',''],row=>tr(
      html(info('inventory',row.item)),html(row.day),html(row.note || '—'),tag(row.status),
      manage && row.status==='Pending' ? actionLink('Confirm','visitDecision:'+row.id+':Confirmed')+
        ' '+actionLink('Decline','visitDecision:'+row.id+':Declined') :
        manage && row.status==='Confirmed' ? (
          row.whatsAppReminder?.key === String(row.decidedAt || 0)+':'+row.day
            ? tag(row.whatsAppReminder.status==='Accepted'?'Accepted by WhatsApp':'Check WhatsApp Manager')
            : actionLink('WhatsApp reminder','visitWhatsApp:'+row.id)) :
        !manage && ['Pending','Confirmed'].includes(row.status) ? actionLink('Reschedule','rescheduleVisit:'+row.id) : ''));
}

function buyerPortal() {
  return heading('Buyer Portal','View bookings, installments, receipts and shared documents.')+
    '<section class="panel"><h2>My bookings</h2>'+
    sections(workspace.bookings,['Plot','Booking date','Paid','Balance',''],row=>tr(
      actionLink(info('inventory',row.item),'bookingDetail:'+row.id),html(row.date),
      html(amount(row.paid)),html(amount(bookingBalance(row))),
      !row.cancelledAt?actionLink('Request site visit','requestVisit:'+row.id):tag('Cancelled')))+'</section>'+
    '<section class="panel"><h2>Receipts</h2>'+sections(workspace.payments,['Date','Amount',''],row=>tr(
      html(row.date),html(amount(row.amount)),actionLink('Receipt PDF','receiptPdf:'+row.id)))+'</section>'+
    '<section class="panel"><h2>Shared documents</h2>'+sections(active('documents'),['Name',''],row=>tr(
      html(row.values.name),actionLink('Download','attachment:'+row.id)))+'</section>'+
    '<section class="panel"><h2>My visit requests</h2>'+visitRequestsTable()+'</section>';
}

function bookingDetails(id) {
  const row=workspace.bookings.find(booking=>booking.id===id);
  if (!row) throw new Error('Booking unavailable');
  showDialog('Booking details',list([['Client',clientLabel(row.client)],['Item',info('inventory',row.item)],
    ['Sale price',amount(row.net)],['Paid',amount(row.paid)],['Balance',amount(bookingBalance(row))],
    ['Status',row.cancelledAt?'Cancelled':bookingBalance(row)===0?'Sold':'Booked']])+
    (row.salesVisitId && available('salesVisits') && active('salesVisits').some(visit=>visit.id===row.salesVisitId)
      ? '<p>'+actionLink('View sales visit','details:salesVisits:'+row.salesVisitId)+'</p>' : '')+
    dealChecklistPanel(row)+'<h3>Installment schedule</h3>'+sections(scheduleBalances(row),['#','Due date','Amount','Paid','Balance'],
      due=>tr(String(due.index),html(due.due),html(amount(due.amount+due.fee)),html(amount(due.paid)),html(amount(due.balance))))+
    '<div class="dialog-actions">'+(canExport('booking')?button('Schedule PDF','bookingPdf:'+id)+
      button('Agreement PDF','agreementPdf:'+id)+button('Quotation PDF','quotationPdf:'+id)+
      button('Invoice PDF','invoicePdf:'+id):'')+
    (!row.cancelledAt&&permitted(actor,'booking','approve')?button('Transfer booking','transferBooking:'+id)+
      button('Cancel booking','cancelBooking:'+id)+(workspace.settings.lateFee?.amount?
        button('Post overdue fees','lateFee:'+id):''):'')+
    (!row.cancelledAt&&bookingBalance(row)>0&&permitted(actor,'payments','add')?button('Record receipt','receiptFor:'+id,true):'')+'</div>');
}

function voucherForm() {
  const a=workspace.accounts.map(row=>[row.id,row.name]);
  const slots=Array.from({length:6},(_,i)=>'<div class="voucher-line">'+select('account'+i,'Account '+(i+1),a,'','Choose account')+
    input('debit'+i,'Debit','','text','inputmode="decimal"')+input('credit'+i,'Credit','','text','inputmode="decimal"')+'</div>').join('');
  formPanel('Post a voucher','Enter up to six lines. Debits and credits must balance.',
    select('kind','Voucher type',['Receipt','Payment','Journal','Contra'],'Journal')+input('date','Posting date',today(),'date','required')+
    input('memo','Reference or memo')+slots,async data=>{
      const lines=[];
      for (let i=0;i<6;i++) {
        if (data['account'+i] || data['debit'+i] || data['credit'+i]) lines.push({
          accountId:data['account'+i],debit:cents(data['debit'+i]),credit:cents(data['credit'+i])});
      }
      await command({type:'voucher',kind:data.kind,date:data.date,memo:data.memo,lines});
      toast('Voucher posted');
    },{label:'Post voucher'});
}

function voucherDetails(id) {
  const voucher=workspace.vouchers.find(row=>row.id===id);
  if (!voucher) throw new Error('Voucher unavailable');
  const p=voucher.payload;
  const reversed=workspace.vouchers.some(row=>row.payload.reversalOf===id);
  showDialog(p.type+' voucher',list([['Date',p.date],['Reference',p.memo],['Voucher ID',voucher.id]])+
    sections(p.lines,['Account','Debit','Credit'],line=>tr(html(workspace.accounts.find(a=>a.id===line.accountId)?.name),
      html(amount(line.debit)),html(amount(line.credit))))+
    '<div class="dialog-actions">'+(canExport('vouchers')?button('Voucher PDF','voucherPdf:'+id):'')+
    (!p.reversalOf&&!reversed&&workspace.manualVoucherIds?.includes(id)&&permitted(actor,'vouchers','approve')?button('Reverse voucher','reverse:'+id):'')+'</div>');
}

function ledgerDetail(id) {
  const account=workspace.accounts.find(row=>row.id===id);
  if (!account) throw new Error('Account unavailable');
  const rows=workspace.vouchers.flatMap(voucher=>voucher.payload.lines.filter(line=>line.accountId===id)
    .map(line=>({...line,date:voucher.payload.date,memo:voucher.payload.memo,id:voucher.id})));
  showDialog(account.name,sections(rows,['Date','Voucher','Debit','Credit'],row=>tr(html(row.date),
    actionLink(row.memo||'Open','voucherDetail:'+row.id),html(amount(row.debit)),html(amount(row.credit)))));
}

function designPage() {
  const theme=currentTheme();
  return heading('Design Center','Preview settings on this device and sync your preferred layout.',tag('UI '+interfaceVersion))+
    '<section class="panel"><form id="design-form" class="form-grid">'+
    select('preset','Theme',Object.keys(themes),Object.hasOwn(themes,theme.preset)?theme.preset:defaultPreset)+
    select('nav','Navigation',['Default','Bottom Tab Bar','Floating Dock','Left Sidebar','Icon Rail','Top Tabs',
      'Hamburger Drawer','Command Palette'],theme.nav ?? 'Default')+
    select('density','Density',['Compact','Comfortable','Spacious'],theme.density ?? 'Comfortable')+
    select('radius','Corners',['Sharp','Rounded','Pill'],theme.radius ?? 'Rounded')+
    select('animation','Page animation',['Fade','Slide','Scale'],theme.animation ?? 'Slide')+
    select('motion','Animation',['On','Reduced','Off'],theme.motion ?? 'On')+
    select('font','Font',['System','Humanist','Serif','Urdu Nastaliq'],theme.font ?? 'System')+
    input('size','Font size',theme.size ?? 15,'number','min="13" max="20"')+
    input('lockMinutes','Lock after idle minutes',theme.lockMinutes??15,'number','min="1" max="120"')+
    select('direction','Reading direction',['LTR','RTL'],theme.direction ?? 'LTR')+
    input('primary','Custom primary (optional)',theme.primary ?? '','text','placeholder="#5147c9" pattern="#[0-9a-fA-F]{6}"')+
    input('accent','Custom accent (optional)',theme.accent ?? '','text','placeholder="#5147c9" pattern="#[0-9a-fA-F]{6}"')+
    input('background','Custom background (optional)',theme.background ?? '','text','placeholder="#f5f6fa" pattern="#[0-9a-fA-F]{6}"')+
    '<div class="head-actions wide"><button class="primary">Save preferences</button>'+button('Reset','resetTheme')+
    button('Export JSON','exportTheme')+'<label class="secondary import-theme">Import JSON<input type="file" id="theme-import" accept="application/json"></label></div>'+
    '</form></section>';
}

function companyPage() {
  const rule=workspace.settings.commissionRule;
  const dealer=rule?.dealer;
  const mode=dealer && !['percentage','fixed'].includes(dealer.type)?'existing':dealer?.type??'percentage';
  const trigger=rule?.trigger?.type??'booking';
  return heading('Company settings','Set your business currency, approval threshold and default commission rules.')+
    '<section class="panel"><form id="company-form" class="form-grid">'+input('name','Company name',workspace.name,'text','required')+
    (workspace.settings.logo?'<div class="logo-settings">'+smallImage(workspace.settings.logo,'Current company logo')+'</div>':'')+
    input('logo','Company logo','','file','accept="image/jpeg,image/png,image/webp"')+
    select('logoVisible','Show company logo',[['yes','Show'],['no','Hide']],workspace.settings.logoVisible===false?'no':'yes')+
    (workspace.settings.logo?select('removeLogo','Saved logo',[['no','Keep'],['yes','Remove']],'no'):'')+
    input('currency','Currency code',workspace.currency,'text','required pattern="[A-Z]{3}"')+
    input('discountThreshold','Discount approval threshold (%)',workspace.settings.discountThreshold??10,'number','min="0" max="100" required')+
    input('lateFee','Flat late fee per installment',String((workspace.settings.lateFee?.amount??0)/100),'text','inputmode="decimal"')+
    input('lateDays','Days overdue for late fee',workspace.settings.lateFee?.days??1,'number','min="1" max="365"')+
    '<fieldset class="wide commission-controls" id="commission-controls"><legend>Automatic dealer commission</legend>'+
    '<p class="muted">Assign a dealer to the booking or property. A dealer’s own rate takes priority over this default.</p>'+
    '<div class="commission-fields">'+
    select('commissionMode','Default commission',[['percentage','Percentage of sale'],['fixed','Fixed amount'],
      ...(mode==='existing'?[['existing','Keep existing tiered rule']]:[])],mode)+
    input('commissionRate','Commission rate (%)',dealer?.type==='percentage'?dealer.rate/100:2,'number','min="0" max="100" step="0.01"')+
    input('commissionAmount','Fixed commission',dealer?.type==='fixed'?dealer.amount/100:0,'number','min="0" step="0.01"')+
    select('commissionTrigger','Eligible for approval',[['booking','On booking'],['full','On full payment'],['threshold','After payment percentage']],trigger)+
    input('commissionThreshold','Payment received (%)',rule?.trigger?.rate!=null?rule.trigger.rate/100:50,'number','min="0.01" max="99.99" step="0.01"')+
    '</div></fieldset>'+
    '<div class="wide"><button class="primary">Save company settings</button></div></form></section>';
}

function healthPage() {
  const rejected=saved.failures;
  const imports=(saved.spreadsheetImports ?? []).slice().reverse();
  return heading('Health & backup','Review the local queue, cloud connection and backup controls.',button('Sync now','sync',true))+
    '<div class="dashboard-grid"><section class="panel" data-sync-diagnostics><h2>Device and sync</h2>'+list([
      ['Queued',String(saved.queue.length)],['Rejected',String(rejected.length)],['Cloud revision',String(saved.base.revision)],
      ['Last sync result',onlineError||'Ready'],['Offline access until',displayDate(saved.leaseUntil)],
      ['Version','1.0'],['Local storage','Encrypted IndexedDB']])+
    '<div class="head-actions">'+button('Check device storage','storage')+button('Devices','devices')+button('Recover pending changes','recoverPending')+
    (installPrompt?button('Install app','install'):'')+'<button type="button" class="secondary" data-go="reconnect" data-sync-reconnect hidden>Reconnect account</button></div></section>'+
    '<section class="panel"><h2>Drive backups</h2><p class="muted">Backups stay in the private workspace folder.</p><div class="head-actions">'+
    (actor.role==='Owner'?button('Create backup','backup')+button('Browse backups','backups'):'')+
    button('Sign out on this device','logout')+'</div></section></div>'+
    (imports.length?'<section class="panel"><h2>Spreadsheet imports</h2>'+imports.map(report=>
      '<details><summary>'+html(title(report.section)+' · '+displayDate(report.at)+' · '+spreadsheetImportStatus(report))+'</summary>'+
        (report.rejections.length?sections(report.rejections,['Spreadsheet row','Reason'],item=>tr(html(item.row),html(item.reason))):
          '<p class="muted">No rejected rows recorded.</p>')+'</details>').join('')+'</section>':'')+
    '<section class="panel"><h2>Rejected changes</h2>'+sections(rejected.slice().reverse(),['Time','Action','Reason'],row=>tr(
      html(displayDate(row.at)),html(row.command.spreadsheetRow ? 'Spreadsheet row '+row.command.spreadsheetRow : row.command.type),html(row.reason)))+'</section>'+
    '<section class="panel"><h2>Conflict log</h2>'+sections(workspace.conflicts.slice().reverse().slice(0,100),['Record','Applied fields','Skipped fields'],
      row=>tr(html(row.recordId),html(row.applied.join(', ')),html(row.skipped.join(', '))))+'</section>'+
    (permitted(actor,'inventory','delete')?'<section class="panel"><h2>Recycle bin</h2>'+
      sections(Object.entries(workspace.collections).flatMap(([section,rows])=>rows.filter(row=>row.deletedAt&&
        Date.now()-row.deletedAt<=30*86400000).map(row=>({...row,section}))),['Record','Section','Deleted',''],
        row=>tr(html(row.values.name),html(title(row.section)),html(displayDate(row.deletedAt)),actionLink('Restore','restore:'+row.section+':'+row.id)))+'</section>':'');
}

function alertsPage() {
  const prefs=workspace.settings.alerts ?? {};
  return heading('Gmail alerts','Configure scheduled installment and follow-up email.',button('Send test email','testEmail'))+
    '<section class="panel"><form id="alert-form" class="form-grid">'+select('enabled','Due and follow-up alerts',[['yes','Enabled'],['no','Disabled']],prefs.enabled===false?'no':'yes')+
    select('newLead','New lead email to Owner',[['no','Off'],['yes','On']],prefs.newLead?'yes':'no')+
    select('plotMatches','New plot match email',[['no','Off'],['yes','On']],prefs.plotMatches?'yes':'no')+
    select('newFollowup','New follow-up email to Owner',[['no','Off'],['yes','On']],prefs.newFollowup?'yes':'no')+
    select('ownerFollowupDue','Due today email to Owner',[['no','Off'],['yes','On']],prefs.ownerFollowupDue?'yes':'no')+
    textarea('body','Installment email template',prefs.body||'Hello {client_name}, your installment of {amount} is due on {due_date}.')+
    '<div class="wide"><button class="primary">Save alert settings</button></div></form></section>'+
    ((actor.role==='Owner'||canOpenStaffChat())?'<section class="panel"><h2>Phone notifications</h2>'+button('Manage phone notifications','phoneNotifications')+'</section>':'')+
    '<section class="panel"><h2>Delivery log</h2>'+sections((workspace.mail ?? []).slice().reverse().slice(0,100),
      ['To','Subject','Status','Attempts'],row=>tr(html(row.to),html(row.subject),tag(row.status),html(row.attempts)))+'</section>';
}

function billingPage() {
  const data=workspace.subscription;
  return heading('Subscription','Review your plan or submit a manual payment for activation.')+
    '<section class="panel">'+list([['Plan',data.plan],['Expires',data.expires?displayDate(data.expires):'No expiry'],
      ['Pending plan',data.request?.plan]])+(actor.role==='Owner'?button('Submit payment','billingPayment',true):'')+'</section>';
}

function platformPage() {
  return heading('Platform administration','Review tenant usage and activate manual subscriptions.',button('Refresh','loadPlatform')+button('Create private office','createOffice',true))+
    '<section class="panel">'+sections(superRows??[],['Company','Users','Records','Plan','Expiry','Pending',''],
      row=>tr(html(row.name),html(row.users),html(row.records),html(row.subscription.plan),
      html(displayDate(row.subscription.expires)),html(row.subscription.request?.plan||'—'),
      actionLink('Manage','platformTenant:'+row.id)))+'</section>';
}

let surveyFilters={project:'',category:'',size:'',terms:'',from:'',to:''};
let surveyDetailLimit=50;
const surveyMoney=n=>n===null||n===undefined||n===''?'—':amount(Math.round(Number(n)*100));
const surveyPriceRange=(min,max)=>min!==null&&min!==undefined&&min!==''&&max!==null&&max!==undefined&&max!==''?
  (Number(min)<=Number(max)?surveyMoney(min)+' – '+surveyMoney(max):'From '+surveyMoney(min)+' / up to '+surveyMoney(max)+' (separate quotes)'):min!==null&&min!==undefined&&min!==''?'From '+surveyMoney(min):max!==null&&max!==undefined&&max!==''?'Up to '+surveyMoney(max):'—';
const surveyRows=()=>surveyFilter(active('marketSurvey'),{...surveyFilters,query:route==='marketSurvey'?filter:''});
function surveyFieldGroup(label,content){
  return '<fieldset class="lead-section survey-fieldset wide"><legend>'+html(label)+'</legend><div class="lead-fields">'+content+'</div></fieldset>';
}
function marketSurveyForm(row,prefill={}) {
  if(!permitted(actor,'marketSurvey',row?'edit':'add')||(row&&actor.role==='Sales Agent'&&row.createdBy!==actor.id)) throw new Error('Survey permission denied');
  const values={due:today(),category:'Residential plot',size:'5 marla',terms:'Cash sale',surveySource:'Dealer interview',dealCheck:'Not recorded',demand:'Unknown',possession:'Unknown',legal:'Unknown',...(row?.values??prefill)};
  const get=key=>values[key]??'';
  const field=(key,attrs='',type='text')=>input(key,surveyFields[key],get(key),type,attrs);
  const dropdown=(key,options)=>select(key,surveyFields[key],options,get(key));
  const societies=[...new Set([...surveySocieties,...active('marketSurvey').map(r=>r.values.project),...active('inventory').map(r=>r.values.project)].filter(Boolean))];
  const sizes=[...new Set([...surveySizes,...active('marketSurvey').map(r=>r.values.size),...active('inventory').map(r=>r.values.size)].filter(Boolean))];
  const datalist=(key,items)=>field(key,'required list="survey-'+key+'-choices" maxlength="120"')+
    '<datalist id="survey-'+key+'-choices">'+items.map(item=>'<option value="'+html(item)+'"></option>').join('')+'</datalist>';
  const dealerOptions=available('dealers')?choices('dealers'):[];
  if(get('dealer')&&!dealerOptions.some(([id])=>id===get('dealer'))) dealerOptions.push([get('dealer'),'Previously linked dealer']);
  return formPanel(row?'Edit market survey':'New market survey',
    'Record one source, block, property type and price basis per survey. Leave unknown prices and scores blank.',
    surveyFieldGroup('Location & date',datalist('project',societies)+field('block','required maxlength="120"')+dropdown('category',surveyCategories)+
      datalist('size',sizes)+dropdown('terms',surveyTerms)+field('due','required max="'+today()+'"','date'))+
    surveyFieldGroup('Source & market activity',dropdown('surveySource',surveySources)+
      (dealerOptions.length?select('dealer',surveyFields.dealer,dealerOptions,get('dealer'),'No linked dealer'):'')+
      field('sourceName','maxlength="160"')+field('phone','maxlength="40"','tel')+
      field('reportedDeals','min="0" step="1"','number')+field('rate','min="0" max="100" step="0.01"','number')+
      dropdown('demand',surveyDemand))+
    surveyFieldGroup('Market rates (PKR)',field('priceMin','min="0.01" step="0.01"','number')+field('priceMax','min="0.01" step="0.01"','number')+
      '<p class="muted wide">For installments use total payable price, not the monthly installment. For rent enter one month’s rent.</p>'+
      dropdown('dealCheck',surveyDealChecks)+field('dealPrice','min="0.01" step="0.01"','number')+field('dealDate','max="'+today()+'"','date')+
      textarea('dealEvidence',surveyFields.dealEvidence,get('dealEvidence')))+
    surveyFieldGroup('Possession & legal checks',dropdown('possession',surveyPossession)+dropdown('legal',surveyLegal)+textarea('legalEvidence',surveyFields.legalEvidence,get('legalEvidence')))+
    surveyFieldGroup('Society score (optional)', '<p class="muted wide">Fill all seven for a score out of 100. Use 0 only if you have assessed it. Scores are staff estimates, not official ratings.</p>'+
      Object.entries(surveyWeights).map(([key,max])=>field(key,'min="0" max="'+max+'" step="1"','number')).join(''))+
    surveyFieldGroup('Notes',textarea('notes',surveyFields.notes,get('notes'))),
    async data=>{
      data={...data,project:data.project.trim(),block:data.block.trim(),size:data.size.trim(),sourceName:data.sourceName.trim()};
      data.name=[data.project,data.block,data.size,data.due].join(' · ').slice(0,160);
      const patch=Object.fromEntries(Object.entries(data).filter(([key,val])=>!row||val!==row.values[key]));
      const recordId=row?.id??crypto.randomUUID();
      await command({type:'upsert',section:'marketSurvey',recordId,baseVersion:row?.version??0,patch});
      toast('Survey saved locally. Check sync for server confirmation.');
      return recordId;
    },{label:'Save survey',className:'survey-form',afterSave:id=>recordDetail('marketSurvey',id)});
}
function marketSurveyPage(){
  const all=active('marketSurvey');
  const rows=surveyRows();const groups=surveyComparison(rows);const rank=surveyRank(rows);
  const unique=key=>[...new Set(all.map(r=>r.values[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const demandGroups=new Map();
  for(const {values:v} of rows){const key=JSON.stringify([v.category,v.size,v.terms]);if(!demandGroups.has(key))demandGroups.set(key,{category:v.category,size:v.size,terms:v.terms,High:0,Moderate:0,Low:0,Unknown:0});demandGroups.get(key)[v.demand]++;}
  const demandRows=[...demandGroups.values()].sort((a,b)=>b.High-a.High||a.size.localeCompare(b.size));

  const valid=!surveyFilters.from||!surveyFilters.to||surveyFilters.from<=surveyFilters.to;
  const metrics=[['Survey records',rows.length],['Societies covered',rank.length],['Comparable segments',groups.length],
    ['Evidence-checked deal records',rows.filter(row=>row.values.dealCheck==='Evidence checked').length]];
  const metric=([label,value])=>'<div class="panel survey-metric"><span class="muted">'+html(label)+'</span><strong>'+html(value)+'</strong></div>';
  const trend=r=>r.trend===null?'—':(r.trend>0?'+':'')+r.trend.toFixed(1)+'%';
  const dealLabel=r=>r.checked?surveyMoney(r.checked.values.dealPrice)+' · '+r.checked.values.dealDate:'—';
  const sourceLabel=v=>v.sourceName||(available('dealers')?info('dealers',v.dealer):'Linked dealer');
  return heading('Market Survey','Track ground-market rates and compare societies using dated observations.',
    exportsBar('marketSurvey')+(permitted(actor,'marketSurvey','add')?button('+ New survey','new:marketSurvey',true):''))+
    '<section class="panel survey-filters"><div class="panel-head"><h2>Filter survey records</h2>'+button('Clear filters','surveyReset')+'</div><div class="form-grid">'+
    select('surveyProject','Society',unique('project'),surveyFilters.project,'All societies')+
    select('surveyCategory','Property type',surveyCategories,surveyFilters.category,'All types')+
    select('surveySize','Size',unique('size'),surveyFilters.size,'All sizes')+
    select('surveyTerms','Transaction type',surveyTerms,surveyFilters.terms,'All transactions')+
    input('surveyFrom','From',surveyFilters.from,'date')+input('surveyTo','Through',surveyFilters.to,'date')+
    '<label class="wide">Search block, source or notes<input id="list-filter" type="search" value="'+html(filter)+'" placeholder="Search surveys…"></label></div></section>'+
    (!valid?'<p class="notice" role="alert">Choose an end date on or after the start date.</p>':
    '<div class="survey-metrics">'+metrics.map(metric).join('')+'</div>'+
    '<section class="panel"><div class="panel-head"><div><h2>Society comparison</h2><p>Average of complete staff scores on each society’s latest survey date in these filters. Unscored societies are not ranked.</p></div></div>'+
    (rank.length?'<div class="survey-ranking">'+rank.map(r=>'<div class="survey-rank-row"><div><strong>'+html(r.project)+'</strong><span class="muted">'+html(r.latest)+' · '+html(r.count)+'/'+html(r.observations)+' scored</span></div><div class="survey-score">'+
      (r.score!==null?'<progress max="100" value="'+r.score+'"></progress><strong>'+r.score.toFixed(1)+'/100</strong>':'<span class="muted">Not scored</span>')+'</div></div>').join('')+'</div>':
      '<p class="muted">Add a survey with seven scores to compare societies.</p>')+'</section>'+
    '<section class="panel"><h2>Demand by property size</h2><p>Counts of individual survey responses, not unique market transactions.</p>'+
    sections(demandRows,['Type / size / basis','High','Moderate','Low','Unknown'],r=>tr(html([r.category,r.size,r.terms].join(' · ')),html(r.High),html(r.Moderate),html(r.Low),html(r.Unknown)))+'</section>'+
    '<section class="panel"><h2>Block-wise rates & history</h2><p>Asking range uses the latest survey date for the same society, block, type, size and transaction. Change compares the mean of complete asking-range midpoints on the two latest observed dates. Evidence-checked deal prices are separate.</p>'+
    sections(groups,['Society / block','Type / size / basis','Latest asking range','Observation date / count','Asking change','Latest checked deal',''],r=>tr(
      html(r.values.project+' · '+r.values.block),html([r.values.category,r.values.size,r.values.terms].join(' · ')),
      html(surveyPriceRange(r.min,r.max)),html(r.latest+' · '+r.count+' record(s)'),html(trend(r)+(r.previous?' vs '+r.previous:'')),html(dealLabel(r)),
      actionLink('History','surveyHistory:'+encodeURIComponent(JSON.stringify([r.values.project,r.values.block,r.values.category,r.values.size,r.values.terms])))))+'</section>'+
    '<section class="panel"><h2>Survey log</h2><p>Reported deal counts and prices are source reports, not audited market totals or company bookings.</p>'+
    sections(rows.slice(0,surveyDetailLimit),['Society / block','Date','Type / size','Asking range','Last deal','Source','Score',''],r=>tr(
      actionLink(r.values.project+' · '+r.values.block,'details:marketSurvey:'+r.id),html(r.values.due),html([r.values.category,r.values.size,r.values.terms].join(' · ')),
      html(surveyPriceRange(r.values.priceMin,r.values.priceMax)),html(r.values.dealCheck==='Not recorded'?'—':surveyMoney(r.values.dealPrice)+' · '+r.values.dealCheck),
      html(sourceLabel(r.values)),html(surveyScore(r.values)===null?'—':surveyScore(r.values)+'/100'),actionLink('Open','details:marketSurvey:'+r.id)))+
    (rows.length>surveyDetailLimit?button('Show more','surveyMore'):'')+'</section>');
}
function showSurveyHistory(key) {
  if(!available('marketSurvey')) throw new Error('Survey permission denied');
  const normalized=JSON.parse(decodeURIComponent(key)).map(surveyNormalize);
  if(normalized.length!==5) throw new Error('Invalid survey history');
  const rows=surveyFilter(active('marketSurvey')).filter(({values:v})=>[v.project,v.block,v.category,v.size,v.terms].map(surveyNormalize).every((value,i)=>value===normalized[i]));
  const dateGroups=new Map();
  for(const {values:v} of rows){if(v.priceMin&&v.priceMax){if(!dateGroups.has(v.due))dateGroups.set(v.due,[]);dateGroups.get(v.due).push((Number(v.priceMin)+Number(v.priceMax))/2);}}
  const points=[...dateGroups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([day,prices])=>({day,value:prices.reduce((a,b)=>a+b,0)/prices.length}));
  const peak=points.reduce((max,p)=>Math.max(max,p.value),0);
  const graph=points.length?'<div class="panel"><h3>Asking range midpoint history</h3><p class="muted">Mean midpoint of complete ranges for each date · PKR · zero-based scale</p>'+points.map(p=>'<div class="survey-rank-row"><div><strong>'+html(p.day)+'</strong></div><div class="survey-score"><progress max="'+peak+'" value="'+p.value+'"></progress><strong>'+html(surveyMoney(p.value))+'</strong></div></div>').join('')+'</div>':'<p class="muted">No complete asking price ranges yet.</p>';
  return showDialog('Rate history',graph+sections(rows,['Date','Asking range','Last deal','Source',''],r=>tr(html(r.values.due),html(surveyPriceRange(r.values.priceMin,r.values.priceMax)),
    html(r.values.dealCheck==='Not recorded'?'—':surveyMoney(r.values.dealPrice)+' · '+r.values.dealCheck),html(r.values.sourceName||'Linked dealer'),
    actionLink('Open survey','details:marketSurvey:'+r.id))));
}

function page() {
  if (route==='marketSurvey') return marketSurveyPage();
  if (route==='officePayments') return officeForecastPage();
  if (modules[route]?.fields) return collection(route);
  switch (route) {
    case 'dashboard': return actor.role==='Client' ? buyerPortal() : dashboard();
    case 'visitRequests': return heading('Visit Requests','Review visit dates requested by buyers.',button('WhatsApp setup status','visitWhatsAppStatus'))+visitRequestsTable(true);
    case 'staffChat': return heading('Staff Chat','Your office Owner or Admin can review office conversations.',
      ['Owner','Admin'].includes(actor.role)?button('Staff Work Report','staffWorkReport')+button('Office overview','officeOverview'):'')+'<section id="staff-chat-page"></section>';
    case 'booking': return bookingsPage();
    case 'payments': return paymentsPage();
    case 'commissions': return commissionsPage();
    case 'finance': return financePage();
    case 'dailyClose': return dailyClosePage();
    case 'plotMatchAlerts': return heading('Plot Match Alerts','Match emails queued for your account.')+
      sections(workspace.plotMatchAlerts ?? [],['Lead','Plot','Email status','Queued'],row=>tr(
        actionLink(info('leads',row.leadId),'details:leads:'+row.leadId),
        actionLink(info('inventory',row.plotId),'details:inventory:'+row.plotId),
        tag(row.status),html(displayDate(row.at))));
    case 'campaignAnalytics': return campaignAnalyticsPage();
    case 'leadSources': return leadSourcesPage();
    case 'expenses': case 'purchases': case 'stock': case 'payroll': case 'reportViews': case 'approvals': return activityPage(route);
    case 'accounts': return accountsPage();
    case 'vouchers': return vouchersPage();
    case 'audit': return heading('Activity log','Company changes, approvals and financial postings.',exportsBar('audit'))+
      sections(workspace.audit.slice().reverse().slice(0,200),['Time','User','Action','Section'],row=>
        tr(html(displayDate(row.at)),html(row.actorId),html(row.action),html(row.section||'Finance')));
    case 'connections': return heading('Lead connections','Set up the sources you use for automatic lead intake.',button('Import leads','import:leads'))+
      '<div class="people-grid">'+['WhatsApp','Facebook','Instagram','Website','Google Business','Other'].map(source=>
        '<section class="person-card"><span class="person-avatar">'+html(source.slice(0,2))+
        '</span><h3>'+html(source)+'</h3>'+
        button('Set up '+source,'leadConnection:'+source,true)+'</section>').join('')+'</div>';
    case 'design': return designPage();
    case 'company': return companyPage();
    case 'health': return healthPage();
    case 'alerts': return alertsPage();
    case 'billing': return billingPage();
    case 'platform': return platformPage();
    case 'members': return heading('Users','Invite team members by email and assign workspace access.',button('Manage members','membersList',true));
    default: return dashboard();
  }
}

function exportRows(section) {
  if (section==='marketSurvey') {
    const fields=Object.entries(surveyFields);
    return [[...fields.map(([,label])=>label),'Assessment score / 100'],...surveyRows().map(row=>[...fields.map(([key])=>key==='dealer'?(row.values.dealer?(available('dealers')?info('dealers',row.values.dealer):'Linked dealer'):''):row.values[key]??''),surveyScore(row.values)??''])];
  }
  if (modules[section]?.fields) {
    const fields=Object.entries(modules[section].fields).filter(([key])=>!['cover','attachment'].includes(key));
    return [fields.map(([,name])=>name),...filteredRows(section).map(row=>fields.map(([key])=>row.values[key]??''))];
  }
  if (section==='finance') return [['Account','Debit','Credit'],...financeTotals().balance.map(row=>[
    workspace.accounts.find(a=>a.id===row.accountId)?.name,amount(row.debit),amount(row.credit)])];
  if (section==='booking') return [['Client','Property','Date','Total','Paid','Balance'],...workspace.bookings
    .filter(row=>!filter||[row.id,info('clients',row.client),info('inventory',row.item)].some(v=>v.toLowerCase().includes(filter.toLowerCase())))
    .map(row=>[info('clients',row.client),info('inventory',row.item),row.date,amount(row.net),amount(row.paid),amount(bookingBalance(row))])];
  if (section==='payments') return [['Date','Account','Amount','Booking'],...workspace.payments.map(row=>[row.date,row.account,amount(row.amount),row.booking])];
  if (section==='commissions') return [['Payee','Earned','Paid','Status'],...workspace.commissions.map(row=>[info('dealers',row.payeeId),amount(row.amount),amount(row.paid),row.status])];
  if (section==='vouchers') return [['Date','Type','Reference','Account','Debit','Credit'],...workspace.vouchers.flatMap(row=>
    row.payload.lines.map(line=>[row.payload.date,row.payload.type,row.payload.memo,line.accountId,amount(line.debit),amount(line.credit)]))];
  if (section==='accounts') return [['Account','Type'],...workspace.accounts.map(row=>[row.name,row.type])];
  if (section==='expenses') return [['Date','Expense','Category','Gross','Withheld','Account'],...(workspace.expenses??[])
    .map(row=>[row.date,row.name,row.category,amount(row.amount),amount(row.tax),row.account])];
  if (section==='purchases') return [['Date','Supplier','Item','Quantity','Total','Paid','Status'],...(workspace.purchases??[])
    .map(row=>[row.date,info('suppliers',row.supplier),info('inventory',row.item),row.quantity,amount(row.amount),amount(row.paid),row.status])];
  if (section==='stock') return [['Date','Item','Change','Balance','Memo'],...(workspace.stock??[])
    .map(row=>[row.date,info('inventory',row.item),row.quantity,row.balance,row.memo])];
  if (section==='payroll') return [['Date','Staff','Type','Amount','Account'],...payrollRows()
    .map(row=>[row.date,info('staff',row.employee),row.kind,amount(row.amount),row.cash])];
  if (section==='audit') return [['Time','User','Action','Section'],...workspace.audit.map(row=>[displayDate(row.at),row.actorId,row.action,row.section])];
  throw new Error('Export unavailable');
}

async function pdf(name,rows,options={}) {
  const {makePdf}=await import('./pdf.mjs');
  download(name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.pdf',
    await makePdf(name,workspace.name,rows,{logo:workspace.settings.logo,...options}));
}

async function exportList(section,format) {
  if (!canExport(section)) throw new Error('Export permission denied');
  const rows=exportRows(section);
  if (section==='marketSurvey' && format==='pdf') return pdf('Market Survey Summary',[
    ['Society / block','Date','Property / basis','Asking PKR','Last deal PKR / status','Score'],
    ...surveyRows().map(({values:v})=>[[v.project,v.block].join(' / '),v.due,[v.category,v.size,v.terms].join(' / '),surveyPriceRange(v.priceMin,v.priceMax),v.dealCheck==='Not recorded'?'—':surveyMoney(v.dealPrice)+' / '+v.dealCheck,surveyScore(v)===null?'—':surveyScore(v)+'/100'])
  ]);
  if (format==='pdf') return pdf(title(section),rows,section==='inventory'?{pictures:filteredRows(section).map(row=>row.values.cover)}:{});
  if (format==='xlsx') {
    const {writeWorkbook}=await import('./spreadsheets-vendor.mjs');
    return download(section+'.xlsx',await writeWorkbook(rows));
  }
  download(section+'.csv',new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
}

function safeAttachment(value) {
  if (!/^data:(application\/pdf|image\/(jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/.test(value??'')) throw new Error('Attachment is unavailable');
  const [prefix,data]=value.split(',');
  const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));
  const type=prefix.slice(5).split(';')[0];
  return {file:new Blob([bytes],{type}),ext:type.split('/')[1]};
}

async function detailExport(action,id) {
  if (action==='receiptPdf') {
    if (!canExport('payments')) throw new Error('Export permission denied');
    const row=workspace.payments.find(payment=>payment.id===id);
    if (!row) throw new Error('Receipt unavailable');
    const booking=workspace.bookings.find(item=>item.id===row.booking);
    pdf('Payment receipt',[['Receipt',id],['Date',row.date],['Client',info('clients',booking?.client)],
      ['Property',info('inventory',booking?.item)],['Received',amount(row.amount)],['Account',row.account]],{qr:'CRM:receipt:'+row.id});
  } else if (action==='voucherPdf') {
    if (!canExport('vouchers')) throw new Error('Export permission denied');
    const row=workspace.vouchers.find(voucher=>voucher.id===id);
    if (!row) throw new Error('Voucher unavailable');
    pdf(row.payload.type+' voucher',[['Voucher',id],['Date',row.payload.date],['Reference',row.payload.memo],
      ['Account','Debit','Credit'],...row.payload.lines.map(line=>[line.accountId,amount(line.debit),amount(line.credit)])]);
  } else {
    if (!canExport('booking')) throw new Error('Export permission denied');
    const row=workspace.bookings.find(booking=>booking.id===id);
    if (!row) throw new Error('Booking unavailable');
    const header=[['Booking',id],['Client',info('clients',row.client)],['Property',info('inventory',row.item)],
      ['Booking date',row.date],['Agreed sale price',amount(row.net)],['Total received',amount(row.paid)]];
    if (action==='agreementPdf') header.push(['Client signature: ____________________'],['Company signature: ____________________']);
    return pdf(({agreementPdf:'Booking agreement',quotationPdf:'Quotation',invoicePdf:'Invoice'})[action]??'Installment schedule',
      [...header,['Due date','Amount','Paid','Balance'],
      ...scheduleBalances(row).map(due=>[due.due,amount(due.amount+due.fee),amount(due.paid),amount(due.balance)])]);
  }
}

function searchDialog() {
  showDialog('Search workspace','<label class="inline-search">'+svg('search')+
    '<input id="global-query" placeholder="Search clients, inventory, surveys, dealers and receipts…"></label>'+
    '<div id="search-results" class="search-results"></div>');
  const query=one('#global-query');
  const update=()=>{
    const q=query.value.trim().toLowerCase();
    const matches=Object.values(groups).flatMap(([,pages])=>pages).filter(available).filter(id=>!q||title(id).toLowerCase().includes(q))
      .map(id=>[title(id),id]);
    if (q) for (const section of ['leads','clients','inventory','marketSurvey','dealers','staff'].filter(available)) {
      for (const row of active(section).filter(row=>Object.entries(row.values).some(([key,value])=>
        ['name','phone','email','location','category','plotNo','society','project','block','sourceName'].includes(key)&&String(value??'').toLowerCase().includes(q))).slice(0,8)) {
        matches.push([row.values.name+' · '+title(section),'details:'+section+':'+row.id]);
      }
    }
    if (q && available('payments')) for (const row of workspace.payments.filter(row=>row.id.toLowerCase().includes(q)).slice(0,6)) {
      matches.push(['Receipt '+row.id.slice(0,8),'bookingDetail:'+row.booking]);
    }
    one('#search-results').innerHTML=matches.slice(0,35).map(([label,go])=>actionLink(label,go)).join('')||
      '<p class="muted">No matches.</p>';
  };
  query.addEventListener('input',update);
  update();
  query.focus();
}

async function membersDialog() {
  const rows=await api('members',{companyId:workspace.companyId});
  showDialog('Workspace users',sections(rows,['Email','Role','Access',''],row=>tr(html(row.email),tag(row.role),
    html(row.disabled?'Disabled':'Active'),row.role==='Owner'?'':actionLink('Edit','member:'+encodeURIComponent(row.email)+':'+row.role+
      ':'+(row.disabled?'yes':'no')+':'+encodeURIComponent(row.clientId || '')+':'+encodeURIComponent(row.dealerId || ''))))+ '<div class="dialog-actions">'+button('Invite user','member',true)+button('Staff signup link','chatSignupLink')+
    (actor.role==='Owner'?button('Main-link signup','mainChatSignup'):'')+'</div>');
}

function roleAccessPreview(role,disabled=false) {
  if(disabled) return '<p class="muted">This user cannot open the workspace while access is disabled.</p>';
  const subject={role};
  const recordScope={
    'Sales Agent':'Inventory is view-only. Agents can view office market surveys and edit only their own survey entries. Leads, clients and related records are limited to the agent’s own or assigned records.',
    Client:'Bookings and receipts are limited to the linked client.',
    Dealer:'Property, client, booking and commission records are limited to the linked dealer.'
  };
  return (recordScope[role]?'<p class="muted">'+html(recordScope[role])+'</p>':'')+
    '<div class="role-access-groups">'+Object.entries(groups).filter(([key])=>key!=='dashboard').map(([, [group,pages]])=>
      '<section><h3>'+html(group)+'</h3><ul>'+pages.map(id=>
        '<li><span>'+html(title(id))+'</span><b data-access="'+(availableFor(id,subject)?'yes':'no')+'">'+
        (availableFor(id,subject)?'Can open':'No access')+'</b></li>').join('')+'</ul></section>'
    ).join('')+'</div>';
}

function roleAccessField(role,disabled=false,expanded=true) {
  return '<details class="wide role-access"'+(expanded?' open':'')+'><summary>What this role can open</summary>'+
    '<div class="role-access-preview">'+roleAccessPreview(role,disabled)+'</div></details>';
}

function staffCodeDialog(email,result) {
  const expiry = new Intl.DateTimeFormat('en-PK',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'}).format(result.validUntil);
  const opened = showDialog('Staff sign-in code',
    '<p>'+html(email)+'</p><p>This code can be used once. It expires '+html(expiry)+' (Pakistan time).</p>'+
    '<p>The staff member opens Asaas, selects Use staff code, and enters their email and this code.</p>'+
    '<label>Staff sign-in code<input id="staff-code-value" readonly value="'+html(result.code)+'"></label>'+
    '<div class="dialog-actions"><button type="button" class="secondary" id="copy-staff-code">Copy code</button>'+
    button('Done','dialogClose')+'</div>');
  if (opened) one('#copy-staff-code',modal).onclick = async () => {
    const field=one('#staff-code-value',modal);
    try {await navigator.clipboard.writeText(field.value);toast('Staff code copied');}
    catch {field.select();}
  };
}

async function staffLogin(id) {
  if(!['Owner','Admin'].includes(actor.role)) throw new Error('User management permission denied');
  const record=active('staff').find(row=>row.id===id);
  const email=record?.values.email?.trim().toLowerCase();
  if(!email) throw new Error('Save a staff email first.');
  const companyId=workspace.companyId;
  const loading = showDialog('Staff login','<p id="staff-access-loading" role="status">Checking staff access…</p>');
  if (!loading) return;
  const marker = one('#staff-access-loading',modal);
  let users;
  try {users=await api('members',{companyId});}
  catch (error) {
    if (modal.open && marker?.isConnected) marker.textContent=errorText(error);
    return;
  }
  if(workspace?.companyId!==companyId || !modal.open || !marker?.isConnected) return;
  const existing=users.find(user=>user.email===email);
  if(existing) return showDialog('Staff login', '<p>'+html(email)+'</p><p>'+
    html(existing.disabled?'Access disabled. Manage it in Workspace users.':'Workspace access is active as '+existing.role+'.')+
    '</p>'+roleAccessField(existing.role,existing.disabled,false)+button('Workspace users','membersList'));
  formPanel('Set up staff login','Choose a role. The member can then create a password using their email.',
    '<p class="wide">'+html(email)+'</p>'+select('role','Staff role',['Sales Agent','Manager','Accountant','Viewer'],'Sales Agent')+
    roleAccessField('Sales Agent'),async ({role})=>{
      await api('changeMember',{email,role,companyId,createOnly:true});
    },{label:'Enable staff login'});
}

function memberForm(email='',role='Sales Agent',disabled='no',clientId='',dealerId='') {
  formPanel(email?'Edit workspace access':'Invite a workspace user',
    'The member can sign in with the email address you enter here.',
    input('email','Email',email,'email','required')+select('role','Role',options.role,role)+
    select('disabled','Disable access',[['no','No'],['yes','Yes']],disabled)+
    select('clientId','Client portal record',choices('clients'),clientId,'For Client or Chat Client')+
    select('dealerId','Dealer profile',choices('dealers'),dealerId,'Only for Dealer role')+
    roleAccessField(role,disabled==='yes'),async data=>{
      await api('changeMember',{...data,disabled:data.disabled==='yes',companyId:workspace.companyId});
      toast('Workspace access saved');
    });
}

function calendarDialog() {
  const now=new Date();
  const year=now.getFullYear(),month=now.getMonth();
  const start=new Date(year,month,1).getDay();
  const days=new Date(year,month+1,0).getDate();
  const cells=Array(start).fill('<div></div>');
  for (let i=1;i<=days;i++) {
    const date=year+'-'+String(month+1).padStart(2,'0')+'-'+String(i).padStart(2,'0');
    const links=active('followups').filter(row=>row.values.due===date).map(row=>
      actionLink(row.values.name,'details:followups:'+row.id)).join('');
    cells.push('<div><b>'+i+'</b>'+links+'</div>');
  }
  showDialog(now.toLocaleDateString('en-PK',{month:'long',year:'numeric'}),
    '<div class="calendar">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=>'<strong>'+day+'</strong>').join('')+cells.join('')+'</div>');
}

async function moveStage(id,stage) {
  const row=active('leads').find(item=>item.id===id);
  if (!row || !stages.includes(stage)) return;
  await command({type:'upsert',section:'leads',recordId:id,baseVersion:row.version,patch:{stage}});
  render({preserve:true});
}

async function phoneNotifications() {
  const owner = actor.role === 'Owner';
  if (!owner && !canOpenStaffChat()) throw new Error('Phone notifications are unavailable for this account.');
  if (!isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    throw new Error('This browser cannot receive phone notifications. On iPhone, open Asaas from your Home Screen.');
  const registration=await navigator.serviceWorker.getRegistration();
  if(!registration?.active) throw new Error('Open Asaas online and reload once before enabling notifications.');
  const identity={companyId:workspace.companyId,deviceId:saved.deviceId};
  const token=session?.token;
  let status;
  try {
    status=await api('phonePushStatus',identity,token);
  } catch (error) {
    const message=errorText(error);
    if (!/Unknown request|awaiting server setup/i.test(message)) throw error;
    const oldBackend=/Unknown request/i.test(message);
    showDialog('Phone notifications','<p class="muted">'+(oldBackend?
      'The live Apps Script deployment is running older code. Deploy the Asaas notification backend before enabling phone alerts.':
      'The notification backend is installed. Configure the push sender and Script Properties to turn on remote alerts.')+
      '</p><div class="dialog-actions">'+button('Test display on this phone','phoneDisplayTest')+'</div>');
    return;
  }
  const {publicKey,preferences}=status;
  if (!workspace || workspace.companyId!==identity.companyId || saved?.deviceId!==identity.deviceId) return;
  formPanel('Phone notifications','Choose which alerts to receive on this phone.',
    (owner ? select('lead','New lead',[['yes','On'],['no','Off']],preferences?.lead===false?'no':'yes') : '')+
    (available('followups') ? select('followup','Due and overdue follow-ups',[['yes','On'],['no','Off']],preferences?.followup===false?'no':'yes') : '')+
    (canOpenStaffChat() ? select('chat','Staff Chat',[['yes','On'],['no','Off']],preferences?.chat===false?'no':'yes') : '')+
    '<div class="wide">'+button('Test display on this phone','phoneDisplayTest')+'</div>'+
    (preferences?'<div class="wide">'+button('Send remote push test','phonePushTest')+
      button('Disable on this phone','phonePushRemove')+'</div>':''),
    async data=>{
      if (Notification.permission==='default' && await Notification.requestPermission()!=='granted')
        throw new Error('Allow notifications in your browser settings and try again.');
      if (Notification.permission!=='granted') throw new Error('Notifications are blocked in browser settings.');
      const bytes=Uint8Array.from(atob(publicKey.replaceAll('-','+').replaceAll('_','/')+'='),ch=>ch.charCodeAt(0));
      let subscription=await registration.pushManager.getSubscription();
      if (subscription?.options.applicationServerKey) {
        const oldKey=new Uint8Array(subscription.options.applicationServerKey);
        if(oldKey.length!==bytes.length||bytes.some((byte,i)=>byte!==oldKey[i])){
          await subscription.unsubscribe();
          subscription=null;
        }
      }
      subscription??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      await api('phonePushSave',{...identity,subscription:subscription.toJSON(),lead:data.lead==='yes',followup:data.followup==='yes',chat:data.chat==='yes'},token);
    },{label:preferences?'Save phone notifications':'Enable phone notifications',afterSave:()=>toast('Phone notifications saved')});
}

const romanWords=new Map([
  ['آج','aaj'],['کل','kal'],['صبح','subah'],['شام','shaam'],['بجے','baje'],['گھنٹے','ghante'],
  ['کلائنٹ','client'],['کسٹمر','customer'],['پلاٹ','plot'],['گھر','ghar'],['وزٹ','visit'],
  ['دورہ','daura'],['بکنگ','booking'],['فالو','follow'],['اپ','up'],['کال','call'],
  ['فون','phone'],['بجٹ','budget'],['قیمت','qeemat'],['مرلہ','marla'],['مرلے','marlay'],
  ['کنال','kanal'],['لاکھ','lakh'],['کروڑ','crore'],['ہزار','hazaar'],['روپے','rupay'],
  ['پانچ','paanch'],['دو','do'],['تین','teen'],['چار','chaar'],['دس','das'],['بیس','bees'],
  ['لاہور','Lahore'],['سینٹرل','Central'],['پارک','Park'],['ہاؤسنگ','Housing'],['سوسائٹی','society'],
  ['فیروزپور','Ferozepur'],['روڈ','Road'],['بلاک','block'],['پروجیکٹ','project'],
  ['نام','naam'],['نمبر','number'],['دکھانا','dikhana'],['دیکھنا','dekhna'],['دیکھنے','dekhnay'],
  ['رابطہ','rabta'],['دوبارہ','dobara'],['بات','baat'],['کرنی','karni'],['کرنا','karna'],
  ['کرے','karay'],['کریں','karein'],['کرےگا','karayga'],['چاہیے','chahiye'],['چاہتا','chahta'],
  ['موجود','maujood'],['مناسب','munasib'],['خریدنا','khareedna'],['ادائیگی','adaigi'],
  ['اور','aur'],['میں','mein'],['پر','par'],['سے','se'],['کو','ko'],['کا','ka'],['کی','ki'],['کے','ke'],
  ['لیے','liye'],['والا','wala'],['والی','wali'],['نے','ne'],['ہے','hai'],['ہیں','hain'],
  ['تھا','tha'],['تھی','thi'],['ہوگا','hoga'],['گا','ga'],['گی','gi'],['نہیں','nahi'],['میرا','mera']
]);
const romanLetters={
  'ا':'a','آ':'aa','ب':'b','پ':'p','ت':'t','ٹ':'t','ث':'s','ج':'j','چ':'ch','ح':'h','خ':'kh',
  'د':'d','ڈ':'d','ذ':'z','ر':'r','ڑ':'r','ز':'z','ژ':'zh','س':'s','ش':'sh','ص':'s','ض':'z',
  'ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ک':'k','گ':'g','ل':'l','م':'m','ن':'n',
  'ں':'n','و':'o','ؤ':'o','ہ':'h','ھ':'h','ء':"'",'ئ':'i','ی':'i','ے':'ay','ۃ':'t',
  'َ':'a','ِ':'i','ُ':'u','ٰ':'a','ّ':'','ْ':'','ً':'an','ٍ':'in','ٌ':'un'
};
function romanUrdu(text) {
  return text.normalize('NFKC').replace(/[كيىه]/g,char=>({'ك':'ک','ي':'ی','ى':'ی','ه':'ہ'})[char] ?? char)
    .replace(/[\u0621-\u063A\u0641-\u064A\u064B-\u0652\u0670\u0679\u067E\u0686\u0688\u0691\u0698\u06A9\u06AF\u06BA\u06BE\u06C0-\u06C3\u06CC\u06D2\u06D3]+/g,
      word=>romanWords.get(word) ?? Array.from(word,char=>romanLetters[char] ?? char).join(''))
    .replace(/[۰-۹٠-٩]/g,char=>String(char.charCodeAt(0) & 15))
    .replace(/[،؛؟۔]/g,char=>({'،':',','؛':';','؟':'?','۔':'.'})[char]);
}

function dictateNotes() {
  const form=modal.querySelector('form');
  const notes=form?.elements.namedItem('notes');
  const status=form?.querySelector('[data-dictation-status]');
  const button=form?.querySelector('[data-go="dictateNotes"]');
  if (!notes || !status || !button || button.disabled) return;
  const SpeechRecognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    status.textContent='Voice entry is unavailable in this browser. You can type your notes below.';
    return;
  }
  if (!confirm('Start Urdu dictation? Your browser may send audio to its speech recognition service.')) return;
  const recognition=new SpeechRecognition();
  recognition.lang='ur-PK';
  recognition.interimResults=false;
  const stop=()=>recognition.abort();
  modal.addEventListener('close',stop,{once:true});
  recognition.onresult=event=>{
    if (!modal.open || !form.isConnected) return;
    const words=event.results[0]?.[0]?.transcript?.trim();
    if (!words) return;
    notes.value=[notes.value,romanUrdu(words)].filter(Boolean).join(String.fromCharCode(10));
    notes.dispatchEvent(new Event('input',{bubbles:true}));
    status.textContent='Roman Urdu draft ready. Check spellings and names before saving.';
  };
  recognition.onerror=()=>{
    status.textContent='Dictation could not transcribe your audio. Try again or type your notes.';
  };
  recognition.onend=()=>{
    button.disabled=false;
    modal.removeEventListener('close',stop);
    if (status.textContent==='Listening…') status.textContent='No speech was captured.';
  };
  try {
    recognition.start();
    button.disabled=true;
    status.textContent='Listening…';
  } catch {
    modal.removeEventListener('close',stop);
    status.textContent='The microphone could not start.';
  }
}

function showPlotShortlist(lead, preferences) {
  const rows=matchingPlots(active('inventory'),preferences);
  const shortlist=rows.slice(0,8);
  const digits=String(lead.values.phone || '').replace(/\D/g,'').replace(/^00/,'');
  const phone=digits.replace(/^0/,'92');
  const hasPhone=/^[1-9]\d{6,14}$/.test(phone);
  const introduction=rows.length>shortlist.length
    ? '<p>Showing the first '+shortlist.length+' of '+rows.length+' matches.</p>' : '';
  const footer=hasPhone
    ? '<div class="dialog-actions"><a class="primary" data-share-plots target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a></div>'
    : '<p>Add a valid WhatsApp phone number to this lead to share the shortlist.</p>';
  if (!showDialog('Matching plots',introduction+
    sections(shortlist,['Share','Plot','Location','Price'],(row)=>tr(
      '<input type="checkbox" data-share-index="'+shortlist.indexOf(row)+'" aria-label="'+html('Share '+row.values.name)+'" checked>',
      actionLink(row.values.name,'details:inventory:'+row.id),
      html([row.values.project,row.values.location].filter(Boolean).join(' · ') || '—'),
      html(row.values.price || '—')))+(shortlist.length ? footer : ''))) return;
  const link=one('[data-share-plots]',modal);
  if (!link) return;
  const boxes=[...modal.querySelectorAll('[data-share-index]')];
  const refreshLink=()=>{
    const plots=boxes.filter(box=>box.checked).map(box=>shortlist[Number(box.dataset.shareIndex)].values);
    const lines=plots.map(v=>[v.name,v.size,v.project,v.location,v.price?'PKR '+v.price:''].filter(Boolean).join(' · '));
    link.hidden=!lines.length;
    if (lines.length) link.href='https://wa.me/'+phone+'?text='+encodeURIComponent('Available plots from '+workspace.name+'\n\n'+lines.join('\n'));
    else link.removeAttribute('href');
  };
  boxes.forEach(box=>box.addEventListener('change',refreshLink));
  refreshLink();
}

function recoverPendingChanges() {
  const version = versionCounter;
  const {email,id} = actor;
  const companyId = workspace.companyId;
  formPanel('Recover pending changes',
    'Enter your previous CRM password to recover unsynced data saved on this device before a password reset.',
    input('oldPassword','Previous CRM password','','password','required autocomplete="off"'),
    async ({oldPassword}) => {
      const backups = await getRecoveryVaults(email,companyId);
      if (!backups.length) throw new Error('No recovery copies exist for this account on this device.');
      const recovered = [];
      for (const backup of backups) {
        try {
          const {data} = await unlock(oldPassword,backup);
          if (data.actor?.id === id && data.actor.email === email && data.base?.companyId === companyId)
            recovered.push({data,generation:backup.generation});
        } catch { /* Other copies can use a different previous password. */ }
      }
      if (!recovered.length) throw new Error('This password did not unlock a recovery copy for your workspace.');
      const operation = pendingSave.then(async () => {
        while (writing && version === versionCounter) await new Promise(resolve=>setTimeout(resolve,20));
        if (version !== versionCounter || !key || saved.revoked) throw new Error('Reopen the workspace before recovering changes.');
        if (Date.now() > saved.leaseUntil) throw new Error('Reconnect to verify access first.');
        const used = new Set(saved.recoveredVaults || []);
        const sources = recovered.filter(copy => !used.has(copy.generation));
        const queue = new Map(saved.queue.map(item=>[item.id,item]));
        const messages = new Map((saved.staffChatOutbox || []).map(item=>[item.messageId,item]));
        for (const {data,generation:sourceGeneration} of sources) {
          for (const cmd of data.queue || []) {
            if (cmd.companyId === companyId && !queue.has(cmd.id)) queue.set(cmd.id,cmd);
          }
          if (canOpenStaffChat()) {
            for (const item of data.staffChatOutbox || []) {
              if (!messages.has(item.messageId)) messages.set(item.messageId,item);
            }
          } else if (data.staffChatOutbox?.length) {
            throw new Error('This copy contains chat messages. Chat access must be restored before recovering it.');
          }
          used.add(sourceGeneration);
        }
        if (messages.size > 100) throw new Error('Send current queued chat messages before recovering more.');
        writing = true;
        try {
          await commit({...saved,queue:[...queue.values()],staffChatOutbox:[...messages.values()],
            recoveredVaults:[...used]});
          project();
        } finally {writing = false;}
        return sources.length;
      });
      pendingSave = operation.catch(()=>{});
      return operation;
    },{label:'Recover pending changes',afterSave:count=>{
      toast(count ? 'Recovered pending changes. Sync will check them against the workspace.' : 'These copies were already recovered.');
      void sync(true);
    }});
}

let officeMic;
let briefingAudioActive=false;
function stopBriefingAudio() {
  if (!briefingAudioActive) return;
  briefingAudioActive=false;
  window.speechSynthesis?.cancel();
}
modal.addEventListener('close',()=>{if (!modal.open) stopBriefingAudio();});

function stopOfficeVoice() {
  pendingWelcome='';
  welcomeAttempt++;
  showWelcomePlayback();
  officeMic?.abort();
  officeMic=undefined;
  briefingAudioActive=false;
  window.speechSynthesis?.cancel();
}

let pendingWelcome='';
let welcomeAttempt=0;

function showWelcomePlayback() {
  const host=one('#welcome-playback');
  if (!host) return;
  host.hidden=!pendingWelcome;
}

function playWelcomeVoice(greeting) {
  const attempt=++welcomeAttempt;
  const setPending=()=>{
    if (!key || attempt!==welcomeAttempt) return;
    pendingWelcome=greeting;
    showWelcomePlayback();
  };
  pendingWelcome='';
  showWelcomePlayback();
  if (!speakOffice(greeting,setPending,officeVoiceSettings().voice)) setPending();
}

function officeVoiceSettings() {
  try {return JSON.parse(localStorage.getItem('asaas-office-voice:'+profilePhotoKey())) || {};}
  catch {return {};}
}

function playOfficeBriefing(onlyOverdue=false) {
  stopOfficeVoice();
  const day=today();
  const rows=available('followups')?briefingRows(active('followups'),day).filter(row=>!onlyOverdue || row.values.due<day):[];
  const overdue=rows.filter(row=>row.values.due<day).length;
  const settings=officeVoiceSettings();
  const phone=row=>String(active('leads').find(lead=>lead.id===row.values.lead)?.values.phone||'').replace(/\D/g,'');
  const callReady=rows.filter(row=>phone(row).length>=7).length;
  const message=available('followups') ?
    'Follow-ups: '+(rows.length-overdue)+' due today, '+overdue+' overdue. '+callReady+' with phone numbers, '+(rows.length-callReady)+' without phone numbers.' :
    'Follow-ups are unavailable for this account.';
  const detail=rows.map((row,index)=>({
    label:row.values.due<day?'Overdue':'Due today',
    name:row.values.name||'Follow-up '+(index+1),phone:phone(row),id:row.id
  }));
  if (!showDialog('Follow-up briefing','<p>'+html(message)+'</p>'+
    detail.map(row=>'<div class="pair"><span>'+html(row.label)+' · '+html(row.name)+'</span>'+
      '<span>'+actionLink('Open','details:followups:'+row.id)+contactActions(row.phone)+'</span></div>').join('')+
    '<div class="dialog-actions">'+button('Stop audio','voiceStop')+button('Voice settings','officeVoiceSettings')+'</div>')) return;
  const audio=detail.map((row,index)=>row.label+'. '+(settings.names ? row.name : 'Follow-up '+(index+1))+
    (row.phone.length>=7 ? '. Phone number available.' : '. Phone number missing.'));
  briefingAudioActive=speakOffice([message,...audio].join(' '),()=>toast('Voice playback is unavailable. Your follow-up list is on screen.'),settings.voice);
  if (!briefingAudioActive) toast('Briefing audio is unavailable. The list is on screen.');
}

function startOfficeMic() {
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if (!Recognition) return toast('Voice commands are unavailable in this browser. Use Play briefing or the menu.');
  stopOfficeVoice();
  const recognition=new Recognition();
  officeMic=recognition;
  recognition.lang=officeVoiceSettings().language==='ur'?'ur-PK':'en-PK';
  recognition.onresult=event=>{
    if (officeMic!==recognition || !key || !workspace) return;
    const result=voiceCommand(event.results[0][0].transcript);
    officeMic=undefined;
    if (result==='play') return playOfficeBriefing();
    if (result==='stop') return stopOfficeVoice();
    if (result==='overdue' && available('followups')) return playOfficeBriefing(true);
    if (result && available(result)) return navigation(result);
    toast('Try: Leads kholo, Inventory kholo, or Aaj ke follow-ups sunao.');
  };
  recognition.onerror=()=>{if(officeMic===recognition) toast('Mic unavailable. Use Play briefing or the menu.');};
  recognition.onend=()=>{if(officeMic===recognition) officeMic=undefined;};
  try {recognition.start();toast('Listening for a voice command…');}
  catch {officeMic=undefined;toast('Could not start the microphone.');}
}

async function action(raw) {
  if (raw==='voiceWelcome') {
    return playWelcomeVoice(pendingWelcome || 'Welcome back, '+displayName()+'.');
  }
  if (raw==='voicePlay') return playOfficeBriefing();
  if (raw==='voiceStop') return stopOfficeVoice();
  if (raw==='voiceMic') return startOfficeMic();
  if (raw==='officeVoiceSettings') {
    const settings=officeVoiceSettings();
    return formPanel('Voice settings','Choose when Asaas speaks and what it reads aloud.',
      select('welcome','Voice welcome',[['yes','On'],['no','Off']],settings.welcome!==false?'yes':'no')+
      select('voice','Speaking voice',[['auto','Device default'],['male','Male'],['female','Female']],settings.voice||'auto')+
      select('names','Read customer or follow-up names aloud',[['yes','On'],['no','Off']],settings.names?'yes':'no')+
      select('language','Voice command language',[['en','English / Roman Urdu'],['ur','Urdu']],settings.language||'en'),async data=>{
        localStorage.setItem('asaas-office-voice:'+profilePhotoKey(),JSON.stringify({welcome:data.welcome==='yes',names:data.names==='yes',language:data.language,voice:data.voice}));
      });
  }
  if (raw === 'staffChat') return navigation('staffChat');
  const [verb,first,second,third,fourth,fifth]=raw.split(':');
  if (verb==='surveyReset'&&route==='marketSurvey') {surveyFilters={project:'',category:'',size:'',terms:'',from:'',to:''};filter='';surveyDetailLimit=50;return render({preserve:true});}
  if (verb==='surveyMore'&&route==='marketSurvey') {surveyDetailLimit+=50;return render({preserve:true});}
  if (verb==='surveyHistory') return showSurveyHistory(first);
  if (['surveyInventory','surveyToInventory'].includes(verb)) {
    if(!available('marketSurvey')||!available('inventory')) throw new Error('Survey or inventory permission denied');
    const row=active('marketSurvey').find(r=>r.id===first);
    if(!row||row.values.category!=='Residential plot'||row.values.terms!=='Cash sale') throw new Error('Residential cash plot survey unavailable');
    const v=row.values;
    if (verb==='surveyToInventory') return recordForm('inventory',undefined,{project:v.project,location:v.block,size:v.size,category:'Residential plot',status:'Available',...(available('dealers')&&active('dealers').some(r=>r.id===v.dealer)?{dealer:v.dealer}:{})});
    return showDialog('Available inventory matching survey',inventoryCards(matchingPlots(active('inventory'),{society:v.project,block:v.block,size:v.size})));
  }
  if (verb==='surveyForLead') {
    if(!available('marketSurvey')||!available('leads')) throw new Error('Survey or lead permission denied');
    const lead=active('leads').find(r=>r.id===first);if(!lead) throw new Error('Lead unavailable');
    const v=lead.values;const rows=surveyBuyerMatches(active('marketSurvey'),{budget:v.budget,size:v.desiredSize,society:v.desiredSociety,block:v.desiredBlock});
    return showDialog('Market estimates for '+v.name,'<p class="muted">Latest observed cash asking lower bound is within the saved budget. A survey is not a live offer; confirm price, status and availability.</p>'+
      sections(rows,['Society / block','Size','Asking range','Survey date',''],r=>tr(html(r.values.project+' · '+r.values.block),html(r.values.size),html(surveyPriceRange(r.min,r.max)),html(r.latest),actionLink('History','surveyHistory:'+encodeURIComponent(JSON.stringify([r.values.project,r.values.block,r.values.category,r.values.size,r.values.terms])))))+
      (available('inventory')?button('Find matching live inventory','savedPlotMatches:'+lead.id,true):''));
  }
  if(verb==='surveyForInventory') {
    if(!available('marketSurvey')||!available('inventory')) throw new Error('Survey or inventory permission denied');
    const row=active('inventory').find(r=>r.id===first);if(!row) throw new Error('Inventory unavailable');
    if(!permitted(actor,'marketSurvey','add')) {if(modal.open&&!closeDialog())return;navigation('marketSurvey');return;}
    return marketSurveyForm(undefined,{project:row.values.project,block:row.values.location,size:row.values.size,...(surveyCategories.includes(row.values.category)?{category:row.values.category}:{}),...(available('dealers')&&active('dealers').some(r=>r.id===row.values.dealer)?{dealer:row.values.dealer}:{})});
  }

  if (verb==='rescheduleVisit') {
    const row=(workspace.visitRequests || []).find(item=>item.id===first && ['Pending','Confirmed'].includes(item.status));
    if (actor.role!=='Client' || !row) throw new Error('Visit unavailable');
    return formPanel('Reschedule visit','The office will review your new date.',
      input('day','Preferred date',row.day,'date','required')+textarea('note','Note (optional)',row.note || ''),
      async data=>command({type:'rescheduleVisit',visitId:row.id,day:data.day,note:data.note,expectedDay:row.day,expectedStatus:row.status}),
      {label:'Request new date'});
  }
  if (verb==='requestVisit') {
    if (actor.role!=='Client' || !workspace.bookings.some(row=>row.id===first && !row.cancelledAt)) {
      throw new Error('Booking unavailable');
    }
    return formPanel('Request a site visit','The office will review your requested date.',
      input('day','Preferred date',today(),'date','required')+textarea('note','Note (optional)'),
      async data=>command({type:'requestVisit',booking:first,day:data.day,note:data.note}),
      {label:'Request visit'});
  }
  if (verb==='visitWhatsAppStatus') {
    if (!available('visitRequests')) throw new Error('Visit reminder permission denied');
    const result = await api('visitWhatsAppStatus',{companyId:workspace.companyId});
    return showDialog('WhatsApp setup status',
      '<p>'+html(result.configured?'Cloud API settings are present. Check acceptance with a test buyer.':'Cloud API settings are incomplete for this workspace.')+
      '</p><p>Workspace ID <code>'+html(result.companyId)+'</code></p>');
  }
  if (verb==='visitWhatsApp') {
    if (!available('visitRequests')) throw new Error('Visit reminder permission denied');
    const visit=(workspace.visitRequests || []).find(row=>row.id===first && row.status==='Confirmed');
    if (!visit) throw new Error('Confirmed visit unavailable');
    const companyId=workspace.companyId;
    return formPanel('Send WhatsApp reminder','Send the approved template to the mobile number on this buyer’s CRM record.',
      '<label><input type="checkbox" name="consentConfirmed" required> The buyer agreed to WhatsApp visit reminders</label>',
      async data=>{
        await api('visitWhatsAppSend',{companyId,visitId:visit.id,day:visit.day,decidedAt:visit.decidedAt,consentConfirmed:data.consentConfirmed==='on'});
      },{label:'Send reminder',afterSave:()=>{toast('Accepted by WhatsApp. Delivery has not been confirmed.');void sync(true);}});
  }
  if (verb==='visitDecision') {
    if (!available('visitRequests')) throw new Error('Visit approval permission denied');
    if (!confirm(second==='Confirmed'?'Confirm this visit date?':'Decline this visit request?')) return;
    await command({type:'decideVisit',visitId:first,status:second});
    return render();
  }
  if (verb==='enquiryWhatsApp') {
    if (!available('enquiries') || !permitted(actor,'enquiries','edit')) throw new Error('Enquiry permission denied');
    const row=active('enquiries').find(item=>item.id===first);
    const phone=String(row?.values.phone || '').replace(/\D/g,'').replace(/^00/,'').replace(/^0/,'92');
    if (!/^[1-9]\d{6,14}$/.test(phone)) throw new Error('Enter a valid WhatsApp number on the enquiry');
    if (!showDialog('Draft WhatsApp reply','<p>Edit the message, then open WhatsApp to send it.</p>'+
      textarea('draft','Message','Assalam-o-alaikum '+row.values.name+', ')+
      '<div class="dialog-actions"><a class="primary" data-whatsapp-draft target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a></div>')) return;
    const field=one('[name="draft"]',modal);
    const link=one('[data-whatsapp-draft]',modal);
    const update=()=>{link.href='https://wa.me/'+phone+'?text='+encodeURIComponent(field.value.trim());};
    field.addEventListener('input',update);
    update();
    return;
  }
  if (verb==='enquiryMessage') {
    if (!available('enquiries') || !permitted(actor,'enquiries','edit') ||
        !active('enquiries').some(row=>row.id===first)) throw new Error('Enquiry permission denied');
    return formPanel('Log enquiry message','Records the message for office staff.',
      select('direction','Direction',['Inbound','Outbound','Internal note'],'Inbound')+
      select('channel','Channel',['WhatsApp','Email','Phone','Website','Other'],'WhatsApp')+
      textarea('body','Message'),async data=>{
        await command({type:'addEnquiryMessage',recordId:first,...data});
      },{label:'Save message',afterSave:()=>recordDetail('enquiries',first)});
  }
  if (['importBank','matchBank','submitClose','decideClose'].includes(verb)) return financeReviewDialog(verb,first?decodeURIComponent(first):first,second);
  if (verb==='sourceDetails' && route==='leadSources' && available('leadSources')) {
    selectedSource=decodeURIComponent(first);
    return render({preserve:true});
  }
  if (verb==='dictateNotes') return dictateNotes();
  if (['plotMatches','savedPlotMatches'].includes(verb)) {
    if (!available('leads') || !available('inventory')) throw new Error('Inventory permission denied');
    const lead=active('leads').find(row=>row.id===first);
    if (!lead) throw new Error('Lead unavailable');
    if (verb==='savedPlotMatches') return showPlotShortlist(lead,{budget:lead.values.budget,
      size:lead.values.desiredSize,society:lead.values.desiredSociety,block:lead.values.desiredBlock});
    formPanel('Find matching plots','Search available plots by budget, size and location.',
      input('budget','Maximum budget',lead.values.budget || '','number','min="0" step="0.01"')+
      input('size','Size',lead.values.desiredSize || '')+
      input('society','Society / project',lead.values.desiredSociety || '')+
      input('block','Block / location',lead.values.desiredBlock || ''),async data=>data,
      {label:'Find plots',afterSave:data=>showPlotShortlist(lead,data)});
    return;
  }
  if (verb==='enquiryHistory') {filter=filter==='converted'?'':'converted';render();return;}
  if (verb==='convertEnquiry') {
    if (!confirm('Transfer this enquiry and retain its history?')) return;
    await command({type:'convertEnquiry',recordId:first,destination:second});
    closeDialog(true);
    render();
    toast('Transfer saved');
    return;
  }
  if (verb==='dashboardClose' && available('dailyClose') && /^\d{4}-\d{2}-\d{2}$/.test(first)) {
    closingDate=first;
    return navigation('dailyClose');
  }
  if (verb==='recoverPending') return recoverPendingChanges();
  if (verb==='companyCommission') {
    navigation('company');
    one('#commission-controls')?.scrollIntoView({block:'nearest'});
    one('[name=commissionMode]')?.focus({preventScroll:true});
    return;
  }
  if (verb==='replayMotion') {
    const main=one('#main');
    if (!main) return;
    main.classList.remove('page-enter');
    void main.offsetWidth;
    main.classList.add('page-enter');
    return;
  }
  if (verb==='setupDeviceUnlock') return formPanel('Set up device unlock',
    'Confirm your Asaas password once to set up this device. Your phone may ask to save a passkey and then verify with Face ID, fingerprint, or its screen lock.',
    input('password','Current account password','','password','required autocomplete="current-password"'),
    async ({password})=>{
      if (writing) throw new Error('Wait for the current save to finish');
      writing=true;
      try {
        const vault=await getVault();
        if(vault?.generation!==generation) throw new Error('Lock and reopen this workspace before changing device unlock');
        generation=await enableDeviceUnlock(password,vault,actor.email||'Asaas');
        localStorage.setItem(quickPinAccount,JSON.stringify([actor.email,workspace.companyId]));
        deviceUnlockEnabled=true;
      } finally {writing=false;}
    },{label:'Enable device unlock'});
  if (verb==='removeDeviceUnlock') {
    if (writing) throw new Error('Wait for the current save to finish');
    writing=true;
    try {
      const vault=await getVault();
      if(vault?.generation!==generation) throw new Error('Lock and reopen this workspace before changing device unlock');
      generation=await removeDeviceUnlock(vault);
      deviceUnlockEnabled=false;
    } finally {writing=false;}
    closeDialog(true);
    return toast('Device unlock removed');
  }
  if (verb==='myProfile') return showDialog('My profile','<div class="profile-photo-menu"><span class="avatar">'+
    profileAvatar()+'</span><span>'+html(displayName())+'<br><small>'+html(actor.email||actor.role)+'</small></span></div><div class="dialog-actions">'+
    button('Change display name','editDisplayName')+
    button(profilePhoto()?'Change photo':'Add photo','editProfilePhoto',true)+
    (profilePhoto()?button('Remove photo','removeProfilePhoto'):'')+
    
    ((actor.role==='Owner'||canOpenStaffChat())?button('Phone notifications','phoneNotifications',true):'')+
    (deviceUnlockEnabled?button('Remove device unlock','removeDeviceUnlock'):button('Enable device unlock','setupDeviceUnlock'))+
    button('Voice settings','officeVoiceSettings')+button('Set 6-digit device PIN','quickPinSetup')+button('Lock workspace','lock')+button('Sign out','logout')+'</div>');
  if (verb==='quickPinSetup') return formPanel('Set 6-digit device PIN','Use on a trusted device. Confirm your current account password.',
    input('password','Current account password','','password','required autocomplete="current-password"')+
    input('pin','New device PIN','','password','required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="new-password"')+
    input('confirmPin','Confirm PIN','','password','required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="new-password"'),
    async data=>{
      if(data.pin!==data.confirmPin) throw new Error('PINs do not match.');
      await pendingSave;
      if(writing||syncRunning||!key||!saved) throw new Error('Wait for sync to finish and try again.');
      writing=true;
      try {
        const vault=await getVault();
        if (!vault || vault.generation!==generation) throw new Error('Reopen the workspace and try again.');
        generation=await enableQuickPin(data.pin,data.password,vault);
        localStorage.setItem(quickPinAccount,JSON.stringify([actor.email,workspace.companyId]));
        toast('Device PIN saved');
      } finally {writing=false;}
    });
  if (verb==='editDisplayName') return formPanel('Change display name','This name appears in your dashboard greeting and Staff Chat.',
    input('name','Display name',displayName(),'text','required maxlength="60" autocomplete="name"'),
    async ({name})=>{await command({type:'displayName',name});});
  if (verb==='editProfilePhoto') return formPanel('Profile photo','Choose a photo for this device.',
    input('photo','Profile photo','','file','accept="image/jpeg,image/png,image/webp" required'),
    async ({photo})=>{
      if (!photo?.size) throw new Error('Choose a profile photo');
      saveProfilePhoto(await readFile(photo,true,128));
    });
  if (verb==='removeProfilePhoto') {
    saveProfilePhoto('');
    closeDialog(true);
    render({preserve:true});
    return;
  }
  if (verb==='new') return recordForm(first,undefined,first==='attendance'?{due:attendanceDate || today()}:first==='homeExpenses'?{due:today()}:{});
  if (verb==='edit') { const row=active(first).find(row=>row.id===second);if(!row) throw new Error('Record unavailable');return recordForm(first,row);}
  if (verb==='details') return recordDetail(first,second);
  if (verb==='pdf'||verb==='csv'||verb==='xlsx') return exportList(first,verb);
  if (verb==='printReceipt') {
    if (!canExport('payments')) throw new Error('Export permission denied');
    const row=workspace.payments.find(payment=>payment.id===first);
    if (!row) throw new Error('Receipt unavailable');
    const booking=workspace.bookings.find(item=>item.id===row.booking);
    return showDialog('Print receipt','<article class="print-receipt"><h2>'+html(workspace.name)+'</h2>'+
      '<h3>Payment receipt</h3>'+list([['Receipt',row.id],['Date',row.date],
      ['Client',info('clients',booking?.client)],['Property',info('inventory',booking?.item)],
      ['Amount',amount(row.amount)],['Account',row.account]])+'</article>'+
      '<div class="dialog-actions">'+button('Print','printCurrentReceipt',true)+'</div>');
  }
  if (verb==='printCurrentReceipt' && one('.print-receipt',modal)) {window.print();return;}
  if (['receiptPdf','bookingPdf','agreementPdf','voucherPdf','quotationPdf','invoicePdf'].includes(verb)) return detailExport(verb,first);
  if (verb==='delete'||verb==='restore') {
    if (verb==='delete'&&!confirm('Move this record to the recycle bin?')) return;
    await command({type:verb,section:first,recordId:second});
    closeDialog(true);render();
    return;
  }
  if (verb==='attachment') {
    const section=second || 'documents';
    const row=available(section) && active(section).find(item=>item.id===first);
    if (!row?.values.attachment) throw new Error('Attachment unavailable');
    const {file,ext}=safeAttachment(row.values.attachment);
    return download(row.values.name.replace(/[^a-z0-9]+/gi,'-')+'.'+ext,file);
  }
  if (['convert','convertExisting','convertSeparate'].includes(verb)) {
    const contextVersion=versionCounter;
    const currentLead=()=> {
      if (contextVersion!==versionCounter) throw new Error('Workspace changed. Reopen the lead.');
      const lead=active('leads').find(item=>item.id===first);
      if (!lead || lead.values.stage!=='Won') throw new Error('Only active won leads can be converted');
      return lead;
    };
    currentLead();
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(first));
    const row=currentLead();
    const clientId='lead-client-'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    const linkedId=row.convertedClientId || clientId;
    const linked=active('clients').find(client=>client.id===linkedId);
    if (row.convertedClientId) {
      if (linked) return bookingForm(linked.id,row.id);
      const previousClient=workspace.collections.clients?.find(client=>client.id===linkedId);
      if (!previousClient?.deletedAt) throw new Error('The linked client is unavailable.');
      if (Date.now()-previousClient.deletedAt<=30*86400000) {
        throw new Error('Restore the linked client from the recycle bin before booking.');
      }
      const choices=clientChoices();
      if (!choices.length) throw new Error('Add an active client in CRM before replacing the expired link.');
      return formPanel('Replace linked client','The original client’s restore period ended. Choose an active client for this lead.',
        select('client','Client',choices,'','Choose client'),async ({client})=>{
          const latest=currentLead();
          if (latest.version!==row.version || latest.convertedClientId!==linkedId) {
            throw new Error('The lead changed. Reopen it to check the client link.');
          }
          if (!active('clients').some(record=>record.id===client)) throw new Error('Choose an active client.');
          await command({type:'convertWonLead',leadId:row.id,recordId:client,expectedLeadVersion:row.version,
            useExisting:true,replaceClientId:linkedId});
          currentLead();
          return client;
        },{label:'Replace and continue',afterSave:client=>bookingForm(client,row.id)});
    }
    const linkClient=(recordId,useExisting)=>command({
      type:'convertWonLead',leadId:row.id,recordId,expectedLeadVersion:row.version,useExisting
    });
    if (linked) {
      await linkClient(linked.id,true);
      currentLead();
      return bookingForm(linked.id,row.id);
    }
    const matchingPhones=()=>active('clients').filter(client=>isPhoneMatch(client,row.values));
    const phoneMatches=matchingPhones();
    const lookupName=value=>String(value || '').trim().replace(/\s+/g,' ').toLowerCase();
    const leadName=lookupName(row.values.name);
    const leadEmail=String(row.values.email || '').trim().toLowerCase();
    const matches=phoneMatches.length ? phoneMatches :
      active('clients').filter(({values})=>
        (leadEmail && leadEmail===String(values.email || '').trim().toLowerCase()) ||
        (leadName && leadName===lookupName(values.name)));
    if (verb==='convertExisting') {
      const client=matches.find(item=>item.id===second);
      if (!client) throw new Error('Client match changed. Reopen the lead to choose again.');
      await linkClient(client.id,true);
      currentLead();
      return bookingForm(client.id,row.id);
    }
    const chooseExisting=(clients,samePhone)=>showDialog('Choose a client',
      '<p>'+(samePhone ? 'A client already uses this phone number. Choose their record to continue to the booking.' :
        'These clients match the lead’s name or email. Check their details before choosing a record.')+'</p>'+
      '<div class="dialog-actions">'+clients.map(client=>
        button('Use '+[clientLabel(client.id),client.values.email].filter(Boolean).join(' · '),
          'convertExisting:'+row.id+':'+client.id)).join('')+
      (samePhone ? '' : button('Create separate client','convertSeparate:'+row.id))+
      button('Cancel','dialogClose')+'</div>');
    if (phoneMatches.length || (matches.length && verb!=='convertSeparate')) {
      return chooseExisting(matches,Boolean(phoneMatches.length));
    }
    try {
      await linkClient(clientId,false);
    } catch (error) {
      currentLead();
      const latestMatches=matchingPhones();
      if (latestMatches.length && error.message.startsWith('Duplicate client phone number')) return chooseExisting(latestMatches,true);
      throw error;
    }
    currentLead();
    closeDialog(true);render();
    return bookingForm(clientId,row.id);
  }
  if (verb==='statement') {
    if (!canExport(first)) throw new Error('Export permission denied');
    const record=active(first).find(row=>row.id===second);
    if (!record) throw new Error('Record unavailable');
    const rows=workspace.bookings.filter(booking=>booking[first==='clients'?'client':'dealer']===second);
    if (first==='clients') {
      const entries=workspace.payments.filter(payment=>rows.some(booking=>payment.booking===booking.id));
      return pdf('Client statement',[[record.values.name],['Property','Sale amount','Paid','Balance'],
        ...rows.map(booking=>[info('inventory',booking.item),amount(booking.net),amount(booking.paid),
          amount(bookingBalance(booking))]),['Payment date','Amount'],
        ...entries.map(payment=>[payment.date,amount(payment.amount)])]);
    }
    return pdf('Dealer statement',[[record.values.name],['Earned','Paid','Balance','Status'],
      ...workspace.commissions.filter(row=>row.payeeId===second).map(row=>
        [amount(row.amount),amount(row.paid),amount(row.status==='Cancelled'?0:row.amount-row.paid),row.status])]);
  }
  if (verb==='import') return importForm(first);
  if (verb==='holdPlot' || verb==='releasePlot') {
    if (!navigator.onLine || !session) throw new Error('Connect and sign in to request a hold change');
    if (saved.queue.some(cmd=>cmd.item===first && ['holdPlot','releasePlot'].includes(cmd.type))) {
      throw new Error('A hold change is already waiting for confirmation');
    }
    if (verb==='releasePlot') {
      if (!confirm('Release this plot hold?')) return;
      await command({type:verb,item:first,holdId:second});
      closeDialog(true);
      render();
      return toast('Release requested. Check sync for confirmation.');
    }
    return formPanel('Hold plot','The timer starts when the server accepts the request.',
      select('minutes','Duration in minutes',['15','30','60'],'30'),async data=>{
        await command({type:verb,item:first,minutes:Number(data.minutes)});
        toast('Hold requested. Check sync for confirmation.');
      },{label:'Request hold'});
  }
  if (verb==='plotForDealer') {
    if (!available('dealers') || !active('dealers').some(row=>row.id===first)) throw new Error('Dealer unavailable');
    return recordForm('inventory',undefined,{dealer:first,status:'Available'});
  }
  if (verb==='visitForClient') {
    const row=available('clients') && active('clients').find(entry=>entry.id===first);
    if (!row) throw new Error('Client unavailable');
    return recordForm('salesVisits',undefined,{client:first,name:'Plot visit · '+row.values.name,due:today(),status:'Completed'},
      ()=>clientProfile(row,'visits'));
  }
  if (verb==='dealFileFor') return recordForm('dealFiles',null,{booking:first});
  if (verb==='officeReview') {
    const row=active(first).find(item=>item.id===second);
    if (!row || !permitted(actor,first,'approve')) throw new Error('Review permission denied');
    await command({type:'reviewOfficeRecord',section:first,recordId:second,baseVersion:row.version,approved:!isReviewed(row)});
    return recordDetail(first,second);
  }
  if (verb==='payslip') return payslip(first);
  if (verb==='settleAdvance') {
    const row=workspace.payroll.find(entry=>entry.id===first && entry.kind==='Office advance');
    if (!row || !permitted(actor,'payroll','add')) throw new Error('Office advance unavailable');
    return formPanel('Settle office advance',staffPayName(row.employee)+' · '+row.memo,
      select('kind','Settlement type',['Office expense settlement','Office cash returned'])+
      input('amount','Amount','','text','required inputmode="decimal"')+
      select('cash','Account for cash returned',options.cash)+input('date','Posting date',today(),'date','required')+
      input('memo','Expense receipt or cash return reference','','text','required'),async data=>{
        await command({...data,type:'payroll',employee:row.employee,advanceId:row.id,amount:cents(data.amount)});
        toast('Settlement recorded');
      });
  }
  if (verb==='plotMap') {
    const projects=Map.groupBy(active('inventory'),row=>row.values.project||'Unassigned project');
    return showDialog('Project plot map',[...projects].map(([project,rows])=>'<h3>'+html(project)+'</h3>'+
      active('verifiedMaps').filter(row=>isReviewed(row) && row.values.project.trim().toLowerCase()===project.trim().toLowerCase())
        .map(row=>'<p>'+actionLink(row.values.name,'details:verifiedMaps:'+row.id)+'</p>').join('')+
      '<div class="plot-map">'+rows.map(row=>'<button class="secondary" data-go="details:inventory:'+row.id+'">'+
        html(row.values.name)+' '+(plotHold(row)
          ?'<span data-hold-expires="'+plotHold(row).expiresAt+'">'+tag(plotStatus(row))+'</span>'
          :tag(plotStatus(row)))+'</button>').join('')+'</div>').join('')||
      '<p class="muted">Add inventory with a project name to create a map.</p>');
  }
  if (verb==='galleryPhoto') return formPanel('Add inventory photo','Photos are compressed on this device and saved for offline viewing.',
    input('name','Photo title','','text','required')+input('attachment','Photo','','file','accept="image/jpeg,image/png,image/webp" required'),
    async data=>{
      const patch={name:data.name,item:first,attachment:await readFile(data.attachment,true)};
      await command({type:'upsert',section:'documents',recordId:crypto.randomUUID(),baseVersion:0,patch});
      toast('Gallery photo saved');
    });
  if (verb==='templatePdf') return templateDialog(first);
  if (verb==='inventoryQr') {
    const row=active('inventory').find(item=>item.id===first);
    if (!row) throw new Error('Item unavailable');
    const {qrImage}=await import('./pdf.mjs');
    const image=await qrImage('CRM:inventory:'+row.id);
    return showDialog(row.values.name+' QR','<img class="qr-image" src="'+html(image)+'" alt="Inventory QR">'+
      '<div class="dialog-actions"><a class="secondary" href="'+html(image)+'" download="inventory-qr.png">Download QR</a></div>');
  }
  if (verb==='scan') return scanDialog();
  if (verb==='lateFee') {
    if(!confirm('Post configured fees to eligible overdue installments?')) return;
    await command({type:'lateFee',booking:first});closeDialog(true);render();return toast('Late fees posted');
  }
  if (verb==='decision') {
    if(!confirm(first==='approve'?'Approve and post this booking?':'Reject this booking request?')) return;
    await command({type:'decide',approval:second,approve:first==='approve'});
    render();return toast('Approval updated');
  }
  if (verb==='transferBooking') return formPanel('Transfer booking','Select the client who will take over this booking.',
    select('client','New client',choices('clients'),'','Choose client'),async data=>{
      await command({type:'transfer',booking:first,client:data.client});toast('Booking transferred');
    });
  if (verb==='expense') return formPanel('Record expense','Save an expense and post its finance voucher.',
    input('name','Expense description','','text','required')+input('category','Category','','text','required')+
    input('amount','Gross amount','','text','required inputmode="decimal"')+input('tax','Tax withheld','0')+
    select('account','Credit account',[...options.cash,['ap','Payables']])+select('supplier','Supplier',choices('suppliers'),'','If payable')+
    input('date','Posting date',today(),'date','required')+input('attachment','Attachment','','file',
      'accept="image/jpeg,image/png,image/webp,application/pdf"'),async data=>{
      await command({...data,type:'expense',amount:cents(data.amount),tax:cents(data.tax),attachment:await readFile(data.attachment,false)});
      toast('Expense posted');
    });
  if (verb==='expenseFile') {
    const row=workspace.expenses.find(item=>item.id===first);
    const {file,ext}=safeAttachment(row?.attachment);return download('expense-attachment.'+ext,file);
  }
  if (verb==='stockMove') return formPanel('Record stock movement','Enter a positive quantity to add stock or a negative quantity to remove stock.',
    select('item','Inventory item',choices('inventory'),'','Choose item')+
    input('quantity','Quantity change','','number','required step="1"')+input('date','Date',today(),'date','required')+
    input('memo','Reference'),async data=>{await command({...data,type:'stock',quantity:Number(data.quantity)});toast('Stock updated');});
  if (verb==='purchase') return formPanel('New purchase order','Receiving this order will increase stock and create a supplier payable.',
    select('supplier','Supplier',choices('suppliers'),'','Choose supplier')+select('item','Item',choices('inventory'),'','Choose item')+
    input('quantity','Quantity','','number','required min="1"')+input('unitCost','Unit cost','','text','required inputmode="decimal"')+
    input('date','Order date',today(),'date','required'),async data=>{
      await command({...data,type:'purchase',quantity:Number(data.quantity),unitCost:cents(data.unitCost)});toast('Purchase order created');
    });
  if (verb==='receivePurchase'||verb==='payPurchase') return formPanel(verb==='receivePurchase'?'Receive order':'Pay supplier',
    'This action posts a finance voucher.',input('date','Posting date',today(),'date','required')+
    (verb==='payPurchase'?input('amount','Payment amount','','text','required')+select('cash','Payment account',options.cash):''),
    async data=>{await command({...data,type:verb,purchase:first,amount:cents(data.amount)});toast('Purchase order updated');});
  if (verb==='payroll') return formPanel('Staff payment','Post a salary, commission, advance or recovery.',
    select('employee','Staff member',choices('staff'),payrollEmployee,'Choose staff member')+select('kind','Type',['Salary','Advance','Recovery','Commission','Office advance'])+
    input('deduction','Salary advance deduction','0','text','inputmode="decimal"')+
    input('memo','Payment reference or office advance purpose')+
    input('amount','Amount','','text','required inputmode="decimal"')+select('cash','Cash or bank account',options.cash)+
    input('date','Posting date',today(),'date','required'),async data=>{
      await command({...data,type:'payroll',amount:cents(data.amount),deduction:cents(data.deduction)});toast('Staff payment posted');
    });
  if (verb==='saveReport') return formPanel('Save report view','Preserve your selected financial report dates.',
    input('name','Report name','','text','required')+input('from','From date',reportFrom,'date')+
    input('to','Through date',reportTo,'date'),async data=>{await command({...data,type:'saveReport'});toast('Report view saved');});
  if (verb==='openReport') {
    const row=(workspace.reportViews?.[actor.id]??workspace.reportViews??[]).find(item=>item.id===first);
    if(!row) throw new Error('Report unavailable');
    reportFrom=row.from;reportTo=row.to;return navigation('finance');
  }
  if (verb==='newBooking') return bookingForm();
  if (verb==='bookingClient') {
    const form=one('form',modal);
    const draft=Object.fromEntries(new FormData(form));
    closeDialog(true);
    return recordForm('clients',undefined,{},id=>{
      bookingForm(id);
      for (const [field,value] of Object.entries(draft)) {
        if (field!=='client') one('form',modal).elements.namedItem(field).value=value;
      }
      dialogDirty=Object.entries(draft).some(([field,value])=>Boolean(value)&&['item','price','client'].includes(field));
    });
  }
  if (verb==='followupFor') {
    const lead=active('leads').find(row=>row.id===first);
    if (!lead||!available('leads')) throw new Error('Lead unavailable');
    return recordForm('followups',undefined,{lead:lead.id,due:today(),status:'Open'});
  }
  if (verb==='newReceipt'||verb==='receiptFor') return receiptForm(first);
  if (verb==='bookingDetail') return bookingDetails(first);
  if (verb==='cancelBooking') return formPanel('Cancel booking','Cancellation releases the item and posts the refund and unpaid commission reversal.',
    input('deduction','Retained deduction','0')+select('cash','Refund account',options.cash)+input('date','Posting date',today(),'date','required'),
    async data=>{await command({...data,type:'cancel',booking:first,deduction:cents(data.deduction)});toast('Booking cancelled');});
  if (verb==='commission') {
    const id=raw.split(':').slice(2).join(':');
    return formPanel(first==='approve'?'Approve commission':'Pay commission','This action posts a finance voucher.',
      input('date','Posting date',today(),'date','required')+(first==='pay'?input('amount','Payout amount','','text','required')+
      select('cash','Pay from',options.cash):''),async data=>{
      await command({...data,commission:id,type:first==='approve'?'approveCommission':'payout',amount:cents(data.amount)});
      toast('Commission updated');
    });
  }
  if (verb==='voucher') return voucherForm();
  if (verb==='voucherDetail') return voucherDetails(first);
  if (verb==='reverse') {
    const row=workspace.vouchers.find(voucher=>voucher.id===first);
    if (!row) throw new Error('Voucher unavailable');
    return formPanel('Reverse voucher','The original stays in the ledger.',input('date','Reversal date',today(),'date','required')+
      input('memo','Reason','','text','required'),async data=>{
      await command({...data,type:'voucher',kind:'Journal',reversalOf:first,
        lines:row.payload.lines.map(line=>({accountId:line.accountId,debit:line.credit,credit:line.debit}))});
      toast('Reversal posted');
    });
  }
  if (verb==='closePeriod') return formPanel('Close accounting period','Further postings are blocked for the selected month or year.',
    input('period','YYYY-MM or YYYY',today().slice(0,7),'text','required'),async data=>{
      await command({type:'close',period:data.period});
      toast('Period closed');
    });
  if (verb==='account') return formPanel('New account','Add an account to the chart of accounts.',
    input('name','Account name','','text','required')+select('kind','Account type',['Asset','Liability','Income','Expense','Equity']),
    async data=>{await command({...data,type:'account'});toast('Account added');});
  if (verb==='ledger') return ledgerDetail(first);
  if (verb==='staffLogin') return staffLogin(first);
  if (verb==='staffPayments') {
    if(!available('payroll')) throw new Error('Staff reports are unavailable.');
    payrollEmployee=first;
    return navigation('payroll');
  }
  if (verb==='member') return memberForm(first?decodeURIComponent(first):'',second,third,decodeURIComponent(fourth || ''),decodeURIComponent(fifth || ''));
  if (verb==='membersList') return membersDialog();
  if (verb==='mainChatSignup') {
    const companyId=workspace.companyId;
    const state=await api('mainChatSignup',{companyId});
    return formPanel('Main-link signup','When enabled, anyone who opens the normal app link can verify email and join this office as Chat Only. Review their access in Manage members.',
      select('enabled','Main-link signup',[['off','Off'],['on','On']],state.enabled?'on':'off'),
      async data=>{
        const next=await api('mainChatSignup',{companyId,enabled:data.enabled==='on'});
        toast(next.enabled?'Main-link signup is enabled':'Main-link signup is off');
      });
  }
  if (verb==='chatSignupLink') return showDialog('Staff signup link',
    '<p>Share this private link with your hires. Verified accounts start with Chat Only access. The link expires after seven days or 20 new accounts.</p>'+
    button('Generate or replace link','generateChatSignupLink',true)+button('Disable signup link','revokeChatSignupLink'));
  if (verb==='generateChatSignupLink') {
    const result=await api('chatSignupLink',{companyId:workspace.companyId});
    const link=new URL(location.pathname,location.origin);
    link.searchParams.set('officeJoin',result.signupKey);
    return showDialog('Private staff signup link','<p>Send this link to staff you want in this office.</p>'+
      '<label>Signup link<input readonly value="'+html(link.href)+'"></label>');
  }
  if (verb==='revokeChatSignupLink') {
    await api('chatSignupLink',{companyId:workspace.companyId,revoke:true});
    closeDialog(true);
    return toast('Staff signup link disabled.');
  }
  if (verb==='billingPayment') return formPanel('Submit manual payment','Enter the payment reference and attach proof.',
    select('plan','Requested plan',['Basic','Pro','Enterprise'])+select('method','Payment method',['JazzCash','Easypaisa','Bank transfer'])+
    input('reference','Payment reference','','text','required')+input('proof','Screenshot or PDF','','file',
      'accept="application/pdf,image/png,image/jpeg,image/webp" required'),async data=>{
      await command({...data,type:'billingRequest',proof:await readFile(data.proof,data.proof?.type?.startsWith('image/'))});
      toast('Payment submitted for review');
    });
  if (verb==='createOffice' && session?.superAdmin) return formPanel('Create private office',
    'The assigned owner can sign in and invite users to this office.',
    input('name','Office name','','text','required maxlength="100"')+
    input('ownerEmail','Office owner email','','email','required'),async data=>{
      await api('createWorkspace',data);
      toast('Office created');
      await action('loadPlatform');
    });
  if (verb==='loadPlatform') {
    superRows=await api('superList');
    render();
    return;
  }
  if (verb==='platformTenant') {
    const row=superRows?.find(item=>item.id===first);
    if (!row) throw new Error('Tenant unavailable');
    return formPanel(row.name,'Current plan: '+row.subscription.plan+
      (row.subscription.request?' · Payment reference: '+row.subscription.request.reference:''), 
      select('plan','Activate plan',['Basic','Pro','Enterprise'],row.subscription.request?.plan??'Pro')+
      input('days','Days','30','number','required min="1" max="3660"')+
      (row.subscription.request?.proof?'<div>'+button('View payment proof','proof:'+row.id)+'</div>':'')+
      (row.tickets?.length?'<div class="wide"><h3>Support tickets</h3>'+row.tickets.map(ticket=>
        '<p><b>'+html(ticket.name)+'</b><br>'+html(ticket.notes)+'</p>').join('')+'</div>':''),async data=>{
      await api('activate',{companyId:first,plan:data.plan,days:Number(data.days)});
      superRows=await api('superList');
      toast('Subscription activated');
    });
  }
  if (verb==='proof') {
    const proof=superRows?.find(item=>item.id===first)?.subscription.request?.proof;
    const {file,ext}=safeAttachment(proof);
    return download('payment-proof.'+ext,file);
  }
  if (verb==='devices') {
    const rows=await api('devices');
    return showDialog('Signed-in devices',sections(rows,['Signed in','Expires',''],row=>tr(html(displayDate(row.createdAt)),
      html(displayDate(row.until)),actionLink('Revoke session','revoke:'+row.id))));
  }
  if (verb==='revoke') {
    await api('revoke',{sessionId:first});
    toast('Remote session revoked');
    return action('devices');
  }
  if (verb==='backup') {
    await api('backup',{companyId:workspace.companyId});
    return toast('Drive backup created');
  }
  if (verb==='backups') {
    const rows=await api('backups',{companyId:workspace.companyId});
    return showDialog('Drive backups',sections(rows,['Backup','Created',''],row=>tr(html(row.name),html(displayDate(row.createdTime)),
      actionLink('Restore','restoreBackup:'+row.id))));
  }
  if (verb==='restoreBackup') {
    if (saved.queue.length) throw new Error('Sync queued changes before a backup restore');
    if (!confirm('Restore this backup? A copy of the current workspace will be kept.')) return;
    await api('restoreBackup',{companyId:workspace.companyId,backupId:first});
    closeDialog(true);
    await sync(true);
    return toast('Backup restored');
  }
  if (verb==='testEmail') {
    await api('testEmail',{companyId:workspace.companyId});
    return toast('Test email sent');
  }
  if (verb==='storage') {
    const estimate=await navigator.storage.estimate();
    const used=Math.ceil((estimate.usage||0)/1024/1024),capacity=Math.floor((estimate.quota||0)/1024/1024);
    const persistent=await navigator.storage.persist?.();
    return showDialog('This device’s storage',list([['Used',used+' MB'],['Browser allocation',capacity+' MB'],
      ['Persistent storage',persistent?'Granted':'Browser managed'],['Space check',capacity&&used/capacity>.8?'Space is low':'Available']]));
  }
  if (verb==='setPassword') return formPanel('Set sign-in password','Verify by email or Google before changing your sign-in password.',
    input('password','New password','','password','required minlength="12" autocomplete="new-password"'),async data=>{
      await api('setPassword',{password:data.password});
      toast('Sign-in password saved');
    });
  if (verb==='exportTheme') return download('workspace-theme.json',new Blob([JSON.stringify(currentTheme(),null,2)],{type:'application/json'}));
  if (verb==='resetTheme') {
    themePreview=null;
    await command({type:'theme',theme:{}});
    return render();
  }
  if (verb==='search') return searchDialog();
  if (verb==='calendar') return calendarDialog();
  if (verb==='notifications') return showDialog('Notifications',
    ((actor.role==='Owner'||canOpenStaffChat())?button('Phone notifications','phoneNotifications',true):'')+alertsTable(upcoming(true)));
  if (verb==='phoneNotifications') return phoneNotifications();
  if (verb==='phoneDisplayTest') {
    if (!('Notification' in window)) throw new Error('This browser cannot display notifications.');
    const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
    if(permission!=='granted') throw new Error('Allow Asaas notifications in your phone settings.');
    const registration=await navigator.serviceWorker.getRegistration();
    if (!registration?.active) throw new Error('Reopen Asaas online before testing notifications.');
    await registration.showNotification('Asaas · Phone display test',{
      body:'Your phone can display Asaas notifications. Remote alerts need the push sender.',
      icon:'./icon-192.png',tag:'asaas-display-test',data:{kind:'test'}
    });
    return toast('Phone display test shown');
  }
  if (verb==='phonePushTest'||verb==='phonePushRemove') {
    await api(verb,{companyId:workspace.companyId,deviceId:saved.deviceId});
    if (verb==='phonePushRemove') {
      const registration=await navigator.serviceWorker.getRegistration();
      const subscription=await registration?.pushManager.getSubscription();
      if(subscription) await subscription.unsubscribe();
      closeDialog(true);
    }
    return toast(verb==='phonePushTest'?'Push sender accepted the test. Check this phone for the alert.':'Phone notifications disabled');
  }
  if (verb==='dialogClose') return closeDialog();
  if (verb==='back') {
    if (historyReady && history.state?.section!=='dashboard' && history.length>1) history.back();
    else navigation('dashboard',true);
    return;
  }
  if (verb==='sync') {
    if (onlineError.includes('Sign in again')) return action('reconnect');
    await sync(true);
    return statusView();
  }
  if (verb==='togglePipeline') {pipeline=!pipeline;return render();}
  if (verb==='more') {limit+=50;return render({preserve:true});}
  if (verb==='lock') return scheduleLock();
  if (verb==='clearDashboardDates') {dashboardFrom='';dashboardTo='';return render({preserve:true});}
  if (verb==='leadConnection') {
    if(!available('connections')) throw new Error('Connection permission denied');
    const result=await api('leadConnection',{companyId:workspace.companyId,source:first,change:second});
    const payload=JSON.stringify({action:'receiveLead',companyId:workspace.companyId,intakeKey:result.intakeKey||'YOUR_KEY',
      eventId:'unique-provider-event-id',source:first,name:'Customer name',phone:'',email:''},null,2);
    return showDialog(first+' connection','<p>'+ (result.enabled?'Connection enabled.':'Connection disabled.')+
      '</p><p>Send a JSON POST to the Apps Script URL. Keep the connection key private. Creating a fresh key disables the previous key.</p>'+
      '<label>Apps Script URL<input readonly value="'+html(API_URL)+'"></label><label>JSON body<textarea readonly>'+html(payload)+'</textarea></label>'+
      '<div class="dialog-actions">'+button('Create / rotate key','leadConnection:'+first+':rotate',true)+
      (result.enabled?button('Disable key','leadConnection:'+first+':disable'):'')+'</div>');
  }
  if (verb==='assignClientChat') {
    const client=active('clients').find(row=>row.id===first);
    if (!client || !['Owner','Admin'].includes(actor.role)) throw new Error('Client unavailable');
    const companyId=workspace.companyId;
    const current=await api('staffChatClientAssignment',{companyId,clientId:first});
    return formPanel('Assign / transfer chat','The new staff member starts with new messages. The client and office reviewers keep their history.',
      select('target','Staff member',current.staff.map(user=>[user.id,user.name]),current.current,'Select staff')+
      '<div class="wide">'+sections(current.history,['When','Previous','Assigned to','Changed by'],row=>tr(
        html(displayDate(row.at)),html(row.from),html(row.to),html(row.by)))+'</div>',async data=>{
      await api('staffChatClientAssignment',{companyId,clientId:first,target:data.target,version:current.version});
      toast('Client chat assignment saved');
    },{afterSave:()=>clientProfile(client)});
  }
  if (verb==='shareClientPlot' && ['Owner','Admin'].includes(actor.role)) {
    const companyId=workspace.companyId;
    const assignment=await api('staffChatClientAssignment',{companyId,clientId:first});
    if (!assignment.threadId || !assignment.current) throw new Error('Assign this client chat before sharing a plot');
    return formPanel('Share selected plot','Only the selected plot name, project, location, size and price are sent to this client chat.',
      select('plotId','Plot',choices('inventory'),'','Select plot'),async data=>{
      await api('staffChatSharePlot',{companyId,peer:assignment.threadId,version:assignment.version,
        plotId:data.plotId,messageId:crypto.randomUUID()});
      toast('Plot shared in client chat');
    },{label:'Share plot'});
  }
  if (verb==='officeOverview' && ['Owner','Admin'].includes(actor.role)) {
    const rows=await api('officeOverview');
    return showDialog('Office overview','<p class="muted">Visits and bookings are for this month. Replies and overdue follow-ups show current workload.</p>'+
      sections(rows,['Office','Client chats awaiting reply','Overdue follow-ups','Completed visits','Bookings'],row=>tr(
        html(row.name),html(row.pending),html(row.overdue),html(row.visits),html(row.bookings))));
  }
  if (verb==='staffWorkReport') {
    const rows=await api('staffChatWorkReport',{companyId:workspace.companyId});
    return showDialog('Staff Work Report','<p class="muted">Chat figures cover current assignments. Visits and bookings cover this month and are counted for the staff who recorded them.</p>'+
      sections(rows,['Staff','Assigned','Chats replied','Client waiting','Overdue follow-ups','Completed visits','Bookings'],row=>tr(
        html(row.name),html(row.assigned),html(row.replied),html(row.waiting),html(row.overdue),html(row.visits),html(row.bookings))));
  }
  if (verb==='clientTab') {
    const row=active('clients').find(entry=>entry.id===first);
    if (!row || !available('clients')) throw new Error('Client unavailable');
    return clientProfile(row,second);
  }
  if (verb==='dashboardList') {
    if (!available(first)) throw new Error('Record permission denied');
    const stats=totals();
    if (first==='enquiries') return showDialog('Unanswered enquiries',
      sections(active('enquiries').filter(isUnansweredEnquiry),['Contact','Source'],row=>
        tr(actionLink(row.values.name,'details:enquiries:'+row.id),html(row.values.source))));
    if (first==='followups') return showDialog('Due follow-ups',
      followupCards(active('followups').filter(row=>['Today','Overdue'].includes(followupTiming(row)))));
    if (first==='booking') {
      const rows=second==='current'?workspace.bookings.filter(entry=>bookingBalance(entry)>0):stats.bookings;
      return showDialog(second==='current'?'Current outstanding':'Bookings in this date range',
        sections(rows,['Client','Property','Date','Balance'],entry=>tr(actionLink(clientLabel(entry.client),'bookingDetail:'+entry.id),html(info('inventory',entry.item)),html(entry.date),html(amount(bookingBalance(entry))))));
    }
    if (first==='payments') return showDialog(second==='today'?'Today’s receipts':'Receipts in this date range',sections(second==='today'?workspace.payments.filter(row=>row.date===today()):stats.receipts,['Client','Date','Amount'],entry=>{
      const booking=workspace.bookings.find(item=>item.id===entry.booking);
      return tr(actionLink(clientLabel(booking?.client),'bookingDetail:'+entry.booking),html(entry.date),html(amount(entry.amount)));
    }));
    if (first==='leads') return showDialog('Leads in this date range',peopleCards('leads',stats.leads));
    if (first==='inventory') return showDialog((second || 'Available')+' properties',inventoryCards(active('inventory').filter(row=>plotStatus(row)===(second || 'Available'))));
  }
  if (verb==='followupDone') {
    const row=active('followups').find(item=>item.id===first);
    if (!row || !permitted(actor,'followups','edit')) throw new Error('Follow-up unavailable');
    await command({type:'upsert',section:'followups',recordId:row.id,baseVersion:row.version,patch:{status:'Done'}});
    closeDialog(true);
    render({preserve:true});
    return toast('Follow-up completed');
  }
  if (verb==='followupFilter') {
    if (['All','Today','Upcoming','Overdue'].includes(first)) followupView=first;
    return render({preserve:true});
  }
  if ((verb==='recordView'||verb==='dialogRecordView') && ['catalog','list'].includes(first)) {
    const dialog=verb==='dialogRecordView';
    const section=dialog?'recordDialog':route;
    sessionRecordViews.set(section,first);
    saveRecordView(section,first);
    if (!dialog && route!=='staffChat') {
      if (route==='leads') pipeline=false;
      render({preserve:true});
      one('.record-view-switch [aria-pressed="true"]',app)?.focus({preventScroll:true});
      return;
    }
    const scope=dialog?modal:one('#main');
    applyRecordView(scope,first);
    for (const control of scope.querySelectorAll('.record-view-switch button')) {
      control.setAttribute('aria-pressed',String(control.dataset.go===verb+':'+first));
    }
    return;
  }
  if (verb==='allSections') {
    const sections=Object.entries(groups).map(([group,[label,pages]])=>{
      const items=(group==='dashboard'?['dashboard']:pages).filter(available);
      return items.length?'<details class="menu-section"'+
        (matchMedia('(max-width:760px)').matches?' name="navigation-group"':' open')+'><summary>'+svg(group)+'<span>'+html(label)+'</span></summary>'+
        '<div class="menu-links">'+items.map(id=>button(id==='dashboard'?'Overview':title(id),id)).join('')+'</div></details>':'';
    }).join('');
    const opened=showDialog('All sections','<div class="all-sections">'+sections+
      (available('platform')?button('Platform admin','platform'):'')+button('Lock workspace','lock')+button('Sign out','logout')+'</div>');
    if (opened) modal.classList.add('nav-sheet');
    return;
  }
  if (verb==='menu') return one('.shell')?.classList.toggle('drawer-open');
  if (verb==='update') {
    if (dialogDirty || writing || syncRunning) return toast('Finish your current changes before updating.');
    return updateWorker?.postMessage('activate-version');
  }
  if (verb==='install') return requestInstall();
  if (verb==='logout') {
    const oldSession = session;
    const companyId = workspace.companyId;
    const deviceId = saved.deviceId;
    const current = versionCounter;
    await pendingSave;
    while (writing && current === versionCounter) await new Promise(resolve=>setTimeout(resolve,20));
    if (current !== versionCounter || !key) return;
    try {localStorage.removeItem(quickPinAccount);} catch {}
    scheduleLock();
    if (navigator.onLine) void api('logout',{companyId,deviceId},oldSession?.token).catch(()=>{});
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistration().then(async registration=>{
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
    }).catch(()=>{});
    return;
  }
  if (verb==='reconnect') {
    resumeRequested=true;
    return authView('signin');
  }
  if (verb==='platform'&&session?.superAdmin) {
    navigation(verb);
    if (!superRows) await action('loadPlatform');
    return;
  }
  if (Object.hasOwn(labels,verb)||Object.hasOwn(modules,verb)||verb==='dashboard') return navigation(verb);
}

function installControl() {
  return isStandaloneApp() ? '' : '<button class="install-corner" type="button" data-go="install" aria-label="Install Asaas">'+
    svg('download')+'<span>Install App</span></button>';
}

function authView(mode,message='',notice='') {
  deviceUnlockAttempt?.abort();
  deviceUnlockAttempt=undefined;
  stopOfficeVoice();
  staffChat?.reset();
  themeApply({});
  if (mode==='deviceFirst') {
    app.innerHTML='<main id="main" class="auth"><section class="auth-card"><div class="auth-brand">'+
      '<img alt="" src="'+appIcon+'"><div><b>'+html(appName)+'</b></div></div>'+
      '<div class="auth-content"><h1>Unlock Asaas</h1>'+
      '<button class="primary" type="button" data-go="deviceUnlock">Unlock with Face ID or fingerprint</button>'+
      '<button class="text-button" type="button" data-go="accountLogin">Use email and password</button>'+
      '</div></section></main>';
    return;
  }
  const signedOut = mode === 'signin';
  const recovering = signedOut && resetPasswordMode;
  const inputs = mode==='quickPin' ?
    input('pin','6-digit device PIN','','password','required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="off"') :
    mode === 'choose' || mode === 'retryWorkspace' ?
    select('company','Workspace',workspaceChoices.map(row=>[row.id,row.name]),workspaceChoices[0]?.id || '') :
    mode === 'resetPassword' ?
      (signupMode ? input('fullName','Full name','','text','required maxlength="100" autocomplete="name"')+
        input('dob','Date of birth','','date','required autocomplete="bday"') : '')+
      input('password','New password','','password','required minlength="12" autocomplete="new-password"') :
    input('email','Gmail address',authEmail,'email','required autocomplete="username"'+(recovering && emailRequested?' readonly':''))+
      (recovering ? (emailRequested?input('code','6-digit email code','','text','required pattern="[0-9]{6}" inputmode="numeric" autocomplete="one-time-code"'):'') :
        input('password','Password','','password','required minlength="12" autocomplete="current-password"'));
  const primary = mode==='quickPin' ? 'Unlock workspace' : mode==='retryWorkspace' ? 'Retry opening workspace' : mode==='choose' ? 'Continue' : mode==='resetPassword' ? 'Save password and log in' :
    recovering ? (emailRequested ? 'Verify code' : 'Email me a code') : 'Log in';
  const title = mode==='quickPin' ? 'Unlock Asaas' : mode==='retryWorkspace' ? 'Open workspace' : mode==='choose' ? 'Choose a workspace' : mode==='resetPassword' ? 'Set your password' :
    recovering ? (signupMode ? 'Create account' : 'Verify your email') : 'Welcome back';
  app.innerHTML='<main id="main" class="auth"><section class="auth-card"><div class="auth-brand">'+
    installControl()+'<img alt="" src="'+appIcon+'"><div><b>'+html(appName)+'</b></div></div>'+
    '<div class="auth-content"><h1>'+title+'</h1>'+
    '<form id="auth-form" data-mode="'+mode+'">'+inputs+
    '<p class="form-error" id="auth-error" role="alert" '+(message?'':'hidden')+'>'+html(message)+'</p>'+
    '<p id="auth-notice" class="muted" role="status" '+(notice?'':'hidden')+'>'+html(notice)+'</p>'+
    '<button class="primary" type="submit">'+primary+'</button>'+
    (recovering&&emailRequested?'<button class="text-button" type="button" id="resend-email-code">Resend code</button>'+
      '<button class="text-button" type="button" id="change-email">Change email</button>':'')+'</form>'+
    (signedOut&&!recovering?'<div class="auth-account-actions">'+
      '<button class="text-button" type="button" id="create-account">Create account</button>'+
      '<button class="text-button" type="button" id="forgot-password">Forgot password?</button></div>':'')+
    (deviceUnlockEnabled && ['signin','quickPin'].includes(mode) && !resetPasswordMode ? '<button class="secondary" type="button" data-go="deviceUnlock">Unlock with Face ID or fingerprint</button>' : '')+
    (mode==='quickPin'?'<button class="text-button" type="button" data-go="accountLogin">Use email and password</button>':'')+
    (recovering || mode==='resetPassword' || mode==='retryWorkspace'?'<button class="text-button" type="button" data-go="accountLogin">Back to login</button>':'')+
    '</div></section></main>';

}
function authError(message) {
  const target=one('#auth-error');
  if (target) {target.textContent=message;target.hidden=false;}
}
async function requestAuthEmail(form) {
  const signupKey=signupMode ? new URL(location.href).searchParams.get('officeJoin') : null;
  const isSignup=signupMode;
  let result;
  try {
    result=await api('startEmail',{email:authEmail,signup:isSignup,...(signupKey?{signupKey}:{})},null);
  } catch (error) {
    if (error.name!=='TimeoutError') throw error;
    if (form.isConnected) {
      emailRequested=true;
      authView('signin','','The server took too long to confirm. If the code arrives in Gmail or Spam, enter it here. Otherwise, use Resend code.');
    }
    return;
  }
  if (!form.isConnected) return;
  if (isSignup && result?.emailAccepted!==true) {
    throw new Error('The server did not confirm the signup email. Ask the office owner to check the Apps Script deployment.');
  }
  emailRequested=true;
  authView('signin','',isSignup
    ? 'Code requested. Check Gmail and Spam. You can request a new code after 90 seconds.'
    : 'If this email can sign in, check your inbox for a code.');
}

async function signedIn(result,initialWorkspace) {
  session=result;
  workspaceChoices=result.workspaces;
  if (!workspaceChoices.length) {
    session = null;
    throw new Error('Ask your company owner to add this email to a workspace.');
  }
  if (resetPasswordMode) return authView('resetPassword');
  if (workspaceChoices.length===1) return enroll(workspaceChoices[0].id,initialWorkspace);
  authView('choose');
}

async function enroll(id,initialWorkspace) {
  if (!workspaceChoices.some(choice=>choice.id===id) || !loginPassword) throw new Error('Choose a workspace and log in again.');
  const form=one('#auth-form');
  const verified = session;
  selectPasswordVault(verified.email,id);
  const vault = await getVault();
  let previous, nextKey;
  let keepPrevious = false;
  if (vault) {
    try {({data:previous,key:nextKey}=await unlock(loginPassword,vault));}
    catch {keepPrevious = true;}
    if (previous && (previous.actor.email!==verified.email || previous.base.companyId!==id)) throw new Error('Saved workspace identity changed.');
  }
  if (form && !form.isConnected) return;
  const deviceId=previous?.deviceId || crypto.randomUUID();
  const nextSalt=(!keepPrevious && vault?.salt) || crypto.getRandomValues(new Uint8Array(16));
  const cached=previous && !previous.revoked && typeof previous.access==='string' &&
    Number.isSafeInteger(previous.base.revision) && previous.base.revision>=0 ? previous : null;
  const load=(revision,access)=>api('sync',{companyId:id,deviceId,revision,access,commands:[]},verified.token);
  const preload=initialWorkspace?.companyId===id ? initialWorkspace.snapshot : null;
  const reusable=preload?.workspace || (cached && initialWorkspace?.revision===cached.base.revision &&
    initialWorkspace.access===cached.access && preload?.actor?.id===cached.actor.id && preload.access===cached.access);
  let [result, derivedKey]=await Promise.all([
    reusable ? preload : load(cached?.base.revision ?? -1,cached?.access),
    nextKey || makeKey(loginPassword,nextSalt)
  ]);
  if (!result.workspace && (!cached || result.actor?.id!==cached.actor.id || result.access!==cached.access)) {
    result=await load(-1);
    if (!result.workspace) throw new Error('Workspace could not be loaded');
  }
  const base=result.workspace ?? cached.base;
  const local={...previous,base,actor:result.actor,access:result.access,session:verified,deviceId,
    queue:previous?.queue || [],staffChatOutbox:previous?.staffChatOutbox || [],failures:previous?.failures || [],
    revoked:false,leaseUntil:result.serverAt+7*86400000};
  if (form && !form.isConnected) return;
  const nextGeneration=await seal(derivedKey,nextSalt,local,vault?.generation,undefined,keepPrevious);
  if (form && !form.isConnected) return;
  salt=nextSalt;key=derivedKey;generation=nextGeneration;saved=local;
  deviceUnlockEnabled=Boolean(!keepPrevious && vault?.biometric);
  try {
    if (!keepPrevious && (vault?.fastPin || vault?.biometric)) {
      localStorage.setItem(quickPinAccount,JSON.stringify([verified.email,id]));
    } else {
      localStorage.removeItem(quickPinAccount);
    }
  } catch { /* Device shortcuts depend on browser storage. */ }
  rememberLoginWorkspace(local);
  loginPassword=undefined;
  enter({fresh:true});
}

const quickPinAccount='asaas-quick-pin-account';
async function initialize(offerPin=true) {
  resumeRequested=false;
  signupMode=false;
  resetPasswordMode=false;
  emailRequested=false;
  loginPassword=undefined;
  lockQueued=false;
  if (offerPin) {
    try {
      const account=JSON.parse(localStorage.getItem(quickPinAccount));
      if (Array.isArray(account) && account.length===2 && account.every(value=>typeof value==='string')) {
        selectPasswordVault(...account);
        const vault=await getVault();
        deviceUnlockEnabled=Boolean(vault?.biometric);
        if (vault?.biometric && !key && canUseDeviceUnlock()) {
          authEmail=account[0];
          authView('deviceFirst');
          const button=one('[data-go="deviceUnlock"]');
          if (button) void useDeviceUnlock(button,true);
          return;
        }
        if (vault?.fastPin && !key) return authView('quickPin');
      }
    } catch {}
  }
  if(!key) {deviceUnlockEnabled=false;authView('signin');}
}

function reopenVault(vault,output) {
  salt=vault.salt;
  generation=vault.generation;
  key=output.key;
  saved=output.data;
  deviceUnlockEnabled=Boolean(vault.biometric);
  pinTries=0;
  nextPin=0;
  enter();
}

async function useDeviceUnlock(button,automatic=false) {
  if (!button.isConnected || deviceUnlockAttempt) return;
  const attempt=new AbortController();
  deviceUnlockAttempt=attempt;
  const isCurrent=()=>button.isConnected && deviceUnlockAttempt===attempt && !attempt.signal.aborted;
  button.disabled=true;
  const card=button.closest('.auth-card');
  card?.classList.add('auth-verifying');
  const label=button.textContent;
  button.textContent='Waiting for device verification…';
  try {
    const vault=await getVault();
    if (!isCurrent()) return;
    const output=await unlockWithDevice(vault,attempt.signal);
    if (!isCurrent()) return;
    const latestVault=await getVault();
    if (!isCurrent()) return;
    if (latestVault?.generation!==vault.generation) throw new Error('The saved workspace changed. Try again.');
    if (output.data.revoked || !output.data.session?.until ||
        Math.min(output.data.session.until,output.data.leaseUntil)<=Date.now()) {
      await initialize(false);
      return authError('Your session expired. Sign in with your account password.');
    }
    reopenVault(vault,output);
  } catch (error) {
    if (!isCurrent()) return;
    if (automatic || !one('#auth-error')) {
      authView('signin','Device unlock was unavailable. Enter your account password or retry device unlock.');
    } else {
      authError(error.name==='NotAllowedError'?'Device verification was cancelled. Try again or use your CRM PIN.':errorText(error));
    }
  } finally {
    if (deviceUnlockAttempt===attempt) deviceUnlockAttempt=undefined;
    button.disabled=false;
    button.textContent=label;
    card?.classList.remove('auth-verifying');
  }
}

function enter({fresh=false}={}) {
  surveyFilters={project:'',category:'',size:'',terms:'',from:'',to:''};surveyDetailLimit=50;
  actor=saved.actor;
  session=saved.session;
  onlineError='';nextRetry=0;retryDelay=1000;
  openedAt=Date.now();
  activityAt=Date.now();
  project();
  if (saved.revoked) {
    route='health';
    onlineError='Workspace access denied';
  } else {
    route=location.hash.slice(1)||'dashboard';
    if (!available(route)) route=saved?.revoked?'health':chatOnly()?'staffChat':'dashboard';
  }
  if (route!=='dashboard'&&!historyReady) {
    const launch=route;
    history.replaceState({section:'dashboard'},'',location.pathname);
    history.pushState({section:launch},'','#'+launch);
  }
  historyReady=true;
  route=route||'dashboard';
  history.replaceState({section:route},'',route==='dashboard'?location.pathname:'#'+route);
  render();
  if (!saved.revoked) {
    const greeting='Welcome back, '+displayName()+'.';
    toast(greeting);
    if (officeVoiceSettings().welcome!==false) playWelcomeVoice(greeting);
  }
  if (navigator.onLine && (!fresh || saved.queue.length)) void sync(true);
}

document.addEventListener('submit',async event=>{
  const form=event.target;
  if (!['auth-form','company-form','design-form','alert-form','report-filter','dashboard-filter'].includes(form.id)) return;
  event.preventDefault();
  const submit=one('button[type=submit],button.primary',form);
  if (submit?.disabled) return;
  const originalLabel=submit?.textContent;
  if (submit) submit.disabled=true;
  const data=Object.fromEntries(new FormData(form));
  try {
    if (form.id==='dashboard-filter') {
      if(data.from&&data.to&&data.from>data.to) throw new Error('From date must be before or equal to To date');
      dashboardFrom=data.from;dashboardTo=data.to;render({preserve:true});return;
    }
    if (form.id==='report-filter') {
      if(data.from&&data.to&&data.from>data.to) throw new Error('Choose a valid date range');
      reportFrom=data.from;reportTo=data.to;render();return;
    }
    if (form.id==='design-form') {
      themePreview=null;
      await command({type:'theme',theme:data});
      render();
      return toast('Design saved');
    }
    if (form.id==='company-form') {
      const existing=workspace.settings.commissionRule;
      const rule={
        trigger:{type:data.commissionTrigger,...(data.commissionTrigger==='threshold'?{rate:cents(data.commissionThreshold)}:{})},
        dealer:data.commissionMode==='existing'?existing.dealer:data.commissionMode==='fixed'?
          {type:'fixed',amount:cents(data.commissionAmount)}:{type:'percentage',rate:cents(data.commissionRate)},
        levels:existing?.levels??[]
      };
      await command({type:'settings',name:data.name,currency:data.currency,discountThreshold:Number(data.discountThreshold),commissionRule:rule,lateFee:{amount:cents(data.lateFee),days:Number(data.lateDays)},logoVisible:data.logoVisible!=='no',...(data.logo?.size?{logo:await readFile(data.logo,true)}:data.removeLogo==='yes'?{logo:''}:{})});
      render();return toast('Company settings saved');
    }
    if (form.id==='alert-form') {
      await command({type:'settings',name:workspace.name,currency:workspace.currency,discountThreshold:workspace.settings.discountThreshold,
        alerts:{enabled:data.enabled==='yes',body:data.body,newLead:data.newLead==='yes',plotMatches:data.plotMatches==='yes',newFollowup:data.newFollowup==='yes',ownerFollowupDue:data.ownerFollowupDue==='yes'}});
      render();return toast('Alert settings saved');
    }
    if (form.dataset.mode==='quickPin') {
      if (Date.now()<nextPin) throw new Error('Too many tries. Wait a minute or use your account password.');
      const vault=await getVault();
      let output;
      try {output=await unlockWithQuickPin(data.pin,vault);}
      catch (error) {
        if (++pinTries>=5) {nextPin=Date.now()+60000;pinTries=0;}
        throw error;
      }
      if (!form.isConnected || (await getVault())?.generation!==vault.generation) return;
      if (output.data.revoked || !output.data.session?.until ||
          Math.min(output.data.session.until,output.data.leaseUntil)<=Date.now()) {
        await initialize(false);
        return authError('Your session expired. Sign in with your account password.');
      }
      return reopenVault(vault,output);
    }
    if (form.dataset.mode==='signin') {
      authEmail=data.email.trim().toLowerCase();
      if (resetPasswordMode) {
        if (emailRequested) {
          const verified=await api('verifyEmail',{email:authEmail,code:data.code},null);
          if (!form.isConnected) return;
          if (verified.existingPassword) {
            signupMode=false;resetPasswordMode=false;emailRequested=false;
            return authView('signin','Sign in with your existing password.');
          }
          await signedIn(verified);
        }
        else {
          if (submit) submit.textContent='Requesting code…';
          await requestAuthEmail(form);
        }
        return;
      }
      if (submit) submit.textContent='Checking password…';
      const {initialWorkspace,...account}=await api('password',{email:authEmail,password:data.password,
        openWorkspace:true,workspaceHint:loginWorkspaceHint()},null);
      if (!form.isConnected) return;
      loginPassword = data.password;
      if (submit) submit.textContent='Opening workspace…';
      await signedIn(account,initialWorkspace);
    } else if (form.dataset.mode==='resetPassword') {
      const profile = signupMode ? {fullName:data.fullName,dob:data.dob} : undefined;
      const completed=await api('setPassword',{password:data.password,profile});
      if (!form.isConnected) return;
      if (completed?.until) session={...session,until:completed.until};
      signupMode=false;resetPasswordMode=false;emailRequested=false;
      const cleanUrl=new URL(location.href);
      if (cleanUrl.searchParams.has('officeJoin')) {
        cleanUrl.searchParams.delete('officeJoin');
        history.replaceState(history.state,'',cleanUrl);
      }
      loginPassword=data.password;
      const oneWorkspace=workspaceChoices.length===1;
      authView('retryWorkspace','','Password saved. Open your workspace to continue.');
      if (oneWorkspace) {
        const retryForm=one('#auth-form');
        const retryButton=one('button[type=submit]',retryForm);
        retryButton.disabled=true;
        retryButton.textContent='Opening workspace…';
        try {await enroll(workspaceChoices[0].id);}
        catch (error) {if (retryForm.isConnected) authError(errorText(error));}
        finally {
          retryButton.disabled=false;
          retryButton.textContent='Retry opening workspace';
        }
      }
    } else if (form.dataset.mode==='choose' || form.dataset.mode==='retryWorkspace') {
      if (submit) submit.textContent='Opening workspace…';
      await enroll(data.company);
    }
  } catch (error) {
    if (form.id==='auth-form') {
      if (form.isConnected) authError(errorText(error));
    } else toast(errorText(error));
  } finally {
    if (submit) {submit.disabled=false;submit.textContent=originalLabel;}
  }
});

document.addEventListener('click',event=>{
  const target=event.target.closest('[data-go],#change-email,#cancel-reconnect,#password-mode,#forgot-password,#create-account,#staff-code-mode,#resend-email-code');
  if (!target) return;
  if (target.id==='staff-code-mode') {
    authEmail=one('[name=email]')?.value ?? authEmail;
    staffCodeMode=!staffCodeMode;
    resetPasswordMode=passwordMode=emailRequested=false;
    authView('signin');return;
  }
  const fromInvite=new URL(location.href).searchParams.has('officeJoin');
  if (target.id==='create-account' && !fromInvite) {
    target.disabled=true;
    void import('./public-chat.mjs').then(({openPublicChat})=>{
      if (target.isConnected) openPublicChat(app,{api,createAccount:true,exit:()=>void initialize(false),
        officeSignup:email=>{
          authEmail=email;
          signupMode=true;resetPasswordMode=true;passwordMode=false;emailRequested=false;
          authView('signin');
        }
      });
    }).catch(error=>{if(target.isConnected)authError(errorText(error));})
      .finally(()=>{target.disabled=false;});
    return;
  }
  if (['forgot-password','create-account'].includes(target.id)) {
    authEmail=one('[name=email]')?.value ?? authEmail;
    signupMode=target.id!=='forgot-password';resetPasswordMode=true;passwordMode=false;emailRequested=false;
    authView('signin');return;
  }
  if (target.id==='password-mode') {
    authEmail=one('[name=email]')?.value ?? authEmail;
    resetPasswordMode=false;passwordMode=!passwordMode;authView('signin');return;
  }
  if (target.id==='resend-email-code') {
    const form=target.closest('form');
    const verifyButton=one('button[type=submit]',form);
    if (!form || target.disabled || verifyButton?.disabled || !resetPasswordMode || !emailRequested) return;
    target.disabled=true;
    if (verifyButton) verifyButton.disabled=true;
    const status=one('#auth-notice',form);
    status.hidden=false;
    status.textContent='Requesting another code…';
    one('#auth-error',form).hidden=true;
    void requestAuthEmail(form).catch(error=>{
      if (form.isConnected) {status.hidden=true;authError(errorText(error));}
    }).finally(()=>{
      target.disabled=false;
      if (verifyButton) verifyButton.disabled=false;
    });
    return;
  }
  if (target.id==='change-email') {
    emailRequested=false;authView('signin');return;
  }
  if (target.id==='cancel-reconnect') {
    resumeRequested=false;session=saved.session;render();return;
  }
  if (target.closest('form')&&target.tagName==='BUTTON') event.preventDefault();
  if (target.dataset.go==='install') {
    void requestInstall().catch(error=>toast(errorText(error)));
    return;
  }
  if (target.dataset.go?.startsWith('pinKey:')) {
    const field=one('#auth-form[data-mode=unlock] [name=pin]');
    const digit=target.dataset.go.slice(7);
    if(field) {
      if(digit==='Delete') field.value=field.value.slice(0,-1);
      else if(/^\d$/.test(digit)&&field.value.length<12) field.value+=digit;
    }
    return;
  }
  if (target.dataset.go==='deviceUnlock') {void useDeviceUnlock(target);return;}
  if (target.dataset.go==='dialogClose') return closeDialog();
  if (target.dataset.go==='accountLogin') {void initialize(false);return;}
  if (!workspace || !key) return;
  void action(target.dataset.go).catch(error=>toast(errorText(error)));
});

let filterTimer;
document.addEventListener('input',event=>{
  if (event.target.id==='list-filter') {
    const cursor=event.target.selectionStart;
    filter=event.target.value;
    clearTimeout(filterTimer);
    filterTimer=setTimeout(()=>{
      if (!workspace) return;
      render({preserve:true});
      const current=one('#list-filter');
      current?.focus({preventScroll:true});current?.setSelectionRange(cursor,cursor);
    },100);
  }
  if (event.target.closest('#design-form')) {
    themePreview=Object.fromEntries(new FormData(one('#design-form')));
    themeApply(themePreview);
    const shell=one('.shell');
    for (const name of [...shell.classList]) if(name.startsWith('nav-')) shell.classList.remove(name);
    shell.classList.add('nav-'+String(themePreview.nav).toLowerCase().replaceAll(' ','-'));
  }
});
document.addEventListener('change',event=>{
  const surveyFilterKeys={surveyProject:'project',surveyCategory:'category',surveySize:'size',surveyTerms:'terms',surveyFrom:'from',surveyTo:'to'};
  if(route==='marketSurvey'&&Object.hasOwn(surveyFilterKeys,event.target.name)&&!modal.contains(event.target)){
    surveyFilters[surveyFilterKeys[event.target.name]]=event.target.value;surveyDetailLimit=50;return render({preserve:true});
  }

  if (event.target.name==='payrollMonth') {payrollMonth=event.target.value;return render({preserve:true});}
  if (event.target.name==='sourceFrom') {sourceFrom=event.target.value;return render({preserve:true});}
  if (event.target.name==='sourceTo') {sourceTo=event.target.value;return render({preserve:true});}
  if (event.target.name==='payrollEmployee'||event.target.name==='payrollKind') {
    if(event.target.name==='payrollEmployee') payrollEmployee=event.target.value;
    else payrollKind=event.target.value;
    return render({preserve:true});
  }
  const target=event.target;
  const roleForm=target.closest('form');
  if(roleForm && ['role','disabled'].includes(target.name)) {
    const preview=one('.role-access-preview',roleForm);
    if(preview) preview.innerHTML=roleAccessPreview(roleForm.elements.role.value,roleForm.elements.disabled?.value==='yes');
  }
  if (target.name==='closingDate') {closingDate=target.value;render({preserve:true});return;}
  if (target.name==='attendanceMonth') {attendanceMonth=target.value;render({preserve:true});return;}
  if (target.name==='attendanceDate') {attendanceDate=target.value;render({preserve:true});return;}
  if (target.name==='homeExpenseMonth') {homeExpenseMonth=target.value;render({preserve:true});return;}
  if (target.id==='status-filter') {statusFilter=target.value;render({preserve:true});}
  if (target.id==='sort-filter') {sort=target.value;render({preserve:true});}
  if (target.id==='stage-change') void moveStage(target.dataset.id,target.value).catch(error=>toast(errorText(error)));
  if (target.id==='theme-import') void (async()=>{
    const file=target.files[0];
    if (!file||file.size>4000) throw new Error('Theme file is missing or too large');
    const theme=JSON.parse(await file.text());
    if (!theme||typeof theme!=='object'||Array.isArray(theme)) throw new Error('Invalid theme file');
    await command({type:'theme',theme});themePreview=null;render();
  })().catch(error=>toast(errorText(error)));
});
document.addEventListener('dragstart',event=>{
  const button=event.target.closest('[data-drag]');
  if (button) event.dataTransfer.setData('text/plain',button.dataset.drag);
});
document.addEventListener('dragover',event=>{if(event.target.closest('[data-stage]')) event.preventDefault();});
document.addEventListener('drop',event=>{
  const column=event.target.closest('[data-stage]');
  if (!column) return;
  event.preventDefault();
  void moveStage(event.dataTransfer.getData('text/plain'),column.dataset.stage).catch(error=>toast(errorText(error)));
});
modal.addEventListener('cancel',event=>{if (dialogDirty) {event.preventDefault();closeDialog();}});
window.addEventListener('popstate',()=>{
  if (!key) return;
  if (modal.open&&!closeDialog()) {history.pushState({section:route},'','#'+route);return;}
  const go=history.state?.section ?? (location.hash.slice(1) || 'dashboard');
  route=available(go)?go:'dashboard';
  const view=scrollPositions.get(route);
  filter=view?.filter??'';statusFilter=view?.statusFilter??'';sort=view?.sort??'recent';
  limit=view?.limit??50;pipeline=view?.pipeline??false;
  render();
  window.scrollTo(0,view?.y??0);
});
window.addEventListener('beforeunload',event=>{if(dialogDirty||writing){event.preventDefault();event.returnValue='';}});
window.addEventListener('online',()=>{statusView();void sync(true);});
window.addEventListener('offline',statusView);
document.addEventListener('visibilitychange',()=>{if (!document.hidden && navigator.onLine) void sync(true);});
function isStandaloneApp() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

async function requestInstall() {
  if (isStandaloneApp()) {
    return toast('The app is already installed on this device.');
  }
  const prompt=installPrompt;
  if (prompt) {
    installPrompt=null;
    await prompt.prompt();
    return;
  }
  showDialog('Install '+appName,
    '<p><strong>Android:</strong> Open this page directly in Chrome. Tap ⋮, then <strong>Add to Home screen</strong> or <strong>Install app</strong>.</p>'+
    '<p><strong>iPhone:</strong> Open this page in Safari. Tap Share, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown, then tap Add.</p>'+
    '<p><strong>Computer:</strong> Use the install icon in Chrome’s address bar, or choose <strong>Install page as app</strong> from the menu.</p>');
}

window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
window.addEventListener('appinstalled',()=>{
  installPrompt=null;
  document.querySelectorAll('.install-corner').forEach(button=>{button.hidden=true;});
});
for (const name of ['pointerdown','keydown','touchstart']) window.addEventListener(name,()=>{activityAt=Date.now();},{passive:true});
document.addEventListener('keydown',event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&workspace) {
    event.preventDefault();searchDialog();
  }
});
let syncTick=0;
setInterval(()=>{
  if (!key||!workspace) return;
  const now=Date.now();
  if (holdRefreshAt && now>=holdRefreshAt) {
    holdRefreshAt=0;
    if (!modal.open) render({preserve:true});
    for (const badge of modal.querySelectorAll('[data-hold-expires]')) {
      const expires=Number(badge.dataset.holdExpires);
      if (expires<=now) {
        badge.outerHTML=tag('Available');
      } else if (!holdRefreshAt || expires<holdRefreshAt) holdRefreshAt=expires;
    }
  }
  const clock = one('[data-dashboard-clock]');
  if (clock && !document.hidden) {
    const {date,time,prefix,name} = dashboardClock(new Date(now));
    clock.textContent = time;
    const dateNode = one('[data-dashboard-date]');
    const greeting = one('[data-dashboard-greeting]');
    if (dateNode.textContent !== date) dateNode.textContent = date;
    if (greeting.textContent !== prefix+', ') greeting.textContent = prefix+', ';
    const nameButton = one('[data-dashboard-name]');
    const label = name||'Set your name';
    if (nameButton.textContent !== label) nameButton.textContent = label;
  }
  if (lockQueued||now-Math.max(activityAt,openedAt)>Math.max(1,Math.min(120,Number(currentTheme().lockMinutes)||15))*60000) {
    lockQueued=false;
    scheduleLock();return;
  }
  if (!resumeRequested && ((saved.queue.length && queuedSyncTimer===undefined) || (!saved.queue.length && !document.hidden && ++syncTick%(route==='staffChat'||modal.open?24:16)===0))) void sync();
},1000);
if ('serviceWorker' in navigator) {
  const hadController=Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if (!hadController) return;
    if (dialogDirty || writing || syncRunning) {
      toast('Update ready. Finish your changes, then reload Asaas.');
      return;
    }
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
    if (registration.waiting) {updateWorker=registration.waiting;statusView();}
    void registration.update().catch(()=>{});
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if (worker.state==='installed'&&navigator.serviceWorker.controller) {updateWorker=worker;statusView();}
      });
    });
  }).catch(error=>console.warn('Offline shell registration failed',error));
}
void initialize(true);

function parseCsv(text) {
  const lines=[];
  let current=[],field='',quoted=false;
  for(let index=0;index<text.length;index++){
    const char=text[index];
    if (char==='"') {
      if(quoted&&text[index+1]==='"'){field+='"';index++;}
      else quoted=!quoted;
    } else if (!quoted&&(char===','||char==='\r'||char==='\n')) {
      current.push(field);field='';
      if(char!==','){
        if(char==='\r'&&text[index+1]==='\n') index++;
        lines.push(current);current=[];
      }
    } else field+=char;
  }
  if(quoted) throw new Error('CSV contains an unclosed quote');
  if(field||current.length) lines.push([...current,field]);
  return lines;
}

async function importForm(section) {
  if (!modules[section]?.fields || !permitted(actor,section,'add')) throw new Error('Import permission denied');
  formPanel('Import '+title(section),'Choose a CSV or Excel workbook with column names in the first row. Up to 200 rows per import.',
    input('file','Spreadsheet','','file','accept=".csv,.xlsx" required'),async data=>{
      if (!data.file||data.file.size>2500000) throw new Error('Spreadsheet must be smaller than 2.5 MB');
      let rows;
      if (data.file.name.toLowerCase().endsWith('.xlsx')) {
        const {readWorkbook}=await import('./spreadsheets-vendor.mjs');
        rows=await readWorkbook(data.file);
        if(rows.length>201||rows.some(row=>row.length>80)) throw new Error('Use a sheet with up to 200 rows and 80 columns');
      } else rows=parseCsv(await data.file.text());
      const present=rows.map((cells,index)=>({cells,rowNumber:index+1}))
        .filter(row=>row.cells.some(value=>String(value).trim()));
      if (present.length<2||present.length>201||present[0].cells.length>80) throw new Error('Include a header and 1–200 records');
      const [header,...records]=present;
      dialogDirty=false;
      setTimeout(()=>importMapping(section,header.cells,records),0);
    },{label:'Map columns'});
}

function importMapping(section,header,rows) {
  const mappings=header.map((name,index)=>[String(index),name||'Column '+(index+1)]);
  const fields=Object.entries(modules[section].fields).filter(([key])=> !['cover','attachment'].includes(key));
  formPanel('Map spreadsheet columns','Choose which column fills each field. Empty mappings are skipped.',
    fields.map(([key,label])=>{
      const match=header.findIndex(name=>[key,label].some(option=>option.toLowerCase()===name.trim().toLowerCase()));
      return select(key,label,mappings,match<0?'':String(match),'Do not import');
    }).join(''),async mapping=>{
      if (mapping.name==='') throw new Error('Map a column to Name');
      if (saved.revoked) throw new Error('Verify your workspace access first');
      if (writing || syncRunning) throw new Error('Wait for the current save or sync to finish');
      if (Date.now()>saved.leaseUntil) throw new Error('Verify your subscription before importing');
      writing=true;
      try {
        let projected=workspace;
        const queue=[];
        const importId=crypto.randomUUID();
        for(const {cells,rowNumber} of rows){
          const patch=Object.fromEntries(Object.entries(mapping).filter(([,column])=>column!=='')
            .map(([key,column])=>[key,String(cells[Number(column)]??'').trim()]));
          if (section==='inventory'&&!patch.status) patch.status='Available';
          if (section==='leads'&&!patch.stage) patch.stage='New';
          const cmd={type:'upsert',id:crypto.randomUUID(),recordId:crypto.randomUUID(),section,baseVersion:0,
            date:today(),at:Date.now(),deviceId:saved.deviceId,companyId:workspace.companyId,
            spreadsheetImportId:importId,spreadsheetRow:rowNumber,patch};
          try {
            for(const key of amountKeys) if(patch[key]) cents(patch[key]);
            projected=applyLocal(projected,cmd);
          } catch(error){throw new Error('Spreadsheet row '+rowNumber+': '+errorText(error));}
          queue.push(cmd);
        }
        const reports=saved.spreadsheetImports ?? [];
        const pending=reports.filter(report=>report.accepted+report.rejections.length<report.total);
        const completed=reports.filter(report=>report.accepted+report.rejections.length===report.total).slice(-20);
        const report={id:importId,section,total:rows.length,accepted:0,rejections:[],at:Date.now()};
        await commit({...saved,queue:[...saved.queue,...queue],spreadsheetImports:[...completed,...pending,report]});
        workspace=projected;
      } finally {writing=false;}
      toast(rows.length+' spreadsheet row(s) saved on this device. Sync pending.');
      scheduleQueuedSync(0);
    },{label:'Import '+rows.length+' records'});
}

async function scanDialog() {
  if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable in this browser');
  showDialog('Scan a workspace QR','<video id="scan-video" playsinline muted autoplay></video>'+
    '<p class="muted">Hold the item or receipt QR inside the camera view.</p>');
  const {scanQr}=await import('./scan-vendor.mjs');
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  const video=one('#scan-video',modal);
  if(!modal.open||!video){stream.getTracks().forEach(track=>track.stop());return;}
  camera=stream;
  video.srcObject=stream;
  await video.play();
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  let previous=0;
  const frame=time=>{
    if(camera!==stream)return;
    if(time-previous>160&&video.videoWidth){
      previous=time;
      canvas.width=Math.min(540,video.videoWidth);
      canvas.height=Math.round(video.videoHeight*canvas.width/video.videoWidth);
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const image=context.getImageData(0,0,canvas.width,canvas.height);
      const code=scanQr(image.data,image.width,image.height)?.data;
      if(code?.startsWith('CRM:')){
        closeDialog(true);
        const [,kind,...parts]=code.split(':');
        const id=parts.join(':');
        if(kind==='inventory') void action('details:inventory:'+id).catch(error=>toast(errorText(error)));
        else if(kind==='receipt'){
          const row=workspace.payments.find(payment=>payment.id===id);
          if(row) showDialog('Verified workspace receipt',list([['Receipt ID',id],['Date',row.date],['Amount',amount(row.amount)]]));
          else toast('Receipt is unavailable in this workspace');
        }
        return;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

let closingDate='';
function financeReviewDialog(action,id,decision) {
  if (!available('dailyClose') || !['Owner','Admin','Accountant'].includes(actor.role)) throw new Error('Finance review permission denied');
  if (action==='importBank') return formPanel('Import bank credits',
    'Paste up to 100 CSV rows with columns Date,Reference,Amount. Use YYYY-MM-DD and an amount without commas.',
    textarea('rows','Bank credits'),async data=>{
      const lines=data.rows.trim().split(/\r?\n/).filter(line=>line.trim());
      if (/^date,reference,amount$/i.test(lines[0]?.trim())) lines.shift();
      const rows=lines.map((line,index)=>{
        const columns=line.split(',').map(value=>value.trim());
        if (columns.length!==3) throw new Error('Expected Date,Reference,Amount on row '+(index+1));
        return {date:columns[0],ref:columns[1],amount:cents(columns[2])};
      });
      await command({type:action,rows});
    },{label:'Import for review'});
  if (action==='matchBank') {
    const rows=workspace.bankStatement ?? [];
    const row=rows.find(item=>item.id===id && !item.paymentId);
    if (!row) throw new Error('Statement row unavailable');
    const candidates=workspace.payments.filter(payment=>payment.account==='bank' && payment.amount===row.amount &&
      workspace.bookings.some(booking=>booking.id===payment.booking && !booking.cancelledAt) &&
      !rows.some(item=>item.paymentId===payment.id)).sort((a,b)=>Number(b.date===row.date)-Number(a.date===row.date));
    return formPanel('Match bank credit','Compare the statement date, amount and reference with an existing receipt.',
      list([['Reference',row.ref],['Statement date',row.date],['Amount',amount(row.amount)]])+
      select('paymentId','Receipt',candidates.map(payment=>{const booking=workspace.bookings.find(item=>item.id===payment.booking);
        return [payment.id,[payment.date,info('clients',booking.client),payment.id].join(' · ')];
      }),'','Choose receipt'),
      async data=>command({type:action,statementId:row.id,paymentId:data.paymentId}),{label:'Confirm match'});
  }
  if (action==='submitClose') {
    const day=closingDate || today();
    return formPanel('Submit Daily Closing','Enter the actual balance for each account. Differences are included in the review.',
      closingBalances(workspace,day).map(row=>input(row.id,row.id+' (expected '+amount(row.expected)+')',
        '','number','min="0" step="0.01" required')).join(''),async data=>{
      const counted=Object.fromEntries(closingBalances(workspace,day).map(row=>{
        if (!data[row.id]?.trim()) throw new Error('Enter each counted balance');
        return [row.id,cents(data[row.id])];
      }));
      await command({type:action,day,counted});
    },{label:'Send for approval'});
  }
  if (!['Owner','Admin'].includes(actor.role)) throw new Error('Closing decision permission denied');
  const review=(workspace.dailyReviews ?? []).find(item=>item.id===id && item.status==='Pending');
  if (!review) throw new Error('Closing review unavailable');
  return formPanel(decision==='Approved'?'Approve closing':'Return closing',
    'Review the counted balances and differences before recording the decision.',
    textarea('note',decision==='Returned'?'Reason (required)':'Approval note'),async data=>
      command({type:action,day:review.day,reviewId:review.id,decision,note:data.note}),{label:'Save decision'});
}

function dailyClosePage() {
  const day=closingDate || today();
  const canReview=['Owner','Admin','Accountant'].includes(actor.role);
  const history=(workspace.dailyReviews ?? []).filter(row=>row.day===day);
  const latest=history.at(-1);
  const bankRows=workspace.bankStatement ?? [];
  return heading('Daily Closing','Compare journal balances with actual balances and review bank credits.',
    canReview && (!latest || latest.status==='Returned')?button('Submit balances','submitClose',true):'')+
    '<div class="panel">'+input('closingDate','Closing date',day,'date')+'</div>'+
    sections(closingBalances(workspace,day),['Account','Opening','Money in','Money out','Expected closing'],row=>tr(
      html(workspace.accounts.find(account=>account.id===row.id)?.name || row.id),
      html(amount(row.opening)),html(amount(row.in)),html(amount(row.out)),html(amount(row.expected))))+
    (latest?'<section class="panel"><h2>Closing review '+tag(latest.status)+'</h2>'+
      sections(latest.accounts,['Account','Expected at submission','Counted','Difference'],row=>tr(
        html(row.id),html(amount(row.expected)),html(amount(row.counted)),html(amount(row.difference))))+
      (latest.status==='Pending' && ['Owner','Admin'].includes(actor.role)
        ?button('Approve','decideClose:'+latest.id+':Approved',true)+button('Return','decideClose:'+latest.id+':Returned'):'')+
      '<h3>Review history</h3>'+sections(history,['Submitted','Status','Decision time','Note'],row=>tr(
        html(displayDate(row.createdAt)),tag(row.status),html(displayDate(row.decidedAt)),html(row.note || '—')))+'</section>':'')+
    '<section class="panel"><h2>Bank statement matching</h2>'+
    (canReview?button('Import bank credits','importBank',true):'')+
    sections(bankRows.filter(row=>row.date===day),['Bank reference','Amount','Match'],row=>tr(
      html(row.ref),html(amount(row.amount)),row.paymentId?html(row.paymentId):canReview?
        actionLink('Review candidates','matchBank:'+encodeURIComponent(row.id)):tag('Unmatched')))+'</section>';
}

function activityPage(section) {
  if(section==='approvals') return heading('Approvals','Review booking discounts that exceed the company approval threshold.')+
    sections(workspace.approvals??[],['Requested','Client','Property','Discount','Status',''],
      row=>tr(html(displayDate(row.at)),html(info('clients',row.request.client)),html(info('inventory',row.request.item)),
        html(amount(row.request.discount)),tag(row.status),row.status==='Pending'&&permitted(actor,'approvals','approve')?
          actionLink('Approve','decision:approve:'+row.id)+' '+actionLink('Reject','decision:reject:'+row.id):''));

  if (section==='expenses') return heading('Expenses','Record operating expenses, supplier payables and withholding.',exportsBar(section)+
    (permitted(actor,section,'add')?button('+ Expense','expense',true):''))+
    sections(workspace.expenses??[],['Date','Expense','Category','Gross','Withheld','Account','File'],row=>tr(
      html(row.date),html(row.name),html(row.category),html(amount(row.amount)),html(amount(row.tax)),html(row.account),
      row.attachment?actionLink('Download','expenseFile:'+row.id):''));
  if (section==='stock') {
    const low=active('inventory').filter(item=>item.values.reorder && Number(item.values.quantity||0)<=Number(item.values.reorder));
    return heading('Stock movements','Review quantity changes and low-stock items.',exportsBar(section)+
      (permitted(actor,'inventory','edit')?button('+ Stock movement','stockMove',true):''))+
      (low.length?'<div class="notice">Low stock: '+low.map(item=>html(item.values.name)).join(', ')+'</div>':'')+
      sections(workspace.stock??[],['Date','Item','Change','Balance','Reference'],row=>tr(
        html(row.date),html(info('inventory',row.item)),html(row.quantity),html(row.balance),html(row.memo)));
  }
  if (section==='purchases') return heading('Purchase orders','Order from suppliers, receive stock and settle payables.',exportsBar(section)+
    (permitted(actor,section,'add')?button('+ Purchase order','purchase',true):''))+
    sections(workspace.purchases??[],['Order date','Supplier','Item','Quantity','Total','Paid','Status',''],row=>tr(
      html(row.date),html(info('suppliers',row.supplier)),html(info('inventory',row.item)),html(row.quantity),
      html(amount(row.amount)),html(amount(row.paid)),tag(row.status),permitted(actor,section,'add')?
        row.status==='Ordered'?actionLink('Receive','receivePurchase:'+row.id):row.status==='Received'?actionLink('Pay','payPurchase:'+row.id):'':''));
  if (section==='payroll') return payrollPage();
  const views=workspace.reportViews?.[actor.id]??workspace.reportViews??[];
  return heading('Saved reports','Open your saved financial report views.',button('Save a view','saveReport',true))+
    sections(views,['Name','From','Through',''],row=>tr(html(row.name),html(row.from||'All dates'),html(row.to||'All dates'),
      actionLink('Open report','openReport:'+row.id)));
}

let sourceFrom='';
let sourceTo='';
let selectedSource='';
function campaignAnalyticsPage() {
  const invalid=sourceFrom && sourceTo && sourceFrom>sourceTo;
  const filters='<div class="panel form-grid">'+input('sourceFrom','From',sourceFrom,'date')+
    input('sourceTo','Through',sourceTo,'date')+'</div>';
  const header=heading('Campaign Analytics','Track leads, completed sales visits, bookings and spend.',
    (permitted(actor,'campaigns','add')?button('Add campaign','new:campaigns',true):'')+
    (permitted(actor,'campaignSpend','add')?button('Record spend','new:campaignSpend'):''));
  if (invalid) return header+filters+'<p role="alert">Choose an end date on or after the start date.</p>';
  const {rows,total}=campaignReport(workspace,sourceFrom,sourceTo);
  const cost=(spend,count)=>count ? amount(Math.round(spend/count)) : '—';
  const rate=row=>row.visits ? (100*row.converted/row.visits).toFixed(1)+'%' : '—';
  return header+filters+'<section class="panel"><h2>Visit-to-booking conversion</h2>'+
    '<p><strong>'+html(rate(total))+'</strong> · '+html(total.converted)+' of '+html(total.visits)+
    ' completed sales visits linked to an active booking by the end date.</p>'+
    '<p class="muted">Each metric uses its own date. Leads use their entry date in Pakistan time. Campaign bookings need a linked sales visit. Cost per lead and booking compare totals in the selected dates.</p></section>'+
    sections(rows,['Campaign','Leads','Visits','Converted visits','Visit conversion','Bookings','Spend','Cost per lead','Cost per booking'],row=>tr(
      row.id ? actionLink(row.name,'details:campaigns:'+row.id) : html(row.name),
      html(row.leads),html(row.visits),html(row.converted),html(rate(row)),html(row.bookings),
      html(amount(row.spend)),html(cost(row.spend,row.leads)),html(cost(row.spend,row.bookings))));
}

function leadSourcesPage() {
  const rows=leadSourceReport(active('leads'),active('enquiries'),sourceFrom,sourceTo);
  const selected=rows.find(row=>row.source===selectedSource);
  return heading('Lead Sources','Date range uses the original entry date. Won and transferred show the current status of those records.')+
    '<div class="panel form-grid">'+input('sourceFrom','From',sourceFrom,'date')+
    input('sourceTo','Through',sourceTo,'date')+'</div>'+
    (sourceFrom && sourceTo && sourceFrom>sourceTo ? '<p role="alert">Choose an end date on or after the start date.</p>' :
      sections(rows,['Source','Enquiries','Transferred','Leads','Won','Lead win rate'],row=>tr(
        actionLink(row.source,'sourceDetails:'+encodeURIComponent(row.source)),
        html(row.enquiries.length),html(row.transferred),html(row.leads.length),html(row.won),
        html(row.leads.length ? (100*row.won/row.leads.length).toFixed(1)+'%' : '—'))))+
    (selected ? '<section class="panel"><h2>'+html(selected.source)+'</h2>'+
      sections(selected.leads,['Lead','Created','Stage'],row=>tr(
        actionLink(row.values.name,'details:leads:'+row.id),html(displayDate(row.createdAt)),tag(row.values.stage)))+
      sections(selected.enquiries,['Enquiry','Created','Status'],row=>tr(
        actionLink(row.values.name,'details:enquiries:'+row.id),html(displayDate(row.createdAt)),
        tag(row.conversion?'Converted':row.values.status || 'New')))+'</section>' : '');
}

const dealChecklist=['Signed agreement','Buyer identification','Payment evidence'];
const isReviewed=row=>row.officeReview?.version===row.version;

function bookingChoice(row) {
  return clientLabel(row.client)+' · '+info('inventory',row.item)+' · '+row.date;
}

function dealChecklistPanel(booking) {
  if (!available('dealFiles')) return '';
  const files=active('dealFiles').filter(row=>row.values.booking===booking.id);
  return '<section class="panel"><h3>Signed-deal checklist</h3>'+
    sections(dealChecklist,['Checklist item','Status','Files'],category=>{
      const matches=files.filter(row=>row.values.category===category);
      return tr(html(category),tag(matches.some(isReviewed)?'Verified':matches.length?'Awaiting review':'Missing'),
        matches.map(row=>actionLink(row.values.name,'details:dealFiles:'+row.id)).join(' · '));
    })+(!booking.cancelledAt && permitted(actor,'dealFiles','add')?
      button('Attach deal document','dealFileFor:'+booking.id):'')+'</section>';
}

function officeForecastPage() {
  const rows=officeForecast(workspace,today());
  return heading('Office Payment Forecast','Expected installment collections and planned office outgoings by month.',
    permitted(actor,'officePayments','add')?button('Add planned payment','new:officePayments',true):'')+
    '<section class="panel"><p>Overdue amounts appear in a separate row. Add office bills, salaries or supplier dues here when you have a payment date. Mark the plan Paid after posting the actual payment through the usual finance screen.</p>'+
    sections(rows,['Period','Expected collections','Planned payments','Net expected'],row=>tr(
      html(row.month),html(amount(row.incoming)),html(amount(row.outgoing)),html(amount(row.incoming-row.outgoing))))+
    '</section><section class="panel"><h2>Payment plan</h2>'+
    sections(active('officePayments').slice().sort((a,b)=>a.values.due.localeCompare(b.values.due)),
      ['Payment','Due date','Amount','Status'],row=>tr(actionLink(row.values.name,'details:officePayments:'+row.id),
        html(row.values.due),html(amount(cents(row.values.amount))),tag(row.values.status)))+'</section>';
}

function officeAdvancePanel() {
  const all=workspace.payroll ?? [];
  const rows=all.filter(row=>row.kind==='Office advance' && (!payrollEmployee || payrollEmployee===row.employee));
  return '<section class="panel"><h2>Office advance settlements</h2>'+
    sections(rows,['Staff','Issued','Purpose','Advance','Expenses cleared','Cash returned','Balance',''],row=>{
      const settled=all.filter(entry=>entry.advanceId===row.id);
      const expense=settled.filter(entry=>entry.kind==='Office expense settlement').reduce((sum,entry)=>sum+entry.amount,0);
      const returned=settled.filter(entry=>entry.kind==='Office cash returned').reduce((sum,entry)=>sum+entry.amount,0);
      const balance=row.amount-expense-returned;
      return tr(html(staffPayName(row.employee)),html(row.date),html(row.memo),html(amount(row.amount)),
        html(amount(expense)),html(amount(returned)),html(amount(balance)),
        balance>0 && permitted(actor,'payroll','add')?actionLink('Settle','settleAdvance:'+row.id):'');
    })+'</section>';
}

function staffPayName(id) {
  return workspace.payrollReview?.staff.find(row=>row.id===id)?.values.name ?? info('staff',id);
}

function payslip(id) {
  if (!available('payroll')) throw new Error('Payroll access denied');
  const row=workspace.payroll.find(entry=>entry.kind==='Salary' && entry.id===id);
  if (!row) throw new Error('Salary posting unavailable');
  return pdf('Payslip '+row.date+' '+row.id.slice(0,8),[
    ['Employee',staffPayName(row.employee)],['Posting date',row.date],['Payroll reference',row.id],
    ['Gross salary',amount(row.amount)],['Salary advance deduction',amount(row.deduction ?? 0)],
    ['Net paid',amount(row.amount-(row.deduction ?? 0))],['Payment account',row.cash],['Notes',row.memo || '—']
  ]);
}

let payrollMonth='';
function payrollPreview() {
  const review=workspace.payrollReview;
  if (!review && (!available('staff') || !available('attendance'))) return '';
  const month=payrollMonth || today().slice(0,7);
  const rows=monthlyPayroll(review?.staff ?? active('staff'),review?.attendance ?? active('attendance'),workspace.payroll ?? [],month)
    .filter(row=>!payrollEmployee || row.id===payrollEmployee);
  return '<section class="panel"><h2>Monthly payroll preview</h2>'+
    '<p class="muted">Configured salary and recorded payments are shown separately. Attendance and recoveries are available for review before posting payroll.</p>'+
    input('payrollMonth','Payroll month',month,'month')+
    sections(rows,['Staff','Present','Late','Absent','Leave','Overtime (min)','Base salary','Salary paid',
      'Commission paid','New advances','Recoveries','Advance balance at month end'],row=>tr(
        html(row.name),html(row.Present),html(row.Late),html(row.Absent),html(row.Leave),html(row.overtime),
        html(row.salary ? amount(cents(row.salary)) : '—'),html(amount(row.salaryPaid)),html(amount(row.commission)),
        html(amount(row.advances)),html(amount(row.recovered)),html(amount(row.advanceBalance))))+'</section>';
}

let payrollEmployee='';
let payrollKind='';
function payrollRows() {
  return (workspace.payroll??[]).filter(row=>(!payrollEmployee||row.employee===payrollEmployee)&&(!payrollKind||row.kind===payrollKind));
}
function payrollPage() {
  const all=workspace.payroll??[];
  const report=new Map();
  for(const row of all) {
    if(payrollEmployee&&row.employee!==payrollEmployee) continue;
    if(!report.has(row.employee)) report.set(row.employee,{Advance:0,Recovery:0,Salary:0,Commission:0});
    const totals=report.get(row.employee);
    if(Object.hasOwn(totals,row.kind)) totals[row.kind]+=row.amount;
    if(row.kind==='Salary') {
      totals.Recovery+=row.deduction ?? 0;
      totals.Salary-=row.deduction ?? 0;
    }
  }
  return heading('Staff payments','Salary, commission and advance balances by staff member.',exportsBar('payroll')+
    (permitted(actor,'payroll','add')?button('+ Staff payment','payroll',true):''))+
    '<div class="panel form-grid">'+select('payrollEmployee','Staff member',workspace.payrollReview?.staff.map(row=>[row.id,row.values.name]) ?? choices('staff'),payrollEmployee,'All staff')+
    select('payrollKind','Transaction type',['Salary','Commission','Advance','Recovery','Office advance','Office expense settlement','Office cash returned'],payrollKind,'All types')+'</div>'+payrollPreview()+
    '<section class="panel"><h2>Advance balances</h2>'+sections([...report],['Staff','Advances','Recovered','Outstanding','Salary paid','Commission paid'],
      ([id,row])=>tr(html(staffPayName(id)),html(amount(row.Advance)),html(amount(row.Recovery)),html(amount(row.Advance-row.Recovery)),
        html(amount(row.Salary)),html(amount(row.Commission))))+'</section>'+officeAdvancePanel()+
    '<section class="panel"><h2>Payment history</h2>'+sections(payrollRows().slice().sort((a,b)=>b.date.localeCompare(a.date)),
      ['Date','Staff member','Type','Amount','Account','Reference',''],row=>tr(html(row.date),html(staffPayName(row.employee)),
        tag(row.kind),html(amount(row.amount)),html(row.cash),html(row.memo),
        row.kind==='Salary'?actionLink('Payslip PDF','payslip:'+row.id):''))+'</section>';
}

function templateDialog(id) {
  if (!canExport('templates')) throw new Error('Export permission denied');
  const row=active('templates').find(item=>item.id===id);
  if(!row) throw new Error('Template unavailable');
  formPanel('Generate '+row.values.name,'Use {client_name}, {plot_no}, {amount} and {company} in the template.',
    select('client','Client',choices('clients'),'','No client')+
    select('item','Property',choices('inventory'),'','No item')+input('amount','Amount','','text','inputmode="decimal"')+
    '<label class="wide">Optional draw-on-screen signature<canvas id="signature" width="540" height="150"></canvas></label>',
    async data=>{
      const canvas=one('#signature',modal);
      const signature=canvas.dataset.signed==='yes'?canvas.toDataURL('image/png'):undefined;
      const values={client_name:info('clients',data.client),plot_no:info('inventory',data.item),
        amount:data.amount?amount(cents(data.amount)):'—',company:workspace.name};
      const body=(row.values.body??'').replace(/\{(client_name|plot_no|amount|company)\}/g,(_,key)=>values[key]);
      await pdf(row.values.name,body.split(/\r?\n/).map(line=>[line]),{signature});
    },{label:'Download PDF'});
  const canvas=one('#signature',modal);
  const context=canvas.getContext('2d');
  context.lineWidth=2;context.lineCap='round';context.strokeStyle='#21183e';
  const point=event=>{
    const bounds=canvas.getBoundingClientRect();
    return [(event.clientX-bounds.left)*canvas.width/bounds.width,(event.clientY-bounds.top)*canvas.height/bounds.height];
  };
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();
    context.moveTo(...point(event));
  });
  canvas.addEventListener('pointermove',event=>{
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    context.lineTo(...point(event));context.stroke();
    canvas.dataset.signed='yes';dialogDirty=true;
  });
}

function installmentForecast() {
  const months=new Map();
  for(const booking of workspace.bookings) {
    if(booking.cancelledAt) continue;
    for(const row of scheduleBalances(booking)) {
      if(!row.balance) continue;
      const month=row.due.slice(0,7);
      months.set(month,(months.get(month)??0)+row.balance);
    }
  }
  return [...months].sort(([left],[right])=>left.localeCompare(right)).map(([month,total])=>({month,total}));
}

function budgetPerformance() {
  return active('budgets').map(row=>{
    const {due,account,name}=row.values;
    const period=String(due??'').slice(0,7);
    const planned=Math.round(Number(row.values.amount||0)*100);
    const actual=workspace.vouchers.filter(voucher=>voucher.payload.date.startsWith(period)).flatMap(voucher=>voucher.payload.lines)
      .filter(line=>line.accountId===account).reduce((sum,line)=>sum+line.debit-line.credit,0);
    return {name,period,planned,actual};
  });
}
