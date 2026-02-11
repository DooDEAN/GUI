const uvFileInput = document.getElementById('uvFile');
const irFileInput = document.getElementById('irFile');
const showR = document.getElementById('showR');
const showT = document.getElementById('showT');
const showA = document.getElementById('showA');
const normalize = document.getElementById('normalize');
const refMultiplier = document.getElementById('refMultiplier');
const plotBtn = document.getElementById('plotBtn');
const clearBtn = document.getElementById('clearBtn');
const statusEl = document.getElementById('status');

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function setStatus(message, type = '') {
  statusEl.className = `status ${type}`.trim();
  statusEl.textContent = message;
}

function parseNumericRows(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows = [];
  for (const line of lines) {
    const tokens = line
      .replace(/,/g, ' ')
      .split(/\s+/)
      .map((t) => Number.parseFloat(t))
      .filter((n) => Number.isFinite(n));

    if (tokens.length >= 3) {
      rows.push(tokens.slice(0, 3));
    }
  }

  return rows;
}

async function loadFile(file) {
  if (!file) return null;
  const text = await file.text();
  const rows = parseNumericRows(text);
  if (!rows.length) {
    throw new Error(`${file.name}: 숫자 데이터(최소 3열)를 찾지 못했습니다.`);
  }
  return rows;
}

function normalizeArray(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 0);
  return values.map((v) => (v - min) / (max - min));
}

function buildSpectrum(rows, isUv, refScale) {
  const data = rows
    .map(([x, r, t]) => {
      const wavelengthUm = isUv ? x / 1000 : x;
      const reflectance = clamp01((r / (r > 1 ? 100 : 1)) * (isUv ? refScale : 1));
      const transmittance = clamp01(t / (t > 1 ? 100 : 1));
      const absorptivity = clamp01(1 - reflectance - transmittance);

      return {
        wavelengthUm,
        reflectance,
        transmittance,
        absorptivity,
      };
    })
    .filter((d) => d.wavelengthUm > 0)
    .sort((a, b) => a.wavelengthUm - b.wavelengthUm);

  return data;
}

function mergeUvIr(uv, ir) {
  return [...uv, ...ir].sort((a, b) => a.wavelengthUm - b.wavelengthUm);
}

function toTrace(name, color, x, y, axis = 'y') {
  return {
    x,
    y,
    mode: 'lines',
    name,
    line: { color, width: 2 },
    yaxis: axis,
  };
}

function renderPlot(data) {
  const x = data.map((d) => d.wavelengthUm);
  let r = data.map((d) => d.reflectance);
  let t = data.map((d) => d.transmittance);
  let a = data.map((d) => d.absorptivity);

  if (normalize.checked) {
    r = normalizeArray(r);
    t = normalizeArray(t);
    a = normalizeArray(a);
  }

  const traces = [];
  if (showR.checked) traces.push(toTrace('Reflectance', '#2563eb', x, r, 'y'));
  if (showT.checked) traces.push(toTrace('Transmittance', '#16a34a', x, t, 'y'));
  if (showA.checked) traces.push(toTrace('Absorptivity/Emissivity', '#dc2626', x, a, 'y2'));

  if (!traces.length) {
    throw new Error('최소 하나 이상의 표시 항목(반사율/투과율/흡수율)을 선택해 주세요.');
  }

  const layout = {
    margin: { l: 60, r: 60, t: 40, b: 55 },
    paper_bgcolor: '#ffffff',
    plot_bgcolor: '#f8fafc',
    legend: { orientation: 'h', x: 0, y: 1.08 },
    xaxis: {
      title: 'Wavelength (μm)',
      range: [0.3, 20],
      gridcolor: '#e2e8f0',
      zeroline: false,
    },
    yaxis: {
      title: 'Reflectance / Transmittance',
      range: [0, 1],
      gridcolor: '#e2e8f0',
      zeroline: false,
    },
    yaxis2: {
      title: 'Absorptivity / Emissivity',
      overlaying: 'y',
      side: 'right',
      range: [0, 1],
      showgrid: false,
      zeroline: false,
    },
    shapes: [
      {
        type: 'line',
        x0: 2.5,
        x1: 2.5,
        y0: 0,
        y1: 1,
        yref: 'paper',
        line: { color: '#ef4444', width: 1.5, dash: 'dot' },
      },
    ],
    annotations: [
      {
        x: 1.4,
        y: 1.06,
        xref: 'x',
        yref: 'paper',
        showarrow: false,
        text: 'UV-VIS (0.3–2.5 μm)',
        font: { size: 12 },
      },
      {
        x: 9,
        y: 1.06,
        xref: 'x',
        yref: 'paper',
        showarrow: false,
        text: 'Mid-IR (2.5–20 μm)',
        font: { size: 12 },
      },
    ],
  };

  Plotly.newPlot('plot', traces, layout, { responsive: true });
}

plotBtn.addEventListener('click', async () => {
  try {
    setStatus('파일을 읽는 중입니다...');
    const uvRows = await loadFile(uvFileInput.files[0]);
    const irRows = await loadFile(irFileInput.files[0]);

    if (!uvRows && !irRows) {
      throw new Error('UV-VIS 또는 Mid-IR 파일 중 최소 하나를 선택해 주세요.');
    }

    const refScale = Number.parseFloat(refMultiplier.value);
    if (!Number.isFinite(refScale) || refScale < 0 || refScale > 1) {
      throw new Error('Reference 절대 반사율 배율은 0~1 사이 숫자로 입력해 주세요.');
    }

    const uvSpectrum = uvRows ? buildSpectrum(uvRows, true, refScale) : [];
    const irSpectrum = irRows ? buildSpectrum(irRows, false, 1) : [];
    const merged = mergeUvIr(uvSpectrum, irSpectrum);

    if (!merged.length) {
      throw new Error('유효한 데이터 포인트가 없습니다. 파일 형식을 확인해 주세요.');
    }

    renderPlot(merged);
    setStatus(`그래프 생성 완료: 총 ${merged.length}개 포인트`, 'success');
  } catch (err) {
    setStatus(err.message, 'error');
  }
});

clearBtn.addEventListener('click', () => {
  uvFileInput.value = '';
  irFileInput.value = '';
  refMultiplier.value = '1';
  showR.checked = true;
  showT.checked = true;
  showA.checked = true;
  normalize.checked = true;
  Plotly.purge('plot');
  setStatus('초기화 완료.');
});
