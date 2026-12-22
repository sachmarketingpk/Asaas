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

export function preferredOfficeVoice(voices) {
  const english = voices.filter(voice => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang));
  return english.find(voice => /premium|enhanced|natural|neural/i.test(voice.name))
    ?? english.find(voice => /^en[-_](PK|IN|GB)$/i.test(voice.lang))
    ?? english.find(voice => voice.default)
    ?? english[0];
}

export function speakOffice(text, onBlocked) {
  const synth=window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return false;
  synth.cancel();
  const speech=new window.SpeechSynthesisUtterance(text);
  const voice=preferredOfficeVoice(synth.getVoices());
  if (voice) speech.voice=voice;
  speech.lang=voice?.lang ?? 'en-GB';
  speech.rate=0.92;
  speech.onerror=event=>{
    if (event.error!=='canceled' && event.error!=='interrupted') onBlocked?.();
  };
  synth.speak(speech);
  return true;
}
