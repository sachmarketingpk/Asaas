export function voiceCommand(text) {
  const words=String(text).normalize('NFKC').toLowerCase().replace(/[،۔!?.]/g,'').trim().replace(/\s+/g,' ');
  if (/^(stop|band karo|بند کرو|روک دو)$/.test(words)) return 'stop';
  if (/^(briefing|play briefing|aaj ke follow.?ups sunao|فالو اپ سناؤ|آج کے فالو اپ سناؤ)$/.test(words)) return 'play';
  const routes={
    'leads kholo':'leads','لیڈز کھولو':'leads','inventory kholo':'inventory','انوینٹری کھولو':'inventory',
    'dashboard kholo':'dashboard','ڈیش بورڈ کھولو':'dashboard','follow ups dikhao':'followups',
    'followups dikhao':'followups','overdue dikhao':'overdue','اوور ڈیو دکھاؤ':'overdue','فالو اپ دکھاؤ':'followups'
  };
  return Object.hasOwn(routes,words) ? routes[words] : '';
}

export function briefingRows(rows,date) {
  return rows.filter(row=>!row.deletedAt && row.values.status!=='Done' && row.values.due && row.values.due<=date)
    .sort((a,b)=>a.values.due.localeCompare(b.values.due) || String(a.values.name).localeCompare(String(b.values.name)));
}

export function speakOffice(text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
  window.speechSynthesis.cancel();
  const speech=new SpeechSynthesisUtterance(text);
  speech.lang='en-PK';
  window.speechSynthesis.speak(speech);
  return true;
}
