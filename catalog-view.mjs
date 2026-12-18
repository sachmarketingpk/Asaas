const storageKey = 'asaas-record-view-v1';

export function recordView(section) {
  try {
    return JSON.parse(localStorage.getItem(storageKey))?.[section] === 'list' ? 'list' : 'catalog';
  } catch {
    return 'catalog';
  }
}

export function saveRecordView(section, view) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    const preferences = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    localStorage.setItem(storageKey, JSON.stringify({...preferences, [section]:view}));
  } catch { /* The current screen can still change view. */ }
}

export function applyRecordView(root, view) {
  if (!root) return;
  root.dataset.recordView = view;
  if (view !== 'catalog') return;
  for (const table of root.querySelectorAll('[data-record-layout] > table')) {
    if (table.dataset.catalogReady) continue;
    const header = Array.from(table.tHead?.rows[0]?.cells ?? []);
    const labels = header.map(cell=>cell.textContent.trim());
    table.setAttribute('role','table');
    table.tHead?.setAttribute('role','rowgroup');
    table.tHead?.rows[0]?.setAttribute('role','row');
    header.forEach(cell=>cell.setAttribute('role','columnheader'));
    for (const body of table.tBodies) {
      body.setAttribute('role','rowgroup');
      for (const row of body.rows) {
        row.setAttribute('role','row');
        for (const [index,cell] of Array.from(row.cells).entries()) {
          cell.setAttribute('role','cell');
          cell.dataset.fieldLabel = labels[index] || '';
        }
      }
    }
    table.dataset.catalogReady = 'true';
  }
}

export function recordViewControls(view, action) {
  // Callers supply fixed action identifiers. Labels are kept visible on phones.
  return '<div class="record-view-switch" role="group" aria-label="Record view">'+
    ['catalog','list'].map(mode=>'<button type="button" class="secondary" data-go="'+action+':'+mode+
      '" aria-pressed="'+(view===mode)+'">'+(mode==='catalog'?'Catalog view':'List view')+'</button>').join('')+'</div>';
}
