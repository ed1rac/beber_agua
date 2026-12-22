// Constante do objetivo
const TOTAL_BOTTLES = 9;
const DEFAULT_ML_PER_BOTTLE = 709; // 24oz = ~709ml
const MIN_BOTTLE_ML = 50;
const MAX_BOTTLE_ML = 5000;
const ML_STEP = 50;

// Seleção de elementos do DOM
const waterLevel = document.getElementById('water-level');
const bottleCountEl = document.getElementById('bottle-count');
const litersCountEl = document.getElementById('liters-count');
const addBtn = document.getElementById('add-btn');
const undoBtn = document.getElementById('undo-btn');
const stayTopToggle = document.getElementById('stay-top-toggle');
const closeBtn = document.getElementById('close-btn');
const bottleContainer = document.querySelector('.bottle-container');
const bottleMlInput = document.getElementById('bottle-ml-input');
const decreaseMlBtn = document.getElementById('decrease-ml-btn');
const increaseMlBtn = document.getElementById('increase-ml-btn');

// Period elements
const countMorning = document.getElementById('count-morning');
const countAfternoon = document.getElementById('count-afternoon');
const countNight = document.getElementById('count-night');

let hydrationHistory = [];
let bottleMl = DEFAULT_ML_PER_BOTTLE;

function parseBottleMl(rawValue) {
  const parsed = parseInt(String(rawValue).trim(), 10);
  if (Number.isNaN(parsed)) return null;
  return Math.min(MAX_BOTTLE_ML, Math.max(MIN_BOTTLE_ML, parsed));
}

function setBottleMl(newValue, syncInput = true) {
  const clamped = Math.min(MAX_BOTTLE_ML, Math.max(MIN_BOTTLE_ML, newValue));
  bottleMl = clamped;
  if (syncInput && bottleMlInput) {
    bottleMlInput.value = bottleMl;
  }
  saveData();
  updateUI();
}

/**
 * Persistência de Dados (Local Storage)
 * Mantemos o array completo de timestamps (hydrationHistory)
 * para calcular com precisão os períodos do dia das garrafas tomadas
 */
function loadData() {
  const data = JSON.parse(localStorage.getItem('hydrationDataV2'));
  const today = new Date().toLocaleDateString();

  const isElectron = typeof window.electronAPI !== 'undefined';
  document.body.classList.toggle('is-electron', isElectron);
  document.body.classList.toggle('is-web', !isElectron);

  if (data) {
    if (data.bottleMl !== undefined) {
      const savedMl = parseBottleMl(data.bottleMl);
      if (savedMl !== null) {
        bottleMl = savedMl;
      }
    }
    if (data.stayOnTop !== undefined) {
      stayTopToggle.checked = data.stayOnTop;
      window.electronAPI?.toggleAlwaysOnTop?.(data.stayOnTop);
    }
    if (data.date === today && Array.isArray(data.history)) {
      hydrationHistory = data.history;
    } else {
      hydrationHistory = [];
      saveData();
    }
  } else {
    // Migração de dados do V1
    const oldData = JSON.parse(localStorage.getItem('hydrationData'));
    if (oldData) {
      if (oldData.stayOnTop !== undefined) {
        stayTopToggle.checked = oldData.stayOnTop;
        window.electronAPI?.toggleAlwaysOnTop?.(oldData.stayOnTop);
      }
      if (oldData.date === today && oldData.count > 0) {
         const now = Date.now();
         hydrationHistory = Array(oldData.count).fill(now);
      } else {
         hydrationHistory = [];
      }
    } else {
      hydrationHistory = [];
    }
    saveData();
  }

  if (bottleMlInput) {
    bottleMlInput.value = bottleMl;
  }

  updateUI();
}

function saveData() {
  const today = new Date().toLocaleDateString();
  const data = {
    date: today,
    history: hydrationHistory,
    stayOnTop: stayTopToggle ? stayTopToggle.checked : false,
    bottleMl
  };
  localStorage.setItem('hydrationDataV2', JSON.stringify(data));
}

/**
 * Atualização Visual da Interface
 */
function updateUI() {
  const currentBottles = hydrationHistory.length;
  
  // Ajusta a altura da água com base na proporção lograda, com limite visual de 100%
  const percentage = Math.min((currentBottles / TOTAL_BOTTLES) * 100, 100);
  waterLevel.style.height = `${percentage}%`;
  
  // Atualiza campo de Garrafas e Litros
  bottleCountEl.innerText = currentBottles;
  const totalLiters = (currentBottles * bottleMl) / 1000;
  litersCountEl.innerText = totalLiters.toFixed(2);
  if (addBtn) {
    addBtn.innerText = `Adicionar Garrafa (${bottleMl} ml)`;
  }

  // Excedeu 9 Garrafas = Golden Effect!
  if (currentBottles > TOTAL_BOTTLES) {
    bottleContainer.classList.add('over-goal');
  } else {
    bottleContainer.classList.remove('over-goal');
  }

  // Brilho dos Segmentos da Garrafa
  for (let i = 1; i <= TOTAL_BOTTLES; i++) {
    const segment = document.getElementById(`seg-${i}`);
    if (i <= currentBottles) {
      segment.classList.add('filled');
    } else {
      segment.classList.remove('filled');
    }
  }

  // Estatísticas de Períodos
  let morning = 0;   // 00h - 11h59
  let afternoon = 0; // 12h - 17h59
  let night = 0;     // 18h - 23h59

  hydrationHistory.forEach(timestamp => {
    const hour = new Date(timestamp).getHours();
    if (hour < 12) morning++;
    else if (hour < 18) afternoon++;
    else night++;
  });

  countMorning.innerHTML = `${morning}<small>/3</small>`;
  countAfternoon.innerHTML = `${afternoon}<small>/3</small>`;
  countNight.innerHTML = `${night}<small>/3</small>`;

  // Destaque para bater a meta do período
  countMorning.classList.toggle('success', morning >= 3);
  countAfternoon.classList.toggle('success', afternoon >= 3);
  countNight.classList.toggle('success', night >= 3);
}

// Lida com Adicionar Garrafas
addBtn.addEventListener('click', () => {
  hydrationHistory.push(Date.now()); // Salva o horário milimétrico pra contabilizar o turno
  saveData();
  updateUI();
});

// Lida com a funcionalidade de Desfazer Erro
undoBtn.addEventListener('click', () => {
  if (hydrationHistory.length > 0) {
    hydrationHistory.pop(); // Remove o último registro exatamente de onde o usuário adicionou
    saveData();
    updateUI();
  }
});

// Configuração do volume da garrafa em ml
if (bottleMlInput) {
  bottleMlInput.addEventListener('input', () => {
    const parsed = parseInt(String(bottleMlInput.value).trim(), 10);
    if (!Number.isNaN(parsed) && parsed >= MIN_BOTTLE_ML && parsed <= MAX_BOTTLE_ML) {
      bottleMl = parsed;
      saveData();
      updateUI();
    }
  });

  const normalizeBottleMlInput = () => {
    const sanitized = parseBottleMl(bottleMlInput.value);
    if (sanitized !== null) {
      setBottleMl(sanitized, true);
    } else {
      bottleMlInput.value = bottleMl;
    }
  };

  bottleMlInput.addEventListener('change', normalizeBottleMlInput);
  bottleMlInput.addEventListener('blur', normalizeBottleMlInput);
}

if (decreaseMlBtn) {
  decreaseMlBtn.addEventListener('click', () => {
    setBottleMl(bottleMl - ML_STEP, true);
  });
}

if (increaseMlBtn) {
  increaseMlBtn.addEventListener('click', () => {
    setBottleMl(bottleMl + ML_STEP, true);
  });
}

// Switch de Stay on Top
if (stayTopToggle) {
  stayTopToggle.addEventListener('change', (e) => {
    const isChecked = e.target.checked;
    window.electronAPI?.toggleAlwaysOnTop?.(isChecked);
    saveData();
  });
}

// Fecha a aplicação (apenas desktop)
if (closeBtn) {
  closeBtn.addEventListener('click', () => {
    window.electronAPI?.closeApp?.();
  });
}

// Inicia
loadData();

// Registrar Service Worker para PWA / Offline em Navegador
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Verificação periódica para 'Reset Diário' enquanto aberto de forma ininterrupta
setInterval(() => {
  const data = JSON.parse(localStorage.getItem('hydrationDataV2'));
  const today = new Date().toLocaleDateString();
  if (data && data.date !== today) {
    hydrationHistory = [];
    saveData();
    updateUI();
  }
}, 60000);
