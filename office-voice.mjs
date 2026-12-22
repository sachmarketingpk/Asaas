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

export function preferredOfficeVoice(voices, preference) {
  const english = voices.filter(voice => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang));
  // SpeechSynthesisVoice exposes names and locale, but no gender field.
  const knownNames = {
    male: /\b(male|daniel|alex|oliver|aaron|fred|george|gordon|lee|rishi|tom)\b/i,
    female: /\b(female|samantha|karen|moira|tessa|serena|fiona|ava|allison|kate|zira|susan|veena)\b/i
  };
  const names=Object.hasOwn(knownNames,preference) ? knownNames[preference] : undefined;
  const matching=names ? english.filter(voice=>names.test(voice.name)) : english;
  const choices=matching.length ? matching : english;
  return choices.find(voice => /premium|enhanced|natural|neural/i.test(voice.name))
    ?? choices.find(voice => /^en[-_](PK|IN|GB)$/i.test(voice.lang))
    ?? choices.find(voice => voice.default)
    ?? choices[0];
}

export function speakOffice(text, onBlocked, preference) {
  const synth=window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return false;
  synth.cancel();
  const speech=new window.SpeechSynthesisUtterance(text);
  const voice=preferredOfficeVoice(synth.getVoices(),preference);
  if (voice) speech.voice=voice;
  speech.lang=voice?.lang ?? 'en-GB';
  speech.rate=0.92;
  const startupCheck=onBlocked ? setTimeout(onBlocked,2500) : undefined;
  speech.onstart=()=>clearTimeout(startupCheck);
  speech.onend=()=>clearTimeout(startupCheck);
  speech.onerror=event=>{
    clearTimeout(startupCheck);
    if (event.error!=='canceled' && event.error!=='interrupted') onBlocked?.();
  };
  try {
    synth.speak(speech);
    return true;
  } catch {
    clearTimeout(startupCheck);
    return false;
  }
}
