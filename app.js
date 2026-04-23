const fileInput = document.getElementById('fileInput');
const sheetUrlInput = document.getElementById('sheetUrl');
const loadSheetBtn = document.getElementById('loadSheetBtn');
const statusNode = document.getElementById('status');
const controls = document.getElementById('controls');
const careerFilter = document.getElementById('careerFilter');
const searchInput = document.getElementById('searchInput');
const printBtn = document.getElementById('printBtn');
const summaryPanel = document.getElementById('summaryPanel');
const summaryCards = document.getElementById('summaryCards');
const tablePanel = document.getElementById('tablePanel');
const tableHead = document.querySelector('#studentsTable thead');
const tableBody = document.querySelector('#studentsTable tbody');

const dataUploadContent = document.getElementById('dataUploadContent');
const dataLoadedSummary = document.getElementById('dataLoadedSummary');
const loadedStatusText = document.getElementById('loadedStatusText');
const changeDataBtn = document.getElementById('changeDataBtn');

if (changeDataBtn) {
  changeDataBtn.addEventListener('click', () => {
    dataUploadContent.hidden = false;
    dataLoadedSummary.hidden = true;
  });
}

let allRows = [];
let columns = [];
let careerColumn = '';

const CAREER_CANDIDATES = ['carrera', 'especialidad', 'curso', 'programa'];
const EXPECTED_COLUMNS = [
  'Orden',
  'Nombre y apellido',
  'DNI',
  'Fecha nac.',
  'Teléfono',
  'Email',
  'Dirección',
  'Ciudad',
  'Título secundario',
  'Año egreso',
  'Carrera',
];

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function hasUsefulHeaders(cols) {
  return cols.some((col) => {
    const val = normalize(col);
    return val && !val.startsWith('columna_') && !/^column\d+$/i.test(val);
  });
}

function shortenCareerName(name) {
  return String(name)
    .replace(/tecnicatura superior en/i, 'Tec. Sup.')
    .replace(/tecnicatura en/i, 'Tec.')
    .replace(/profesorado de educación/i, 'Prof. Educ.')
    .replace(/profesorado de/i, 'Prof.')
    .replace(/profesorado en/i, 'Prof.');
}

function renameColumnsByOrder(cols) {
  return cols.map((col, idx) => EXPECTED_COLUMNS[idx] || col || `Columna ${idx + 1}`);
}

function detectCareerColumn(cols) {
  const normalizedCols = cols.map((c) => normalize(c));
  for (const candidate of CAREER_CANDIDATES) {
    const idx = normalizedCols.findIndex((c) => c.includes(candidate));
    if (idx !== -1) return cols[idx];
  }

  const fallbackIdx = Math.min(10, cols.length - 1);
  return cols[fallbackIdx] ?? cols[0] ?? '';
}

function toRowsFromObjects(objects) {
  if (!objects.length) return { rows: [], cols: [] };

  let cols = Object.keys(objects[0]);
  if (!hasUsefulHeaders(cols)) {
    cols = renameColumnsByOrder(cols);
  }

  const rows = objects.map((obj) => {
    const sourceValues = Object.values(obj);
    const row = {};

    cols.forEach((c, idx) => {
      const originalKey = Object.keys(obj)[idx];
      row[c] = obj[originalKey] ?? sourceValues[idx] ?? '';
    });

    return row;
  });

  return { rows, cols };
}

function formatCellValue(value) {
  if (value instanceof Date) {
    const day = String(value.getDate()).padStart(2, '0');
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const year = value.getFullYear();
    return `${day}/${month}/${year}`;
  }
  if (typeof value === 'string' && value.match(/^\w{3} \w{3} \d{2} \d{4}/)) {
    const d = new Date(value);
    if (!isNaN(d)) {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  }
  return String(value ?? '');
}

function sanitizeCell(value) {
  return formatCellValue(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function render() {
  const selectedCareer = careerFilter.value;
  const searchTerm = searchInput.value.trim().toLowerCase();

  const rowsMatchingSearch = allRows.filter((row) => {
    if (searchTerm) {
      return columns.some(col => String(row[col] ?? '').toLowerCase().includes(searchTerm));
    }
    return true;
  });

  const filteredRows = rowsMatchingSearch.filter((row) => {
    const matchesCareer = selectedCareer === '__ALL__' || (String(row[careerColumn] ?? '').trim() || 'Sin carrera') === selectedCareer;
    return matchesCareer;
  });

  const counts = rowsMatchingSearch.reduce((acc, row) => {
    const key = String(row[careerColumn] ?? 'Sin carrera').trim() || 'Sin carrera';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  summaryCards.innerHTML = '';
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .forEach(([career, count]) => {
      const card = document.createElement('article');
      card.className = `card ${selectedCareer === career ? 'selected-card' : ''}`;
      card.innerHTML = `<h3 title="${sanitizeCell(career)}">${sanitizeCell(shortenCareerName(career))}</h3><p>${count}</p>`;
      card.addEventListener('click', () => {
        careerFilter.value = career;
        render();
      });
      summaryCards.appendChild(card);
    });

  tableHead.innerHTML = `<tr>${columns.map((c) => `<th>${sanitizeCell(c)}</th>`).join('')}</tr>`;
  tableBody.innerHTML = filteredRows
    .map(
      (row) =>
        `<tr>${columns.map((col) => {
          const val = row[col];
          const isPhone = col.toLowerCase().includes('celular') || col.toLowerCase().includes('teléfono') || col.toLowerCase().includes('telefono');
          if (isPhone && val) {
            const cleanPhone = String(val).replace(/\\D/g, '');
            return `<td><a href="https://wa.me/${cleanPhone}" target="_blank" style="color: var(--primary-color); text-decoration: none; font-weight: 500;">${sanitizeCell(val)}</a></td>`;
          }
          return `<td>${sanitizeCell(val)}</td>`;
        }).join('')}</tr>`,
    )
    .join('');

  statusNode.textContent = `Registros: ${allRows.length}. Mostrando: ${filteredRows.length}. Carrera detectada: "${careerColumn}".`;
}

function prepareInterface() {
  const uniqueCareers = Array.from(
    new Set(allRows.map((row) => String(row[careerColumn] ?? '').trim() || 'Sin carrera')),
  ).sort((a, b) => a.localeCompare(b));

  careerFilter.innerHTML = '<option value="__ALL__">Todas las carreras</option>';
  uniqueCareers.forEach((career) => {
    const opt = document.createElement('option');
    opt.value = career;
    opt.textContent = shortenCareerName(career);
    careerFilter.appendChild(opt);
  });

  if (dataUploadContent && dataLoadedSummary) {
    dataUploadContent.hidden = true;
    dataLoadedSummary.hidden = false;
    loadedStatusText.textContent = `Archivo cargado exitosamente. Se encontraron ${allRows.length} inscriptos.`;
  }

  controls.hidden = false;
  summaryPanel.hidden = false;
  tablePanel.hidden = false;
  render();
}

function loadRows(rows, cols) {
  if (!rows.length || !cols.length) {
    statusNode.textContent = 'No se encontraron filas en la fuente de datos.';
    return;
  }

  allRows = rows;
  // Eliminamos "Marca temporal" y las últimas 2 columnas solicitadas
  let filteredCols = cols.filter(c => !c.toLowerCase().includes('marca temporal'));
  if (filteredCols.length >= 2) {
    filteredCols = filteredCols.slice(0, -2);
  }
  columns = filteredCols;
  careerColumn = detectCareerColumn(columns);
  prepareInterface();
}

async function readFile(file) {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { cellDates: true });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const objects = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
  return toRowsFromObjects(objects);
}

function parseGoogleSheetUrl(url) {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const spreadsheetId = match[1];
  const parsed = new URL(url);
  const gid = parsed.searchParams.get('gid') || '0';
  return { spreadsheetId, gid };
}

async function loadGoogleSheet(url) {
  const parsed = parseGoogleSheetUrl(url);
  if (!parsed) {
    throw new Error('No se pudo leer el ID de la URL del Google Sheet.');
  }

  const { spreadsheetId, gid } = parsed;
  const endpoint = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?gid=${gid}&tqx=out:json`;
  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error('No se pudo descargar la hoja. Verificá permisos de lectura.');
  }

  const text = await response.text();
  const jsonText = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const payload = JSON.parse(jsonText);

  let cols = payload.table.cols.map((c, idx) => c.label || `columna_${idx + 1}`);
  if (!hasUsefulHeaders(cols)) {
    cols = renameColumnsByOrder(cols);
  }

  const rows = payload.table.rows.map((r) => {
    const rowObj = {};
    cols.forEach((c, idx) => {
      rowObj[c] = r.c?.[idx]?.v ?? '';
    });
    return rowObj;
  });

  return { rows, cols };
}

fileInput.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    statusNode.textContent = 'Leyendo archivo...';
    const { rows, cols } = await readFile(file);
    loadRows(rows, cols);
  } catch (error) {
    statusNode.textContent = `Error leyendo archivo: ${error.message}`;
  }
});

loadSheetBtn.addEventListener('click', async () => {
  const url = sheetUrlInput.value.trim();
  if (!url) {
    statusNode.textContent = 'Pegá un link de Google Sheet primero.';
    return;
  }

  try {
    statusNode.textContent = 'Descargando Google Sheet...';
    const { rows, cols } = await loadGoogleSheet(url);
    loadRows(rows, cols);
  } catch (error) {
    statusNode.textContent = `Error con Google Sheet: ${error.message}`;
  }
});

function titleCase(str) {
  return str.toLowerCase().replace(/\b\w/g, s => s.toUpperCase());
}

function preparePrint(printAll = false) {
  const printArea = document.getElementById('printArea');
  const selectedCareer = printAll ? '__ALL__' : careerFilter.value;
  const searchTerm = searchInput.value.trim().toLowerCase();

  const rowsMatchingSearch = allRows.filter((row) => {
    if (searchTerm && !printAll) {
      return columns.some(col => String(row[col] ?? '').toLowerCase().includes(searchTerm));
    }
    return true;
  });

  let html = '';

  const renderTable = (careerName, rows) => {
    const nameCol = columns.find(c => c.toLowerCase().includes('nombre') || c.toLowerCase().includes('apellido')) || columns[0];
    const sortedRows = [...rows].sort((a, b) => String(a[nameCol] ?? '').localeCompare(String(b[nameCol] ?? '')));
    const prettyCareer = titleCase(careerName);

    const cityCol = columns.find(c => c.toLowerCase().includes('ciudad') || c.toLowerCase().includes('localidad'));
    let citiesText = '';
    if (cityCol) {
      const cityCounts = sortedRows.reduce((acc, row) => {
        const city = titleCase(String(row[cityCol] ?? '').trim()) || 'Sin ciudad';
        acc[city] = (acc[city] || 0) + 1;
        return acc;
      }, {});
      citiesText = Object.entries(cityCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([city, count]) => `<b>${sanitizeCell(city)}:</b> ${count}`)
        .join(' &middot; ');
    }

    let tableHtml = `<div class="print-career-section">
      <table class="print-table">
        <thead>
          <tr>
            <th colspan="${columns.length}" class="print-table-title-cell">
              <h2>${sanitizeCell(prettyCareer)} (${sortedRows.length} alumnos)</h2>
              ${citiesText ? `<p class="print-cities-summary">Residencia: ${citiesText}</p>` : ''}
            </th>
          </tr>
          <tr>${columns.map(c => `<th>${sanitizeCell(c)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${sortedRows.map(row => `<tr>${columns.map(c => {
            let val = row[c];
            if (c.toLowerCase().includes('carrera')) {
              val = shortenCareerName(val);
            }
            let inlineStyle = '';
            const lowerC = c.toLowerCase();
            if (lowerC.includes('nombre') || lowerC.includes('apellido')) {
              inlineStyle = ' style="white-space: nowrap; min-width: 140px;"';
            } else if (lowerC.includes('correo') || lowerC.includes('email')) {
              inlineStyle = ' style="word-break: break-all; min-width: 120px;"';
            }
            return `<td${inlineStyle}>${sanitizeCell(val)}</td>`;
          }).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>`;
    return tableHtml;
  };

  if (selectedCareer !== '__ALL__') {
    const careerRows = rowsMatchingSearch.filter(row => (String(row[careerColumn] ?? '').trim() || 'Sin carrera') === selectedCareer);
    html += renderTable(selectedCareer, careerRows);
  } else {
    const grouped = rowsMatchingSearch.reduce((acc, row) => {
      const key = String(row[careerColumn] ?? 'Sin carrera').trim() || 'Sin carrera';
      if (!acc[key]) acc[key] = [];
      acc[key].push(row);
      return acc;
    }, {});
    
    const sortedCareers = Object.keys(grouped).sort();
    for (const career of sortedCareers) {
      html += renderTable(career, grouped[career]);
    }
  }

  printArea.innerHTML = html;
}

const printAllBtn = document.getElementById('printAllBtn');

careerFilter.addEventListener('change', render);
if (searchInput) searchInput.addEventListener('input', render);

printBtn.addEventListener('click', () => {
  preparePrint(false);
  window.print();
});

if (printAllBtn) {
  printAllBtn.addEventListener('click', () => {
    preparePrint(true);
    window.print();
  });
}

window.addEventListener('DOMContentLoaded', async () => {
  try {
    statusNode.textContent = 'Buscando archivo local (INSCRIPCIONES 2026.xlsx o datos.xlsx)...';
    
    let response = await fetch('INSCRIPCIONES 2026.xlsx');
    if (!response.ok) {
      response = await fetch('datos.xlsx');
    }

    if (response.ok) {
      const blob = await response.blob();
      const { rows, cols } = await readFile(blob);
      loadRows(rows, cols);
      return; // Carga exitosa desde archivo local
    }
  } catch (e) {
    console.log('No se encontró archivo local o hubo un error al leerlo. Intentando Google Sheet...', e);
  }

  if (!sheetUrlInput.value) {
    statusNode.textContent = 'No se encontró archivo local ni link de Google Sheet. Subí un archivo.';
    return;
  }
  
  try {
    statusNode.textContent = 'Intentando cargar la hoja de Google por defecto...';
    const { rows, cols } = await loadGoogleSheet(sheetUrlInput.value.trim());
    loadRows(rows, cols);
  } catch {
    statusNode.textContent =
      'No se pudo cargar automáticamente. Podés volver a intentar con el botón o subir un archivo XLSX.';
  }
});
