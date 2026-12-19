import {surveyFields,validateMarketSurvey} from './market-survey.mjs';
import {postVoucher, requireMinorUnits, addMinorUnits} from './ledger.mjs';
import {createSchedule, evaluateCommissions, scaledRate} from './sales.mjs';
import {mergeFields} from './sync.mjs';

export const stages = ['New', 'Contacted', 'Follow-up', 'Negotiation', 'Won', 'Lost'];
export const modules = {
  marketSurvey:{name:'Market Survey',fields:surveyFields},
  officePayments:{name:'Office Payment Forecast',fields:{name:'Payment',due:'Due date',amount:'Expected amount',status:'Status',notes:'Payee / reference'}},
  dealFiles:{name:'Signed Deal Documents',fields:{name:'Document title',booking:'Booking',category:'Checklist item',attachment:'Signed copy / evidence',notes:'Notes'}},
  verifiedMaps:{name:'Verified Plot Maps',fields:{name:'Map title',project:'Society / project',attachment:'Map file',notes:'Source and revision'}},
  campaigns:{name:'Campaigns',fields:{name:'Campaign name',source:'Channel',notes:'Notes'}},
  campaignSpend:{name:'Campaign Spend',fields:{name:'Spend reference',campaign:'Campaign',due:'Spend date',amount:'Spend',notes:'Notes'}},
  salesVisits:{name:'Sales Visits',fields:{name:'Visit title',lead:'Lead',client:'Client',item:'Plot',due:'Visit date',status:'Visit status',notes:'Notes'}},
  homeExpenses:{name:'Home Expenses',fields:{name:'Expense',due:'Date',category:'Category',amount:'Amount',notes:'Notes'}},
  enquiries:{name:'Online Enquiries',fields:{name:'Name',phone:'Phone',email:'Email',source:'Source',assigned:'Assigned agent',status:'Status',notes:'Message / history'}},
  leads: {name:'Leads', fields:{name:'Name',phone:'Phone',email:'Email',source:'Source',campaign:'Campaign',budget:'Budget',
    interest:'Interest',desiredSize:'Plot size',desiredSociety:'Society / project',desiredBlock:'Block / location',assigned:'Assigned agent',stage:'Stage',notes:'Notes',cnic:'CNIC'}},
  clients:{name:'Clients',fields:{name:'Name',phone:'Phone',email:'Email',address:'Address',notes:'Notes',cnic:'CNIC'}},
  inventory:{name:'Inventory',fields:{name:'Plot / item',category:'Category',size:'Size',price:'Price',
    location:'Location',project:'Project',status:'Status',description:'Description',dealer:'Dealer',quantity:'Quantity',reorder:'Reorder level',cover:'Cover image'}},
  dealers:{name:'Dealers',fields:{name:'Name',phone:'Phone',email:'Email',cnic:'CNIC',area:'Area',rate:'Commission %',cover:'Photo'}},
  followups:{name:'Follow-ups',fields:{name:'Subject',lead:'Lead',assigned:'Assigned agent',due:'Due date',status:'Status',notes:'Notes'}},
  tasks:{name:'Tasks',fields:{name:'Task',assigned:'Assignee',due:'Due date',status:'Status',notes:'Notes'}},
  suppliers:{name:'Suppliers',fields:{name:'Name',phone:'Phone',email:'Email',area:'Area',notes:'Notes'}},
  documents:{name:'Documents',fields:{name:'Name',client:'Client',item:'Item',attachment:'File',portalVisibility:'Buyer access',notes:'Notes'}},
  templates:{name:'Templates',fields:{name:'Template name',body:'Template body'}},
  staff:{name:'Staff',fields:{name:'Name',email:'Email',phone:'Phone',salary:'Monthly salary',notes:'Notes'}},
  attendance:{name:'Attendance',fields:{name:'Entry',employee:'Staff',due:'Date',status:'Status',shift:'Shift',checkIn:'Check-in',checkOut:'Check-out',overtime:'Approved overtime (minutes)',notes:'Notes'}},
  budgets:{name:'Budgets',fields:{name:'Budget',account:'Account',due:'Period start',amount:'Amount'}},
  tickets:{name:'Support',fields:{name:'Subject',notes:'Message',status:'Status'}},
  booking:{name:'Bookings'}, payments:{name:'Receipts'}, commissions:{name:'Commissions'},
  accounts:{name:'Accounts'}, vouchers:{name:'Vouchers'}, alerts:{name:'Alerts'},
  expenses:{name:'Expenses'}, purchases:{name:'Purchase orders'}, stock:{name:'Stock movements'},
  payroll:{name:'Salary & advances'}, reportViews:{name:'Saved reports'}, approvals:{name:'Approvals'},
  billing:{name:'Subscription'}, members:{name:'Users'}, audit:{name:'Activity log'},
};

export function matchingPlots(rows, {budget, size, society, block}, now=Date.now()) {
  const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const maxPrice = normalize(budget);
  const sizeKey = value => normalize(value).replace(/\s+/g, '');
  const desiredSize = sizeKey(size);
  const desiredSociety = normalize(society);
  const desiredBlock = normalize(block);
  return rows.filter(row => !activePlotHold(row,now)).filter(({deletedAt, values}) => !deletedAt && values.status === 'Available' &&
    (!maxPrice || (normalize(values.price) && Number(values.price) <= Number(maxPrice))) &&
    (!desiredSize || sizeKey(values.size) === desiredSize) &&
    (!desiredSociety || normalize(values.project).includes(desiredSociety)) &&
    (!desiredBlock || normalize(values.location).includes(desiredBlock)));
}

export function attendanceByShift(records) {
  const unique=new Map();
  for (const row of records) {
    const {employee,due,shift}=row.values;
    if (row.deletedAt || !employee || !due) continue;
    const key=JSON.stringify([employee,due,String(shift ?? '').trim().toLowerCase()]);
    const earlier=unique.get(key);
    if (!earlier || (row.updatedAt ?? 0)>=(earlier.updatedAt ?? 0)) unique.set(key,row);
  }
  return [...unique.values()];
}

export function monthlyPayroll(staff, attendance, payments, month) {
  const rows=new Map(staff.filter(row=>!row.deletedAt).map(({id,values})=>[id,{
    id,name:values.name,salary:values.salary,Present:0,Late:0,Absent:0,Leave:0,
    overtime:0,salaryPaid:0,commission:0,advances:0,recovered:0,advanceBalance:0
  }]));
  for (const entry of attendanceByShift(attendance)) {
    const v=entry.values;
    const totals=rows.get(v.employee);
    if (!totals || entry.deletedAt || v.due?.slice(0,7)!==month) continue;
    if (['Present','Late','Absent','Leave'].includes(v.status)) totals[v.status]++;
    const minutes=Number(v.overtime);
    if (Number.isInteger(minutes) && minutes>0 && minutes<=1440) totals.overtime+=minutes;
  }
  const columns={Commission:'commission',Advance:'advances',Recovery:'recovered'};
  for (const entry of payments) {
    const totals=rows.get(entry.employee);
    if (!totals || !entry.date || !Number.isSafeInteger(entry.amount)) continue;
    const period=entry.date.slice(0,7);
    if (period<=month && entry.kind==='Advance') totals.advanceBalance+=entry.amount;
    if (period<=month && entry.kind==='Recovery') totals.advanceBalance-=entry.amount;
    if (entry.kind==='Salary') {
      const deduction=entry.deduction ?? 0;
      if (period<=month) totals.advanceBalance-=deduction;
      if (period===month) {
        totals.salaryPaid+=entry.amount-deduction;
        totals.recovered+=deduction;
      }
    }
    if (period===month && Object.hasOwn(columns,entry.kind)) totals[columns[entry.kind]]+=entry.amount;
  }
  return [...rows.values()];
}

export function leadSourceReport(leads, enquiries, from, to) {
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'});
  const inRange=day=>day && (!from || day>=from) && (!to || day<=to);
  const rows=new Map();
  for (const [records,isLead] of [[leads,true],[enquiries,false]]) {
    for (const row of records) {
      if (row.deletedAt || !Number.isFinite(row.createdAt)) continue;
      const parts=Object.fromEntries(date.formatToParts(row.createdAt).map(({type,value})=>[type,value]));
      if (!inRange([parts.year,parts.month,parts.day].join('-'))) continue;
      const source=String(row.values.source ?? '').trim() || 'Unspecified';
      const key=source.toLowerCase();
      if (!rows.has(key)) rows.set(key,{source,leads:[],enquiries:[],won:0,transferred:0});
      const totals=rows.get(key);
      if (isLead) {
        totals.leads.push(row);
        if (row.values.stage==='Won') totals.won++;
      } else {
        totals.enquiries.push(row);
        if (row.conversion) totals.transferred++;
      }
    }
  }
  return [...rows.values()].sort((a,b)=>b.leads.length-a.leads.length || a.source.localeCompare(b.source));
}

const finance = new Set(['accounts','vouchers','budgets','commissions','audit','members','expenses','purchases','payroll','approvals']);
const advancedModules = new Set(['booking','payments','commissions','accounts','vouchers','finance','expenses',
  'purchases','payroll','budgets','approvals','alerts','reportViews','staff','attendance','audit']);

export function planAllows(plan,section) {
  return !['Basic','Trial'].includes(plan) || !advancedModules.has(section);
}

const managerOnly = new Set(['staff','attendance','alerts','billing']);
const agentView = new Set(['salesVisits', 'enquiries', 'inventory','leads','clients','booking','payments','followups','tasks','documents','tickets']);
const agentWrite = new Set(['salesVisits', 'enquiries', 'leads','clients','booking','followups','tasks','documents','tickets']);
const defaults = [
  ['cash','Cash','Asset'], ['bank','Bank','Asset'], ['jazzcash','JazzCash','Asset'],
  ['easypaisa','Easypaisa','Asset'], ['ar','Client receivables','Asset'],
  ['ap','Payables','Liability'], ['sales','Sales income','Income'],
  ['commPay','Commission payable','Liability'], ['commExp','Commission expense','Expense'],
  ['expense','Operating expenses','Expense'], ['equity','Owner equity','Equity'],
  ['stockAsset','Stock on hand','Asset'], ['staffAdvance','Staff advances','Asset'],
  ['salaryExpense','Salaries','Expense'], ['lateIncome','Late fee income','Income'],
  ['clawbackAr','Dealer recoveries','Asset'], ['taxPay','Tax withheld payable','Liability']
];

export function permitted(actor, section, action) {
  if (!actor || actor.disabled) return false;
  if (['Chat Only','Chat Client'].includes(actor.role)) return false;
  if (section==='marketSurvey') {
    if (['Owner','Admin'].includes(actor.role)) return ['view','add','edit','delete','approve','export'].includes(action);
    if (actor.role==='Manager') return ['view','add','edit','export'].includes(action);
    if (actor.role==='Sales Agent') return ['view','add','edit'].includes(action);
    return ['Accountant','Viewer'].includes(actor.role) && action==='view';
  }
  if (section==='officePayments') return ['Owner','Admin'].includes(actor.role) || (actor.role==='Accountant' && action==='view');
  if (section==='dealFiles') return !['Client','Dealer'].includes(actor.role) &&
    (['Owner','Admin'].includes(actor.role) || (['Manager','Accountant','Sales Agent'].includes(actor.role) && action==='view'));
  if (section==='verifiedMaps') return ['Owner','Admin'].includes(actor.role) ||
    (action==='view' && ['Manager','Accountant','Sales Agent','Viewer'].includes(actor.role));
  if (section === 'campaigns') return ['Owner','Admin','Manager','Accountant','Sales Agent'].includes(actor.role) &&
    (action === 'view' || ['Owner','Admin'].includes(actor.role));
  if (section === 'campaignSpend') return ['Owner','Admin'].includes(actor.role) || (actor.role==='Accountant' && action==='view');
  if (section === 'salesVisits' && ['Client','Dealer'].includes(actor.role)) return false;
  if (section === 'homeExpenses') return actor.role === 'Owner';
  if (actor.role === 'Owner' || actor.role === 'Admin') return true;
  if (section==='approvals'&&actor.role==='Sales Agent') return action==='view';
  if (action === 'export') {
    return (actor.role==='Client'&&['booking','payments'].includes(section)) ||
      (actor.role==='Dealer'&&['booking','commissions','inventory'].includes(section));
  }
  if (action === 'delete' || action === 'approve') return false;
  if (actor.role === 'Viewer') return action === 'view' && !finance.has(section) && !managerOnly.has(section);
  if (actor.role === 'Accountant') return action === 'view' && !managerOnly.has(section) && section !== 'members';
  if (actor.role === 'Manager') return !finance.has(section) && !managerOnly.has(section) &&
    (action === 'view' || !['payments','commissions'].includes(section));
  if (actor.role === 'Sales Agent') return action === 'view' ? agentView.has(section) : agentWrite.has(section);
  if (actor.role === 'Dealer') return action === 'view' && ['inventory','clients','booking','commissions'].includes(section);
  if (actor.role === 'Client') return action === 'view' && ['booking','payments'].includes(section);
  return false;
}

export function createWorkspace(companyId, name, now) {
  return {
    companyId, name, currency:'PKR', revision:0, changedAt:now,
    accounts:defaults.map(([id,name,type]) => ({id,name,type})),
    closedYears:[], closedMonths:[], vouchers:[], audit:[], conflicts:[], operations:{},
    collections:{}, bookings:[], payments:[], commissions:[], expenses:[],purchases:[],stock:[],payroll:[],approvals:[], themes:{}, settings:{discountThreshold:10},
    subscription:{plan:'Pro',expires:null}, mail:[]
  };
}

function privileged(actor) {
  return actor.role === 'Admin' || actor.role === 'Owner';
}

function active(collection, id) {
  return (collection ?? []).find(row => row.id === id && !row.deletedAt);
}

function numeric(value, label) {
  return requireMinorUnits(value, label);
}

function log(state, actor, now, action, section, before, after) {
  state.audit.push({at:now, actorId:actor.id, companyId:state.companyId, action, section, before, after});
}

function getOwn(actor, record) {
  return record.createdBy === actor.id || record.values?.assigned === actor.id;
}

function visible(actor, section, record, state) {
  if (section==='dealFiles') {
    const booking=state.bookings.find(row=>row.id===record.values.booking);
    return Boolean(booking && visible(actor,'booking',booking,state));
  }
  if (section==='salesVisits' && actor.role==='Sales Agent') return record.createdBy===actor.id;
  if (section === 'audit' && record.section === 'homeExpenses') return actor.role === 'Owner';
  if (actor.role==='Sales Agent'&&section==='approvals') return record.requestedBy===actor.id;
  if (actor.role === 'Sales Agent' && ['enquiries','leads','clients','booking','payments','followups','tasks','documents','tickets'].includes(section)) {
    if (section === 'payments') return state.bookings.some(booking => booking.id === record.booking && getOwn(actor, booking));
    return getOwn(actor, record);
  }
  if (actor.role === 'Client') {
    if (!actor.clientId) return false;
    if (section === 'payments') return state.bookings.some(booking => booking.id === record.booking && booking.client === actor.clientId);
    return record.client === actor.clientId;
  }
  if (actor.role === 'Dealer') {
    if (!actor.dealerId) return false;
    if (section === 'clients') return state.bookings.some(booking => booking.dealer === actor.dealerId && booking.client === record.id);
    return (record.dealer || record.values?.dealer || record.payeeId) === actor.dealerId;
  }
  return true;
}

export function workspaceView(state, actor) {
  const copy = {
    companyId:state.companyId,name:state.name,currency:state.currency,revision:state.revision,
    changedAt:state.changedAt,collections:{},bookings:[],payments:[],commissions:[],accounts:[],
    vouchers:[],expenses:[],purchases:[],stock:[],payroll:[],approvals:[],closedYears:[],closedMonths:[],audit:[],conflicts:[],operations:{},
    themes:{[actor.id]:state.themes[actor.id]},displayNames:{[actor.id]:state.displayNames?.[actor.id] || ''},settings:{discountThreshold:state.settings.discountThreshold},
    subscription:actor.role==='Owner'?state.subscription:{plan:state.subscription.plan,expires:state.subscription.expires}
  };
  for (const [section, rows] of Object.entries(state.collections)) {
    if (planAllows(state.subscription.plan,section)&&permitted(actor, section, 'view')) copy.collections[section] = rows.filter(row => visible(actor, section, row, state));
  }
  for (const [section,key] of [['booking','bookings'],['payments','payments'],['commissions','commissions'],
    ['accounts','accounts'],['vouchers','vouchers'],['audit','audit'],['expenses','expenses'],['purchases','purchases'],['stock','stock'],['payroll','payroll'],['approvals','approvals']]) {
    if (planAllows(state.subscription.plan,section)&&permitted(actor,section,'view')) copy[key] = (state[key] ?? []).filter(row => visible(actor,section,row,state));
  }
  if (planAllows(state.subscription.plan,'vouchers')&&permitted(actor,'vouchers','view')) {
    copy.manualVoucherIds = state.manualVoucherIds ?? [];
    copy.closedYears = state.closedYears;
    copy.closedMonths = state.closedMonths;
  }
  copy.reportViews=planAllows(state.subscription.plan,'reportViews')?(state.reportViews?.[actor.id]??[]):[];
  if (actor.role === 'Client' && actor.clientId) {
    const client = active(state.collections.clients,actor.clientId);
    if (client) copy.collections.clients = [{...client,values:{name:client.values.name}}];
  }
  if (['Client','Sales Agent'].includes(actor.role)) {
    const itemIds = new Set(copy.bookings.map(row=>row.item));
    if (actor.role === 'Client') copy.collections.inventory = (state.collections.inventory??[])
      .filter(row=>itemIds.has(row.id)).map(row=>({...row,values:{name:row.values.name}}));
  }
  if (state.settings.logo) copy.settings.logo = state.settings.logo;
  if (privileged(actor)) {
    copy.conflicts = state.conflicts;
    if(planAllows(state.subscription.plan,'alerts')) copy.mail = state.mail ?? [];
    copy.settings = state.settings;
  }
  if (permitted(actor,'vouchers','view')) {
    copy.bankStatement=state.bankStatement ?? [];
    copy.dailyReviews=state.dailyReviews ?? [];
  }
  if (actor.role==='Accountant' && planAllows(state.subscription.plan,'payroll')) {
    copy.payrollReview={
      staff:(state.collections.staff ?? []).filter(row=>!row.deletedAt).map(row=>({
        id:row.id,values:{name:row.values.name,salary:row.values.salary}
      })),
      attendance:(state.collections.attendance ?? []).filter(row=>!row.deletedAt).map(row=>({
        updatedAt:row.updatedAt,values:{employee:row.values.employee,due:row.values.due,shift:row.values.shift,status:row.values.status,overtime:row.values.overtime}
      }))
    };
  }
  if (copy.collections.leads && copy.collections.inventory && planAllows(state.subscription.plan,'alerts')) {
    const leads=new Set(copy.collections.leads.filter(row=>!row.deletedAt).map(row=>row.id));
    const plots=new Set(copy.collections.inventory.filter(row=>!row.deletedAt).map(row=>row.id));
    copy.plotMatchAlerts=(state.mail ?? []).filter(row=>row.to===actor.email && row.id.startsWith('plot-match:'))
      .slice(-100).reverse().flatMap(row=>{
        const [,leadId,plotId]=row.id.split(':');
        return leads.has(leadId) && plots.has(plotId)
          ? [{id:row.id,leadId,plotId,at:row.at,status:row.status}] : [];
      });
  }
  if (actor.role==='Dealer') {
    copy.bookings=copy.bookings.map(({campaignId,salesVisitId,salesVisitDay,...row})=>row);
  }
  if (actor.role==='Client' && actor.clientId) {
    copy.bookings=copy.bookings.map(row=>{
      const {id,client,item,net,paid,token,schedule,date,cancelledAt,lateFees}=row;
      return {id,client,item,net,paid,token,schedule,date,cancelledAt,lateFees};
    });
    copy.collections.documents=(state.collections.documents ?? []).filter(row=>!row.deletedAt &&
      row.values.client===actor.clientId && row.values.portalVisibility==='Shared' && row.values.attachment)
      .map(row=>({id:row.id,values:{name:row.values.name,attachment:row.values.attachment}}));
    copy.visitRequests=(state.visitRequests ?? []).filter(row=>row.clientId===actor.clientId);
  } else if (privileged(actor)) copy.visitRequests=state.visitRequests ?? [];
  return copy;
}

function textField(value, key) {
  if (typeof value !== 'string' || value.length > (['attachment','cover'].includes(key) ? 450000 : 4000)) {
    throw new Error('Invalid ' + key);
  }
  if (['attachment','cover'].includes(key) && value &&
      !/^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    throw new Error('Invalid attachment type');
  }
  return value;
}

function clientPhoneKey(value) {
  return String(value ?? '').replace(/\D/g,'').replace(/^(?:0092|92)(?=\d{10}$)/,'0');
}

function checkClientPhone(rows,id,value) {
  const phone=clientPhoneKey(value);
  if (phone && rows.some(row=>row.id!==id && !row.deletedAt && clientPhoneKey(row.values.phone)===phone)) {
    throw new Error('Duplicate client phone number. Open or update the existing client.');
  }
}

function recordCommand(state, actor, cmd, now) {
  const definition = modules[cmd.section];
  if (!definition?.fields) throw new Error('Unknown section');
  const rows = state.collections[cmd.section] ?? (state.collections[cmd.section] = []);
  const index = rows.findIndex(row => row.id === cmd.recordId);
  const before = rows[index];
  const action = cmd.type === 'delete' ? 'delete' : cmd.type === 'restore' ? 'approve' : before ? 'edit' : 'add';
  if (!permitted(actor,cmd.section,action) || (before && !visible(actor,cmd.section,before,state))) {
    throw new Error('Record permission denied');
  }
  if (cmd.section==='marketSurvey' && before && actor.role==='Sales Agent' && before.createdBy!==actor.id) throw new Error('You can edit only your own surveys');
  if (cmd.section==='marketSurvey' && cmd.type==='upsert' && before && (before.deletedAt || before.version!==cmd.baseVersion)) throw new Error('Survey has changed. Reopen the latest record before editing.');
  if (cmd.type==='upsert' && cmd.section==='clients' && cmd.createClientOnce===true && before) {
    if (before.deletedAt) throw new Error('Restore the client linked to this lead before continuing.');
    return;
  }
  if (cmd.type === 'delete' || cmd.type === 'restore') {
    if (cmd.section==='salesVisits' && cmd.type==='delete' &&
        state.bookings.some(booking=>booking.salesVisitId===cmd.recordId)) {
      throw new Error('This visit is linked to a booking');
    }
    if (cmd.section==='campaigns' && cmd.type==='delete' && (
        (state.collections.leads || []).some(row=>!row.deletedAt && row.values.campaign===cmd.recordId) ||
        (state.collections.campaignSpend || []).some(row=>!row.deletedAt && row.values.campaign===cmd.recordId) ||
        state.bookings.some(row=>row.campaignId===cmd.recordId))) {
      throw new Error('This campaign has linked records');
    }
    if (cmd.section==='inventory' && activePlotHold(before,now)) throw new Error('Release the active plot hold first');
    if (!before || Boolean(before.deletedAt) !== (cmd.type === 'restore')) throw new Error('Record not found');
    if (cmd.type === 'restore' && now - before.deletedAt > 30 * 86400000) throw new Error('Restore period expired');
    if (state.bookings.some(booking => !booking.cancelledAt && (booking.item === before.id || booking.client === before.id))) {
      throw new Error('Record is linked to an active booking');
    }
    if (cmd.section==='clients' && cmd.type==='restore') checkClientPhone(rows,before.id,before.values.phone);
    rows[index] = {...before, version:before.version + 1, updatedAt:now,
      deletedAt:cmd.type === 'delete' ? now : null, deviceId:cmd.deviceId};
    log(state,actor,now,cmd.type,cmd.section,before,rows[index]);
    return;
  }
  const fields = new Set(Object.keys(definition.fields));
  const patch = {};
  for (const [key,value] of Object.entries(cmd.patch ?? {})) {
    if (!fields.has(key)) throw new Error('Unknown record field');
    patch[key] = textField(value,key);
    if (key==='email'&&value&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) throw new Error('Invalid email address');
    if (['quantity','reorder'].includes(key)&&value&&(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))) {
      throw new Error('Enter a nonnegative whole quantity');
    }
    if (['price','budget','amount','salary'].includes(key)&&value&&
        (!/^\d+(\.\d{1,2})?$/.test(value)||!Number.isSafeInteger(Math.round(Number(value)*100)))) {
      throw new Error('Invalid monetary value');
    }
    if (key==='rate'&&value&&(!/^\d+(\.\d{1,2})?$/.test(value)||Number(value)>100)) throw new Error('Invalid commission rate');

  }
  if (cmd.section==='marketSurvey') {
    const values={...before?.values,...patch};
    validateMarketSurvey(values,now);
    if (values.dealer && values.dealer!==before?.values.dealer && !active(state.collections.dealers,values.dealer)) throw new Error('Select an existing dealer');
    if (patch.dealer && patch.dealer!==before?.values.dealer && !permitted(actor,'dealers','view')) throw new Error('Dealer permission denied');
  }
  if (['campaignSpend','salesVisits','leads'].includes(cmd.section)) {
    const values = {...before?.values,...patch};
    if (['campaignSpend','leads'].includes(cmd.section) && values.campaign &&
        !active(state.collections.campaigns,values.campaign) && patch.campaign !== undefined) {
      throw new Error('Campaign unavailable');
    }
    if (cmd.section==='campaignSpend' && (!active(state.collections.campaigns,values.campaign) ||
        !reviewDate(values.due) || !(Number(values.amount)>0))) throw new Error('Select a campaign, spend date and positive amount');
    if (cmd.section==='salesVisits') {
      const lead = active(state.collections.leads,values.lead);
      const client = active(state.collections.clients,values.client);
      if ((values.lead && (!lead || !visible(actor,'leads',lead,state))) || !client || !visible(actor,'clients',client,state) ||
          !active(state.collections.inventory,values.item) || !reviewDate(values.due) ||
          !['Planned','Completed','Cancelled'].includes(values.status)) {
        throw new Error('Select an accessible client, plot, visit date and status');
      }
      if (values.status==='Completed' && values.due>new Date(now+5*3600000).toISOString().slice(0,10)) {
        throw new Error('A future visit cannot be completed');
      }
      if (before && state.bookings.some(booking=>booking.salesVisitId===before.id) &&
          ['lead','client','item','due','status'].some(key=>values[key]!==before.values[key])) {
        throw new Error('A linked booking locks the visit details');
      }
    }
  }
  if (['officePayments','dealFiles','verifiedMaps'].includes(cmd.section)) {
    const values={...before?.values,...patch};
    if (cmd.section==='officePayments' && (!reviewDate(values.due) || !(Number(values.amount)>0) ||
        !['Planned','Paid','Cancelled'].includes(values.status))) {
      throw new Error('Enter a due date, positive amount and payment status');
    }
    if (cmd.section==='dealFiles') {
      const booking=state.bookings.find(row=>row.id===values.booking && !row.cancelledAt);
      if (!booking || !visible(actor,'booking',booking,state) || !values.attachment ||
          !['Signed agreement','Buyer identification','Payment evidence'].includes(values.category)) {
        throw new Error('Select an accessible booking, document type and file');
      }
    }
    if (cmd.section==='verifiedMaps' && (!values.project || !values.attachment || !values.notes)) {
      throw new Error('Enter the project, map source and map file');
    }
  }
  if (cmd.section === 'homeExpenses') {
    const values = {...before?.values,...patch};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.due || '') || !(Number(values.amount) > 0)) {
      throw new Error('Enter the expense date and a positive amount');
    }
  }
  if (cmd.section === 'inventory') {
    if (!before && patch.status===undefined) patch.status='Available';
    if (patch.status!==undefined&&!['Available','On Hold','Booked','Sold'].includes(patch.status)) throw new Error('Invalid inventory status');
    const current = before?.values.status;
    if (patch.status!==undefined && patch.status!==current && activePlotHold(before,now)) throw new Error('Release the active plot hold first');
    if ((['Booked','Sold'].includes(patch.status) && patch.status !== current) ||
        (['Booked','Sold'].includes(current) && patch.status !== undefined && patch.status !== current)) {
      throw new Error('Bookings control this inventory status');
    }
  }
  if (cmd.section === 'leads' && !before && !patch.stage) patch.stage='New';
  if (cmd.section === 'leads' && patch.stage && !stages.includes(patch.stage)) throw new Error('Invalid lead stage');
  if (actor.role === 'Sales Agent' && patch.assigned && patch.assigned !== actor.id) throw new Error('Cannot assign to another user');
  if (!before && (!patch.name || !patch.name.trim())) throw new Error('Name is required');
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('Name is required');

  if (['leads','clients'].includes(cmd.section)) {
    for (const key of cmd.section==='clients' ? ['cnic'] : ['phone','cnic']) {
      const normalized = patch[key]?.replace(/\D/g,'');
      if (normalized && rows.some(row => row.id !== cmd.recordId && !row.deletedAt &&
        row.values[key]?.replace(/\D/g,'') === normalized)) throw new Error('Duplicate ' + key);
    }
  }

  if (cmd.section === 'enquiries' && patch.status &&
      !['New','Replied','Waiting','Closed'].includes(patch.status)) {
    throw new Error('Invalid enquiry status');
  }
  if (cmd.section === 'attendance') {
    for (const key of ['checkIn','checkOut']) {
      if (patch[key] && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(patch[key])) throw new Error('Enter a valid attendance time');
    }
    if (patch.overtime && (!/^\d{1,4}$/.test(patch.overtime) || Number(patch.overtime)>1440)) {
      throw new Error('Enter overtime in minutes from 0 to 1440');
    }
  }
  if (cmd.section==='documents') {
    if (patch.portalVisibility!==undefined && !['','Private','Shared'].includes(patch.portalVisibility)) {
      throw new Error('Choose document access');
    }
    if ((patch.portalVisibility==='Shared' || before?.values.portalVisibility==='Shared') && !privileged(actor)) {
      throw new Error('Only an office admin can change a buyer-shared document');
    }
    const values={...before?.values,...patch};
    if (values.portalVisibility==='Shared' && (!values.attachment || !active(state.collections.clients,values.client))) {
      throw new Error('Choose a buyer and attach the file before sharing');
    }
  }
  const draft = before ?? {id:cmd.recordId,companyId:state.companyId,version:0,values:{},
    fieldClocks:{},createdAt:now,updatedAt:0,createdBy:actor.id,deletedAt:null};
  const result = mergeFields(draft,{id:cmd.id,recordId:cmd.recordId,companyId:state.companyId,
    baseVersion:cmd.baseVersion,at:Math.min(cmd.at,now),deviceId:cmd.deviceId,patch},fields);
  if (cmd.section==='marketSurvey') validateMarketSurvey(result.record.values,now);
  if (cmd.section==='clients' && clientPhoneKey(result.record.values.phone)!==clientPhoneKey(before?.values.phone)) {
    checkClientPhone(rows,cmd.recordId,result.record.values.phone);
  }
  if (cmd.section==='attendance') {
    const values=result.record.values;
    const shift=String(values.shift ?? '').trim().toLowerCase();
    if (values.employee && values.due && rows.some(row=>row.id!==cmd.recordId && !row.deletedAt &&
        row.values.employee===values.employee && row.values.due===values.due &&
        String(row.values.shift ?? '').trim().toLowerCase()===shift)) {
      throw new Error('Attendance already exists for this employee, date and shift');
    }
  }
  if (index === -1) rows.push(result.record);
  else rows[index] = result.record;
  if (result.conflict) state.conflicts.push(result.conflict);
  log(state,actor,now,action,cmd.section,before ?? null,result.record);
}

function ledger(state, actor, cmd, now, type, lines, suffix = '', reversalOf = null) {
  const posted = postVoucher(state,{id:cmd.id + suffix,date:cmd.date,type,lines,memo:cmd.memo,reversalOf},
    {...actor, role:'Owner'},new Date(now).toISOString());
  state.vouchers = posted.vouchers;
  state.audit = posted.audit;
}

function twoLines(debit, credit, amount) {
  return [{accountId:debit,debit:amount,credit:0},{accountId:credit,debit:0,credit:amount}];
}

function setItemStatus(state, item, status, cmd, now) {
  item.values = {...item.values,status};
  item.version++;
  item.updatedAt = now;
  item.deviceId = cmd.deviceId;
  item.fieldClocks = {...item.fieldClocks,status:{at:now,deviceId:cmd.deviceId,id:cmd.id}};
}

function checkCash(id) {
  if (!['cash','bank','jazzcash','easypaisa'].includes(id)) throw new Error('Invalid cash or bank account');
}

function commissionRefresh(state, booking) {
  if (!booking.rule) return;
  const feesPaid=scheduleBalances(booking).reduce((total,row)=>total+Math.max(0,row.paid-row.amount),0);
  for (const result of evaluateCommissions({net:booking.net,paid:booking.paid-feesPaid,rule:booking.rule})) {
    const id = booking.id + ':' + result.payeeId;
    const old = state.commissions.find(row => row.id === id);
    if (old) old.eligible = result.eligible;
    else state.commissions.push({...result,id,booking:booking.id,paid:0,status:'Pending'});
  }
}

export function closingBalances(state, day) {
  const balances = new Map(['cash','bank','jazzcash','easypaisa'].map(id=>[id,{opening:0,in:0,out:0}]));
  for (const {payload} of state.vouchers) {
    if (!payload || payload.date>day) continue;
    for (const line of payload.lines) {
      const row=balances.get(line.accountId);
      if (!row) continue;
      if (payload.date<day) row.opening+=line.debit-line.credit;
      else {row.in+=line.debit;row.out+=line.credit;}
    }
  }
  return [...balances].map(([id,row])=>({id,...row,expected:row.opening+row.in-row.out}));
}

function financeReview(state,actor,cmd,now) {
  if (!privileged(actor) && actor.role!=='Accountant') throw new Error('Finance review permission denied');
  if (cmd.type==='importBank') {
    if (!Array.isArray(cmd.rows) || !cmd.rows.length || cmd.rows.length>100) throw new Error('Enter 1 to 100 statement rows');
    const rows=state.bankStatement ??= [];
    const refs=new Set(rows.map(row=>row.ref.toLowerCase()));
    cmd.rows.forEach((input,index)=>{
      const ref=typeof input?.ref==='string' ? input.ref.trim() : '';
      if (!ref || ref.length>100 || !reviewDate(input.date) || !Number.isSafeInteger(input.amount) || input.amount<=0) {
        throw new Error('Invalid bank credit on row '+(index+1));
      }
      if (refs.has(ref.toLowerCase())) throw new Error('Duplicate bank reference: '+ref);
      refs.add(ref.toLowerCase());
      rows.push({id:cmd.id+':'+index,ref,date:input.date,amount:input.amount,createdBy:actor.id});
    });
    log(state,actor,now,'import','bankStatement',null,{count:cmd.rows.length});
    return;
  }
  if (cmd.type==='matchBank') {
    const rows=state.bankStatement ?? [];
    const row=rows.find(item=>item.id===cmd.statementId);
    const payment=state.payments.find(item=>item.id===cmd.paymentId);
    const booking=payment && state.bookings.find(item=>item.id===payment.booking);
    if (!row || row.paymentId || !payment || payment.account!=='bank' || payment.amount!==row.amount ||
        !booking || booking.cancelledAt || rows.some(item=>item.paymentId===payment.id)) {
      throw new Error('Select an unmatched bank receipt with the same amount');
    }
    const before={...row};
    Object.assign(row,{paymentId:payment.id,matchedBy:actor.id,matchedAt:now});
    log(state,actor,now,'match','bankStatement',before,row);
    return;
  }
  if (!reviewDate(cmd.day)) throw new Error('Choose a valid closing date');
  const history=state.dailyReviews ??= [];
  const last=history.filter(item=>item.day===cmd.day).at(-1);
  if (cmd.type==='submitClose') {
    if (last && last.status!=='Returned') throw new Error('Closing already submitted');
    const accounts=closingBalances(state,cmd.day).map(row=>{
      const counted=cmd.counted?.[row.id];
      if (!Number.isSafeInteger(counted) || counted<0) throw new Error('Enter each counted account balance');
      return {...row,counted,difference:counted-row.expected};
    });
    const row={id:cmd.id,day:cmd.day,accounts,status:'Pending',createdBy:actor.id,createdAt:now};
    history.push(row);
    log(state,actor,now,'submit','dailyReviews',null,row);
    return;
  }
  if (!privileged(actor) || !last || last.id!==cmd.reviewId || last.status!=='Pending' ||
      !['Approved','Returned'].includes(cmd.decision)) throw new Error('Closing decision unavailable');
  const note=typeof cmd.note==='string' ? cmd.note.trim() : '';
  if (note.length>500 || (cmd.decision==='Returned' && !note)) throw new Error('Enter a reason of up to 500 characters');
  if (cmd.decision==='Approved' && closingBalances(state,cmd.day).some((row,index)=>
      ['opening','in','out'].some(key=>row[key]!==last.accounts[index][key]))) {
    throw new Error('Journal changed after submission. Return this closing for a fresh count.');
  }
  const before={...last};
  Object.assign(last,{status:cmd.decision,note,decidedBy:actor.id,decidedAt:now});
  log(state,actor,now,'decision','dailyReviews',before,last);
}

function reviewDate(value) {
  if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value;
}

function activePlotHold(item, now) {
  return item?.plotHold?.expiresAt > now ? item.plotHold : null;
}

function plotHoldAction(state, actor, cmd, now) {
  if (!Number.isFinite(cmd.at) || Math.abs(now-cmd.at)>120000) {
    throw new Error('The hold request expired. Check the device clock and try again online');
  }
  if (!permitted(actor,'booking','add') || !permitted(actor,'inventory','view')) {
    throw new Error('Plot hold permission denied');
  }
  const rows=state.collections.inventory ?? [];
  const index=rows.findIndex(row=>row.id===cmd.item && !row.deletedAt);
  const item=rows[index];
  if (!item || item.values.status!=='Available') throw new Error('Plot is unavailable');
  const hold=activePlotHold(item,now);
  if (cmd.type==='releasePlot') {
    if (!hold || hold.id!==cmd.holdId) throw new Error('This hold is no longer active');
    if (hold.actorId!==actor.id && !privileged(actor)) throw new Error('Only the agent or office admin can release this hold');
    rows[index]={...item,plotHold:null};
  } else {
    if (hold) throw new Error('The plot already has an active hold');
    if (![15,30,60].includes(cmd.minutes)) throw new Error('Choose a 15, 30 or 60 minute hold');
    rows[index]={...item,plotHold:{id:cmd.id,actorId:actor.id,expiresAt:now+cmd.minutes*60000}};
  }
  log(state,actor,now,cmd.type,'inventory',item,rows[index]);
}

function book(state,actor,cmd,now,discountApproved=false) {
  if (cmd.sourceLeadId) {
    const lead=active(state.collections.leads,cmd.sourceLeadId);
    if (!lead || !permitted(actor,'leads','view') || !visible(actor,'leads',lead,state) ||
        lead.values.stage!=='Won' || lead.convertedClientId!==cmd.client) {
      throw new Error('The lead is no longer won and linked to this client. Reopen it before booking.');
    }
  }
  if (!permitted(actor,'booking','add')) throw new Error('Booking permission denied');
  const item = active(state.collections.inventory,cmd.item);
  const client = active(state.collections.clients,cmd.client);
  if (!item || !client || !visible(actor,'clients',client,state) || item.values.status !== 'Available') {
    throw new Error('Select an available item and an accessible client');
  }
  const hold=activePlotHold(item,now);
  if (hold && hold.actorId!==(discountApproved && cmd.requestedBy ? cmd.requestedBy : actor.id)) {
    throw new Error('Another agent has an active hold on this plot');
  }
  const salesVisit = cmd.salesVisit ? active(state.collections.salesVisits,cmd.salesVisit) : null;
  if (cmd.salesVisit && (!salesVisit || !permitted(actor,'salesVisits','view') ||
      !visible(actor,'salesVisits',salesVisit,state) || salesVisit.values.status!=='Completed' ||
      salesVisit.values.client!==cmd.client || salesVisit.values.item!==cmd.item ||
      !reviewDate(cmd.date) || cmd.date<salesVisit.values.due ||
      state.bookings.some(row=>!row.cancelledAt && row.salesVisitId===salesVisit.id))) {
    throw new Error('Select an unused completed visit for this buyer and plot before the booking date');
  }
  const visitLead = salesVisit ? active(state.collections.leads,salesVisit.values.lead) : null;
  const price = numeric(cmd.price,'Sale price');
  const discount = numeric(cmd.discount,'Discount');
  const threshold = state.settings.discountThreshold ?? 10;
  if (!privileged(actor) && !discountApproved && discount > scaledRate(price,threshold*100,0)) {
    const trial=JSON.parse(JSON.stringify(state));
    book(trial,actor,cmd,now,true);
    const row={id:cmd.id,request:cmd,requestedBy:actor.id,status:'Pending',kind:'Discount',at:now};
    (state.approvals??=[]).push(row);
    log(state,actor,now,'request','approvals',null,row);
    return;
  }
  const net = numeric(price - discount,'Net sale');
  const token = numeric(cmd.token,'Token');
  if (!net || token > net) throw new Error('Invalid booking amounts');
  const dealerId = cmd.dealer || item.values.dealer || '';
  const dealer = dealerId ? active(state.collections.dealers,dealerId) : null;
  if (dealerId && !dealer) throw new Error('Dealer does not exist');
  const schedule = net === token ? [] : createSchedule(net - token,cmd.count,cmd.firstDue,cmd.frequency);
  const booking = {...(salesVisit ? {salesVisitId:salesVisit.id, salesVisitDay:salesVisit.values.due,
      campaignId:visitLead?.values.campaign || ''} : {}),
    id:cmd.id,client:cmd.client,item:cmd.item,price,discount,net,token,paid:token,
    dealer:dealer?.id ?? '',schedule,date:cmd.date,createdAt:now,createdBy:actor.id,cancelledAt:null};
  const rule = state.settings.commissionRule;
  if (dealer) {
    const rate = dealer.values.rate ? Math.round(Number(dealer.values.rate) * 100) : null;
    booking.rule = {trigger:rule?.trigger ?? {type:'booking'},levels:[{payeeId:dealer.id,
      ...(rate === null ? rule?.dealer ?? {type:'percentage',rate:0} : {type:'percentage',rate})},
      ...(rule?.levels ?? [])]};
  }
  ledger(state,actor,cmd,now,'Journal',twoLines('ar','sales',net));
  if (token) {
    checkCash(cmd.cash);
    ledger(state,actor,cmd,now,'Receipt',twoLines(cmd.cash,'ar',token),':token');
    state.payments.push({id:cmd.id + ':token',booking:cmd.id,amount:token,date:cmd.date,account:cmd.cash});
  }
  delete item.plotHold;
  setItemStatus(state,item,token === net ? 'Sold' : 'Booked',cmd,now);
  state.bookings.push(booking);
  commissionRefresh(state,booking);
  log(state,actor,now,'add','booking',null,booking);
}

function receipt(state,actor,cmd,now) {
  if (!permitted(actor,'payments','add')) throw new Error('Receipt permission denied');
  const booking = state.bookings.find(row => row.id === cmd.booking && !row.cancelledAt);
  const amount = numeric(cmd.amount,'Receipt amount');
  if (!booking || !amount || amount > bookingBalance(booking)) throw new Error('Receipt exceeds open balance or booking is closed');
  checkCash(cmd.cash);
  ledger(state,actor,cmd,now,'Receipt',twoLines(cmd.cash,'ar',amount));
  const before = {...booking};
  booking.paid = addMinorUnits(booking.paid,amount);
  const payment = {id:cmd.id,booking:booking.id,account:cmd.cash,amount,date:cmd.date};
  state.payments.push(payment);
  const item = active(state.collections.inventory,booking.item);
  if (item && bookingBalance(booking) === 0) setItemStatus(state,item,'Sold',cmd,now);
  commissionRefresh(state,booking);
  log(state,actor,now,'receipt','booking',before,booking);
}

function commissionAction(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Commission permission denied');
  const row = state.commissions.find(entry => entry.id === cmd.commission);
  if (!row || !row.eligible || !row.amount) throw new Error('Commission is not eligible');
  const before = {...row};
  if (cmd.type === 'approveCommission') {
    if (row.status !== 'Pending') throw new Error('Commission is already approved');
    ledger(state,actor,cmd,now,'Journal',twoLines('commExp','commPay',row.amount));
    row.status = 'Approved';
  } else {
    const amount = numeric(cmd.amount,'Payout');
    if (row.status !== 'Approved' || !amount || amount > row.amount - row.paid) throw new Error('Invalid commission payout');
    checkCash(cmd.cash);
    ledger(state,actor,cmd,now,'Payment',twoLines('commPay',cmd.cash,amount));
    row.paid += amount;
    if (row.paid === row.amount) row.status = 'Paid';
  }
  log(state,actor,now,cmd.type,'commissions',before,row);
}

function lateFeeAction(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Late fee permission denied');
  const booking=state.bookings.find(row=>row.id===cmd.booking&&!row.cancelledAt);
  const rule=state.settings.lateFee;
  const past=scheduleBalances(booking??{schedule:[],net:0,paid:0})
    .filter(row=>row.balance&& !row.fee && Date.parse(cmd.date)-Date.parse(row.due)>=(rule?.days??1)*86400000);
  if(!booking||!rule?.amount||!past.length) throw new Error('No installment qualifies for a late fee');
  const amount=numeric(rule.amount*past.length,'Late fees');
  addMinorUnits(bookingGross(booking),amount);
  ledger(state,actor,cmd,now,'Journal',twoLines('ar','lateIncome',amount));
  const before={...booking,schedule:booking.schedule.map(row=>({...row}))};
  for(const row of booking.schedule) if(past.some(due=>due.index===row.index)) {row.fee=rule.amount;row.feeDate=cmd.date;}
  log(state,actor,now,'late fee','booking',before,booking);
}

function transfer(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Transfer needs owner or admin approval');
  const booking=state.bookings.find(row=>row.id===cmd.booking&&!row.cancelledAt);
  const client=active(state.collections.clients,cmd.client);
  if (!booking||!client||booking.client===client.id) throw new Error('Select a different client and an active booking');
  const before={...booking};
  booking.client=client.id;
  for (const file of state.collections.dealFiles ?? []) {
    if (file.deletedAt || file.values.booking!==booking.id) continue;
    file.version++;
    file.updatedAt=now;
    file.officeReview=null;
  }
  log(state,actor,now,'transfer','booking',before,booking);
}

function expenseAction(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Expense permission denied');
  const amount=numeric(cmd.amount,'Expense');
  const tax=numeric(cmd.tax ?? 0,'Withholding');
  const name=textField(cmd.name,'name');
  const category=textField(cmd.category,'category');
  if (!name.trim()||!category.trim()||!amount||tax>amount) throw new Error('Invalid expense');
  if (cmd.account!=='ap') checkCash(cmd.account);
  if (cmd.account==='ap'&&!active(state.collections.suppliers,cmd.supplier)) throw new Error('Select a supplier for a payable');
  const lines=[{accountId:'expense',debit:amount,credit:0}];
  if (amount>tax) lines.push({accountId:cmd.account,debit:0,credit:amount-tax});
  if (tax) lines.push({accountId:'taxPay',debit:0,credit:tax});
  ledger(state,actor,cmd,now,cmd.account==='ap'?'Journal':'Payment',lines);
  const row={id:cmd.id,name,category,amount,tax,account:cmd.account,date:cmd.date,supplier:cmd.supplier??'',
    attachment:textField(cmd.attachment??'','attachment')};
  (state.expenses??=[]).push(row);
  log(state,actor,now,'add','expenses',null,row);
}

function stockAction(state,actor,cmd,now) {
  if (!permitted(actor,'inventory','edit')) throw new Error('Inventory permission denied');
  if (!Number.isSafeInteger(cmd.quantity)||cmd.quantity===0) throw new Error('Enter a nonzero whole quantity');
  const item=active(state.collections.inventory,cmd.item);
  if(!item) throw new Error('Inventory item is unavailable');
  const current=Number(item.values.quantity||0);
  const next=current+cmd.quantity;
  if(!Number.isSafeInteger(next)||next<0) throw new Error('Stock cannot go below zero');
  const before={...item,values:{...item.values}};
  item.values.quantity=String(next);
  item.version++;
  item.updatedAt=now;
  item.deviceId=cmd.deviceId;
  item.fieldClocks.quantity={at:now,deviceId:cmd.deviceId,id:cmd.id};
  const entry={id:cmd.id,item:cmd.item,date:cmd.date,quantity:cmd.quantity,balance:next,memo:textField(cmd.memo??'','memo')};
  (state.stock??=[]).push(entry);
  log(state,actor,now,'adjust','inventory',before,item);
}

function purchaseAction(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Purchase permission denied');
  state.purchases??=[];
  const purchase=state.purchases.find(row=>row.id===cmd.purchase);
  if(cmd.type==='purchase') {
    const item=active(state.collections.inventory,cmd.item);
    const supplier=active(state.collections.suppliers,cmd.supplier);
    const unitCost=numeric(cmd.unitCost,'Unit cost');
    if(!item||!supplier||!unitCost||!Number.isSafeInteger(cmd.quantity)||cmd.quantity<1) throw new Error('Invalid purchase order');
    const amount=numeric(unitCost*cmd.quantity,'Order total');
    state.purchases.push({id:cmd.id,item:item.id,supplier:supplier.id,quantity:cmd.quantity,unitCost,amount,paid:0,
      date:cmd.date,status:'Ordered'});
    log(state,actor,now,'order','purchases',null,state.purchases.at(-1));
    return;
  }
  if(!purchase) throw new Error('Order unavailable');
  const before={...purchase};
  if(cmd.type==='receivePurchase') {
    if(purchase.status!=='Ordered') throw new Error('Order was already received');
    ledger(state,actor,cmd,now,'Journal',twoLines('stockAsset','ap',purchase.amount));
    stockAction(state,actor,{...cmd,item:purchase.item,quantity:purchase.quantity,memo:'Purchase order '+purchase.id},now);
    purchase.status='Received';
    purchase.receivedDate=cmd.date;
  } else {
    const amount=numeric(cmd.amount,'Supplier payment');
    if(purchase.status==='Ordered'||!amount||amount>purchase.amount-purchase.paid) throw new Error('Invalid supplier payment');
    checkCash(cmd.cash);
    ledger(state,actor,cmd,now,'Payment',twoLines('ap',cmd.cash,amount));
    purchase.paid+=amount;
    if(purchase.paid===purchase.amount) purchase.status='Paid';
  }
  log(state,actor,now,cmd.type,'purchases',before,purchase);
}

function reviewOfficeRecord(state,actor,cmd,now) {
  if (!privileged(actor) || !['dealFiles','verifiedMaps'].includes(cmd.section)) throw new Error('Review permission denied');
  const record=active(state.collections[cmd.section],cmd.recordId);
  if (!record || record.version!==cmd.baseVersion || !record.values.attachment) {
    throw new Error('The file changed. Open the latest version and review it again');
  }
  const before={...record};
  record.version++;
  record.updatedAt=now;
  record.officeReview=cmd.approved===true ? {actorId:actor.id,at:now,version:record.version} : null;
  log(state,actor,now,'review',cmd.section,before,record);
}
function payrollAction(state,actor,cmd,now) {
  if (!privileged(actor) || !active(state.collections.staff,cmd.employee) || !reviewDate(cmd.date)) {
    throw new Error('Select a staff member and a valid posting date');
  }
  const amount=numeric(cmd.amount,'Staff payment');
  if (!amount || !['Salary','Advance','Recovery','Commission','Office advance','Office expense settlement','Office cash returned'].includes(cmd.kind)) {
    throw new Error('Invalid staff payment');
  }
  const deduction=numeric(cmd.deduction ?? 0,'Advance deduction');
  const memo=textField(cmd.memo ?? '','reference').trim();
  const entries=state.payroll ?? (state.payroll=[]);
  const issued=entries.find(row=>row.id===cmd.advanceId && row.employee===cmd.employee && row.kind==='Office advance');
  const officeSettlement=['Office expense settlement','Office cash returned'].includes(cmd.kind);
  if (officeSettlement) {
    const remaining=(issued?.amount ?? 0)-entries.filter(row=>row.advanceId===cmd.advanceId)
      .reduce((sum,row)=>sum+row.amount,0);
    if (!issued || cmd.date<issued.date || amount>remaining || !memo) {
      throw new Error('Select an open office advance and enter a valid amount, date and receipt reference');
    }
  }
  if (cmd.kind==='Office advance' && !memo) throw new Error('Enter the purpose of the office advance');
  if (deduction && (cmd.kind!=='Salary' || deduction>amount)) throw new Error('Deduction exceeds salary');
  if (cmd.kind==='Recovery' || deduction) {
    const byDate=new Map([[cmd.date,-(deduction || amount)]]);
    for (const row of entries) {
      if (row.employee!==cmd.employee) continue;
      const change=row.kind==='Advance' ? row.amount : row.kind==='Recovery' ? -row.amount :
        row.kind==='Salary' ? -(row.deduction ?? 0) : 0;
      if (change) byDate.set(row.date,(byDate.get(row.date) ?? 0)+change);
    }
    let balance=0;
    for (const date of [...byDate.keys()].sort()) {
      balance+=byDate.get(date);
      if (date>=cmd.date && balance<0) {
        throw new Error('Recovery exceeds outstanding salary advances on the posting date or conflicts with a later recovery');
      }
    }
  }
  if (cmd.kind!=='Office expense settlement') checkCash(cmd.cash);
  const creditAccount=['Advance','Office advance'].includes(cmd.kind)?'staffAdvance':
    cmd.kind==='Commission'?'commExp':'salaryExpense';
  let lines=twoLines(creditAccount,cmd.cash,amount);
  let type='Payment';
  if (['Recovery','Office cash returned'].includes(cmd.kind)) {
    lines=twoLines(cmd.cash,'staffAdvance',amount);
    type='Receipt';
  }
  if (cmd.kind==='Office expense settlement') {
    lines=twoLines('expense','staffAdvance',amount);
    type='Journal';
  }
  if (deduction) {
    lines=[{accountId:'salaryExpense',debit:amount,credit:0},{accountId:'staffAdvance',debit:0,credit:deduction}];
    if (deduction<amount) lines.push({accountId:cmd.cash,debit:0,credit:amount-deduction});
    else type='Journal';
  }
  ledger(state,actor,cmd,now,type,lines);
  const row={id:cmd.id,employee:cmd.employee,kind:cmd.kind,amount,date:cmd.date,cash:cmd.kind==='Office expense settlement'?'':cmd.cash,
    deduction,memo,advanceId:officeSettlement?issued.id:''};
  entries.push(row);
  log(state,actor,now,'post','payroll',null,row);
}

function cancel(state,actor,cmd,now) {
  if (!privileged(actor)) throw new Error('Cancellation needs owner or admin approval');
  const booking = state.bookings.find(row => row.id === cmd.booking && !row.cancelledAt);
  if (!booking) throw new Error('Booking is unavailable');
  const commissions = state.commissions.filter(row => row.booking === booking.id);
  const deduction = numeric(cmd.deduction,'Cancellation deduction');
  if (deduction > booking.paid) throw new Error('Deduction exceeds payment received');
  const refund = booking.paid - deduction;
  checkCash(cmd.cash);
  const lines = [{accountId:'sales',debit:booking.net,credit:0}];
  const remaining=bookingBalance(booking);
  const fees=bookingGross(booking)-booking.net;
  if (fees) lines.push({accountId:'lateIncome',debit:fees,credit:0});
  if (remaining) lines.push({accountId:'ar',debit:0,credit:remaining});
  if (refund) lines.push({accountId:cmd.cash,debit:0,credit:refund});
  if (deduction) lines.push({accountId:'sales',debit:0,credit:deduction});
  ledger(state,actor,cmd,now,'Journal',lines);
  for (const [index,row] of commissions.entries()) {
    if (row.status === 'Approved' || row.status === 'Paid') {
      const clawback=[{accountId:'commExp',debit:0,credit:row.amount}];
      if (row.amount>row.paid) clawback.push({accountId:'commPay',debit:row.amount-row.paid,credit:0});
      if (row.paid) clawback.push({accountId:'clawbackAr',debit:row.paid,credit:0});
      ledger(state,actor,cmd,now,'Journal',clawback,':clawback:' + index);
    }
    row.status = 'Cancelled';
    row.eligible = false;
  }
  const before = {...booking};
  booking.cancelledAt = now;
  booking.refund = refund;
  booking.deduction = deduction;
  const item = active(state.collections.inventory,booking.item);
  if (item) setItemStatus(state,item,'Available',cmd,now);
  log(state,actor,now,'cancel','booking',before,booking);
}

const plans = {
  Trial:{records:150,users:1,bytes:2000000},
  Basic:{records:5000,users:3,bytes:12000000},
  Pro:{records:100000,users:10,bytes:40000000},
  Enterprise:{records:100000,users:50,bytes:40000000}
};
export {plans};

function visitRequestAction(state,actor,cmd,now) {
  const rows=state.visitRequests ??= [];
  if (cmd.type==='rescheduleVisit') {
    const row=rows.find(item=>item.id===cmd.visitId);
    if (actor.role!=='Client' || !actor.clientId || !row || row.clientId!==actor.clientId ||
        !['Pending','Confirmed'].includes(row.status) ||
        !state.bookings.some(item=>item.id===row.booking && item.client===actor.clientId && !item.cancelledAt)) {
      throw new Error('Visit unavailable');
    }
    if (row.day!==cmd.expectedDay || row.status!==cmd.expectedStatus) throw new Error('Visit changed. Refresh and retry');
    const today=new Date(now+5*3600000).toISOString().slice(0,10);
    if (!reviewDate(cmd.day) || cmd.day<today) throw new Error('Choose today or a future visit date');
    const note=typeof cmd.note==='string' ? cmd.note.trim() : '';
    if (note.length>500) throw new Error('Enter a note of up to 500 characters');
    if (rows.some(other=>other.id!==row.id && other.booking===row.booking && other.status==='Pending')) {
      throw new Error('This booking already has a pending visit request');
    }
    const before={...row};
    Object.assign(row,{day:cmd.day,note,status:'Pending',rescheduledAt:now});
    delete row.decidedAt;
    log(state,actor,now,'reschedule','visitRequests',before,row);
    return;
  }
  if (cmd.type==='requestVisit') {
    if (actor.role!=='Client' || !actor.clientId || !active(state.collections.clients,actor.clientId)) {
      throw new Error('Buyer access required');
    }
    const booking=state.bookings.find(row=>row.id===cmd.booking && row.client===actor.clientId && !row.cancelledAt);
    if (!booking) throw new Error('Booking unavailable');
    const today=new Date(now+5*3600000).toISOString().slice(0,10);
    if (!reviewDate(cmd.day) || cmd.day<today) throw new Error('Choose today or a future visit date');
    const note=typeof cmd.note==='string' ? cmd.note.trim() : '';
    if (note.length>500) throw new Error('Enter a note of up to 500 characters');
    if (rows.some(row=>row.booking===booking.id && row.status==='Pending')) throw new Error('This booking already has a pending visit request');
    const row={id:cmd.id,booking:booking.id,item:booking.item,clientId:actor.clientId,day:cmd.day,note,status:'Pending',createdAt:now};
    rows.push(row);
    log(state,actor,now,'request','visitRequests',null,row);
    return;
  }
  if (!privileged(actor)) throw new Error('Visit approval permission denied');
  const row=rows.find(item=>item.id===cmd.visitId && item.status==='Pending');
  if (!row || !['Confirmed','Declined'].includes(cmd.status)) throw new Error('Visit decision unavailable');
  if (cmd.status==='Confirmed' && !state.bookings.some(booking=>booking.id===row.booking &&
      booking.client===row.clientId && !booking.cancelledAt)) throw new Error('Booking no longer belongs to this buyer');
  const before={...row};
  Object.assign(row,{status:cmd.status,decidedAt:now});
  log(state,actor,now,'decision','visitRequests',before,row);
}

function addEnquiryMessage(state,actor,cmd,now) {
  const row=active(state.collections.enquiries,cmd.recordId);
  if (!row || !permitted(actor,'enquiries','edit') || !visible(actor,'enquiries',row,state)) {
    throw new Error('Enquiry permission denied');
  }
  if (!['Inbound','Outbound','Internal note'].includes(cmd.direction) ||
      !['WhatsApp','Email','Phone','Website','Other'].includes(cmd.channel)) {
    throw new Error('Choose a message direction and channel');
  }
  const body=typeof cmd.body==='string' ? cmd.body.trim() : '';
  if (!body || body.length>2000) throw new Error('Enter a message up to 2,000 characters');
  const messages=row.messages ??= [];
  const entry={id:cmd.id,direction:cmd.direction,channel:cmd.channel,body,at:now,actorId:actor.id};
  messages.push(entry);
  log(state,actor,now,'addMessage','enquiries',null,{enquiryId:row.id,messageId:entry.id,direction:entry.direction});
}

function convertEnquiry(state, actor, cmd, now) {
  const enquiry = (state.collections.enquiries ?? []).find(row => row.id === cmd.recordId && !row.deletedAt);
  if (!enquiry || enquiry.conversion || !permitted(actor,'enquiries','edit') ||
      !visible(actor,'enquiries',enquiry,state)) throw new Error('Enquiry cannot be converted');
  if (!['lead','call','client'].includes(cmd.destination)) throw new Error('Choose a destination');
  const section = cmd.destination === 'client' ? 'clients' : 'leads';
  const {name,phone,email,source,notes,assigned} = enquiry.values;
  const patch = {name,phone:phone || '',email:email || '',notes:notes || ''};
  if (section === 'leads') Object.assign(patch,{source:source || 'Other',assigned:assigned || actor.id});
  const recordId = cmd.id;
  const rows = state.collections[section] ?? [];
  if (rows.some(row=>row.id===recordId)) throw new Error('Conversion record already exists');
  recordCommand(state,actor,{...cmd,type:'upsert',section,recordId,baseVersion:0,patch},now);
  const target = state.collections[section].find(row=>row.id===recordId);
  target.enquiryOrigin = {id:enquiry.id,source:source || 'Other'};
  if (cmd.destination === 'call') {
    const followups = state.collections.followups ?? [];
    if (followups.some(row=>row.id===recordId)) throw new Error('Call task already exists');
    recordCommand(state,actor,{...cmd,type:'upsert',section:'followups',recordId,baseVersion:0,
      patch:{name:('Call '+name).slice(0,160),lead:recordId,assigned:assigned || actor.id,due:cmd.date,
        status:'Pending',notes:'Created from Online Enquiries'}},now);
  }
  enquiry.conversion = {section,recordId,date:cmd.date};
  enquiry.updatedAt = now;
  enquiry.version++;
  log(state,actor,now,'convert','enquiries',null,enquiry);
}

function convertWonLead(state,actor,cmd,now) {
  const lead=active(state.collections.leads,cmd.leadId);
  if (!lead || !visible(actor,'leads',lead,state) || lead.values.stage!=='Won') {
    throw new Error('Only active won leads can be converted');
  }
  if (!permitted(actor,'leads','view') || !permitted(actor,'clients','add')) {
    throw new Error('Lead conversion permission denied');
  }
  const savedClient=active(state.collections.clients,cmd.recordId);
  if (lead.convertedClientId) {
    if (lead.convertedClientId===cmd.recordId && savedClient && visible(actor,'clients',savedClient,state)) return;
    const previousClient=(state.collections.clients ?? []).find(client=>client.id===lead.convertedClientId);
    const canReplace=cmd.useExisting===true && cmd.replaceClientId===lead.convertedClientId &&
      previousClient?.deletedAt && now-previousClient.deletedAt>30*86400000;
    if (!canReplace) throw new Error('This lead is already linked to a client. Sync and reopen the lead.');
  }
  if (lead.version!==cmd.expectedLeadVersion) throw new Error('Lead changed. Sync and reopen it.');
  if (cmd.useExisting===true) {
    if (!savedClient || !permitted(actor,'clients','view') || !visible(actor,'clients',savedClient,state)) {
      throw new Error('Selected client is no longer available');
    }
  } else {
    if (!/^lead-client-[a-f0-9]{64}$/.test(cmd.recordId)) throw new Error('Invalid lead client ID');
    const patch=Object.fromEntries(Object.entries(lead.values).filter(([field])=>Object.hasOwn(modules.clients.fields,field)));
    recordCommand(state,actor,{...cmd,type:'upsert',section:'clients',baseVersion:0,createClientOnce:true,patch},now);
  }
  const before={...lead};
  lead.convertedClientId=cmd.recordId;
  lead.updatedAt=now;
  lead.version++;
  log(state,actor,now,'linkClient','leads',before,lead);
}

export function applyCommand(previous,actor,cmd,now,track = true) {
  if (!actor || actor.disabled || actor.companyId !== previous.companyId ||
      cmd.companyId !== previous.companyId) throw new Error('Company access denied');
  if (!/^[a-zA-Z0-9-]{8,100}$/.test(cmd.id) || !/^[a-zA-Z0-9-]{8,100}$/.test(cmd.deviceId)) throw new Error('Invalid command');
  if (cmd.recordId && !/^[a-zA-Z0-9-]{8,100}$/.test(cmd.recordId)) throw new Error('Invalid record');
  const known = Object.hasOwn(previous.operations,cmd.id) ? previous.operations[cmd.id] : null;
  if (known) {
    if (known !== actor.id) throw new Error('Command ID already used');
    return previous;
  }
  if (previous.subscription.expires && now > previous.subscription.expires &&
      !['theme','billingRequest'].includes(cmd.type)) throw new Error('Subscription expired. Workspace is read-only.');
  const commandModules={book:'booking',holdPlot:'booking',releasePlot:'booking',receipt:'payments',cancel:'booking',transfer:'booking',lateFee:'booking',
    decide:'approvals',approveCommission:'commissions',payout:'commissions',voucher:'vouchers',
    close:'vouchers',account:'accounts',expense:'expenses',purchase:'purchases',receivePurchase:'purchases',
    payPurchase:'purchases',payroll:'payroll',saveReport:'reportViews',stock:'stock',convertWonLead:'clients'};
  const section = ['upsert','delete','restore','reviewOfficeRecord'].includes(cmd.type) ? cmd.section : commandModules[cmd.type];
  if (!planAllows(previous.subscription.plan,section)) {
    throw new Error('Module is unavailable on this plan');
  }
  const state = JSON.parse(JSON.stringify(previous));
  if (['importBank','matchBank','submitClose','decideClose'].includes(cmd.type)) financeReview(state,actor,cmd,now);
  else if (['upsert','delete','restore'].includes(cmd.type)) recordCommand(state,actor,cmd,now);
  else if (['requestVisit','rescheduleVisit','decideVisit'].includes(cmd.type)) visitRequestAction(state,actor,cmd,now);
  else if (cmd.type === 'addEnquiryMessage') addEnquiryMessage(state,actor,cmd,now);
  else if (cmd.type === 'convertEnquiry') convertEnquiry(state,actor,cmd,now);
  else if (cmd.type === 'convertWonLead') convertWonLead(state,actor,cmd,now);
  else if (['holdPlot','releasePlot'].includes(cmd.type)) plotHoldAction(state,actor,cmd,now);
  else if (cmd.type === 'book') book(state,actor,cmd,now);
  else if (cmd.type === 'receipt') receipt(state,actor,cmd,now);
  else if (cmd.type === 'lateFee') lateFeeAction(state,actor,cmd,now);
  else if (cmd.type === 'transfer') transfer(state,actor,cmd,now);
  else if (cmd.type === 'decide') {
    if (!privileged(actor)) throw new Error('Approval permission denied');
    const row=state.approvals?.find(item=>item.id===cmd.approval&&item.status==='Pending');
    if (!row) throw new Error('Approval unavailable');
    const before={...row};
    if (cmd.approve === true) {
      book(state,actor,{...row.request,requestedBy:row.requestedBy},now,true);
      state.bookings.at(-1).createdBy=row.requestedBy;
    }
    row.status=cmd.approve===true?'Approved':'Rejected';
    row.decidedAt=now;
    log(state,actor,now,'decide','approvals',before,row);
  }
  else if (cmd.type === 'expense') expenseAction(state,actor,cmd,now);
  else if (cmd.type === 'stock') stockAction(state,actor,cmd,now);
  else if (['purchase','receivePurchase','payPurchase'].includes(cmd.type)) purchaseAction(state,actor,cmd,now);
  else if (cmd.type==='reviewOfficeRecord') reviewOfficeRecord(state,actor,cmd,now);
  else if (cmd.type === 'payroll') payrollAction(state,actor,cmd,now);
  else if (cmd.type === 'saveReport') {
    if (!permitted(actor,'vouchers','view')) throw new Error('Reports permission denied');
    state.reportViews ??= {};
    const mine=state.reportViews[actor.id] ?? (state.reportViews[actor.id]=[]);
    const name=textField(cmd.name,'name');
    if(!name.trim()||mine.length>=40) throw new Error('Enter a name or remove unused reports');
    mine.push({id:cmd.id,name,from:cmd.from??'',to:cmd.to??''});
  }
  else if (cmd.type === 'cancel') cancel(state,actor,cmd,now);
  else if (['approveCommission','payout'].includes(cmd.type)) commissionAction(state,actor,cmd,now);
  else if (cmd.type === 'voucher') {
    if (!permitted(actor,'vouchers','add')) throw new Error('Voucher permission denied');
    state.manualVoucherIds ??= [];
    if (cmd.reversalOf && !state.manualVoucherIds.includes(cmd.reversalOf)) throw new Error('Use the original workflow to correct a linked posting');
    ledger(state,actor,cmd,now,cmd.kind,cmd.lines,'',cmd.reversalOf ?? null);
    state.manualVoucherIds.push(cmd.id);
  } else if (cmd.type === 'close') {
    if (!privileged(actor) || !/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(cmd.period)) throw new Error('Invalid period or permission');
    const collection = cmd.period.length === 4 ? state.closedYears : state.closedMonths;
    if (!collection.includes(cmd.period)) collection.push(cmd.period);
    log(state,actor,now,'close','vouchers',null,cmd.period);
  } else if (cmd.type === 'account') {
    if (!privileged(actor) || !['Asset','Liability','Equity','Income','Expense'].includes(cmd.kind) ||
        typeof cmd.name !== 'string' || !cmd.name.trim() || cmd.name.length > 100) throw new Error('Invalid account or permission');
    const account = {id:cmd.id,name:cmd.name,type:cmd.kind};
    state.accounts.push(account);
    log(state,actor,now,'add','accounts',null,account);
  } else if (cmd.type === 'displayName') {
    const name = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    if (!name || name.length > 60 || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('Enter a display name of 1 to 60 characters');
    state.displayNames = {...state.displayNames,[actor.id]:name};
  } else if (cmd.type === 'theme') {
    const theme = cmd.theme;
    if (!theme || typeof theme !== 'object' || JSON.stringify(theme).length > 2000) throw new Error('Invalid theme');
    state.themes[actor.id] = theme;
  } else if (cmd.type === 'settings') {
    if (!privileged(actor)) throw new Error('Settings permission denied');
    if (typeof cmd.name !== 'string' || !cmd.name.trim() || cmd.name.length > 100 ||
      !/^[A-Z]{3}$/.test(cmd.currency) || !Number.isInteger(cmd.discountThreshold) ||
      cmd.discountThreshold < 0 || cmd.discountThreshold > 100) throw new Error('Invalid company settings');
    if (cmd.currency !== state.currency && state.vouchers.length) {
      throw new Error('Currency cannot change once finance entries have been posted');
    }
    state.name = cmd.name;
    state.currency = cmd.currency;
    state.settings.discountThreshold = cmd.discountThreshold;
    if (cmd.commissionRule) {
      evaluateCommissions({net:1000000,paid:0,rule:{trigger:cmd.commissionRule.trigger,
        levels:[{...cmd.commissionRule.dealer,payeeId:'test'},...(cmd.commissionRule.levels ?? [])]}});
      state.settings.commissionRule = cmd.commissionRule;
    }
    if(cmd.lateFee!==undefined) {
      if (!Number.isInteger(cmd.lateFee.days)||cmd.lateFee.days<1||cmd.lateFee.days>365) throw new Error('Invalid late-fee timing');
      state.settings.lateFee={days:cmd.lateFee.days,amount:numeric(cmd.lateFee.amount,'Late fee')};
    }
    if (cmd.logo !== undefined) {
      if (cmd.logo && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(cmd.logo)) throw new Error('Invalid logo');
      state.settings.logo = textField(cmd.logo,'cover');
    }
    if (cmd.alerts && typeof cmd.alerts.enabled === 'boolean' && typeof cmd.alerts.body === 'string' &&
        cmd.alerts.body.length <= 4000) state.settings.alerts = cmd.alerts;
    log(state,actor,now,'edit','settings',previous.settings,state.settings);
  } else if (cmd.type === 'billingRequest') {
    if (actor.role !== 'Owner' || !Object.hasOwn(plans,cmd.plan)) throw new Error('Billing permission denied');
    state.subscription = {...state.subscription,request:{plan:cmd.plan,at:now,
      method:textField(cmd.method,'method'),reference:textField(cmd.reference,'reference'),
      proof:textField(cmd.proof ?? '','attachment')}};
  } else throw new Error('Unknown command');

  const limit = plans[state.subscription.plan] ?? plans.Pro;
  const count = Object.values(state.collections).reduce((sum, rows) => sum + rows.length, 0) + state.bookings.length;
  if (count > limit.records) throw new Error('Plan record limit reached');
  if (track) state.operations[cmd.id] = actor.id;
  state.revision++;
  state.changedAt = now;
  return state;
}

export function bookingGross(booking) {
  return booking.schedule.reduce((sum,row)=>addMinorUnits(sum,row.fee??0),booking.net);
}

export function bookingBalance(booking) {
  return booking.cancelledAt?0:bookingGross(booking)-booking.paid;
}

export function scheduleBalances(booking) {
  const scheduled = booking.schedule.reduce((sum,row) => sum + row.amount, 0);
  let remaining = Math.max(0,booking.paid - (booking.token ?? booking.net - scheduled));
  return booking.schedule.map(row => {
    const fee=row.fee??0;
    const paid = Math.min(remaining,row.amount+fee);
    remaining -= paid;
    return {...row,fee,paid,balance:row.amount+fee-paid};
  });
}

export function campaignReport(workspace, from='', through='') {
  const records=section=>(workspace.collections?.[section] ?? []).filter(row=>!row.deletedAt);
  const inside=day=>day && (!from || day>=from) && (!through || day<=through);
  const blank=(id,name)=>({id,name,leads:0,visits:0,converted:0,bookings:0,spend:0});
  const rows=new Map(records('campaigns').map(row=>[row.id,blank(row.id,row.values.name)]));
  const unattributed=blank('', 'Unattributed');
  const group=id=>rows.get(id) ?? unattributed;
  const leads=new Map(records('leads').map(row=>[row.id,row.values.campaign]));
  const bookings=(workspace.bookings ?? []).filter(row=>!row.cancelledAt);
  const converted=new Map(bookings.filter(row=>row.salesVisitId && (!through || row.date<=through))
    .map(row=>[row.salesVisitId,row]));
  for (const row of records('leads')) {
    if (Number.isFinite(row.createdAt) && inside(new Date(row.createdAt+5*3600000).toISOString().slice(0,10))) {
      group(row.values.campaign).leads++;
    }
  }
  for (const row of records('salesVisits')) {
    if (row.values.status!=='Completed' || !inside(row.values.due)) continue;
    const booking=converted.get(row.id);
    const campaign=group(booking ? booking.campaignId : leads.get(row.values.lead));
    campaign.visits++;
    if (booking) campaign.converted++;
  }
  for (const row of bookings) if (inside(row.date)) group(row.campaignId).bookings++;
  for (const row of records('campaignSpend')) {
    if (inside(row.values.due)) group(row.values.campaign).spend+=Math.round(Number(row.values.amount)*100);
  }
  const report=[...rows.values(),unattributed];
  const total=blank('', 'Total');
  for (const row of report) {
    for (const key of ['leads','visits','converted','bookings','spend']) total[key]+=row[key];
  }
  return {rows:report,total};
}

export function officeForecast(workspace, today) {
  const periods=new Map();
  function add(day,key,amount) {
    if (!day || !amount) return;
    const month=day<today?'Overdue':day.slice(0,7);
    if (!periods.has(month)) periods.set(month,{month,incoming:0,outgoing:0});
    periods.get(month)[key]+=amount;
  }
  for (const booking of workspace.bookings ?? []) {
    if (booking.cancelledAt) continue;
    for (const due of scheduleBalances(booking)) add(due.due,'incoming',due.balance);
  }
  for (const row of workspace.collections.officePayments ?? []) {
    if (!row.deletedAt && row.values.status==='Planned') {
      add(row.values.due,'outgoing',Math.round(Number(row.values.amount)*100));
    }
  }
  return [...periods.values()].sort((a,b)=>a.month===b.month?0:a.month==='Overdue'?-1:b.month==='Overdue'?1:a.month.localeCompare(b.month));
}
