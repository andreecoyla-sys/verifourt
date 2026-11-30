const STORAGE_KEY = 'verifourt_multicourse_v5_clean';
const THEME_KEY = 'verifourt_dark_mode';

function generateId(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).substring(2, 9);
}

// =========================================================
// MODO OSCURO
// =========================================================
function applyTheme(isDark) {
  const html = document.documentElement;
  const iconSun = document.getElementById('iconSun');
  const iconMoon = document.getElementById('iconMoon');

  if (isDark) {
    html.classList.add('dark');
    if (iconSun) iconSun.classList.remove('hidden');
    if (iconMoon) iconMoon.classList.add('hidden');
  } else {
    html.classList.remove('dark');
    if (iconSun) iconSun.classList.add('hidden');
    if (iconMoon) iconMoon.classList.remove('hidden');
  }
}

function toggleDarkMode() {
  const isCurrentlyDark = document.documentElement.classList.contains('dark');
  const nextDark = !isCurrentlyDark;
  localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
  applyTheme(nextDark);
}

// Aplicar tema guardado al iniciar
(function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme === 'dark' || (!savedTheme && prefersDark));
})();

// Evita que hacer scroll con dos dedos en el touchpad cambie los valores de las notas
document.addEventListener('wheel', () => {
  if (document.activeElement && document.activeElement.type === 'number') {
    document.activeElement.blur();
  }
}, { passive: true });

// =========================================================
// PLANTILLAS DE CURSO
// =========================================================
function createDefaultCourse(customName = '', withSampleGrades = false) {
  return {
    id: generateId('course'),
    courseName: customName,
    maxScale: 20,
    passingGrade: 10.5,
    components: [
      {
        id: generateId('comp'),
        name: 'Teoría',
        weight: 60,
        calcType: 'simple',
        dropLowest: 0,
        items: [
          { id: generateId('t'), name: 'Práctica Calificada 1', grade: withSampleGrades ? '14' : '', weight: '25' },
          { id: generateId('t'), name: 'Práctica Calificada 2', grade: withSampleGrades ? '09' : '', weight: '25' },
          { id: generateId('t'), name: 'Examen Parcial', grade: withSampleGrades ? '15' : '', weight: '25' },
          { id: generateId('t'), name: 'Examen Final', grade: withSampleGrades ? '16' : '', weight: '25' }
        ]
      },
      {
        id: generateId('comp'),
        name: 'Laboratorio',
        weight: 40,
        calcType: 'weighted',
        dropLowest: 0,
        items: [
          { id: generateId('l'), name: 'Lab 1', grade: withSampleGrades ? '16' : '', weight: '25' },
          { id: generateId('l'), name: 'Lab 2', grade: withSampleGrades ? '15' : '', weight: '25' },
          { id: generateId('l'), name: 'Lab 3', grade: withSampleGrades ? '17' : '', weight: '25' },
          { id: generateId('l'), name: 'Examen / Proyecto Lab', grade: withSampleGrades ? '17' : '', weight: '25' }
        ]
      }
    ],
    attendance: {
      mode: 'separate',
      maxAbsencePct: 30,
      countLates: false,
      combined: {
        id: generateId('att'),
        name: 'Curso Completo (Teoría + Laboratorio)',
        inputMode: 'weeks',
        weeks: 16,
        classesPerWeek: 3,
        totalClasses: 48,
        absences: withSampleGrades ? 4 : 0,
        lates: 0
      },
      blocks: [
        {
          id: generateId('att'),
          name: 'Teoría',
          inputMode: 'weeks',
          weeks: 16,
          classesPerWeek: 2,
          totalClasses: 32,
          absences: withSampleGrades ? 3 : 0,
          lates: 0
        },
        {
          id: generateId('att'),
          name: 'Laboratorio',
          inputMode: 'total',
          weeks: 16,
          classesPerWeek: 1,
          totalClasses: 16,
          absences: withSampleGrades ? 2 : 0,
          lates: 0
        }
      ]
    }
  };
}

function getDefaultAppState() {
  const firstCourse = createDefaultCourse('', false);
  return {
    activeTab: 'grades',
    activeCourseId: firstCourse.id,
    courses: [firstCourse]
  };
}

let appState = loadAppState();

function loadAppState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.courses) && parsed.courses.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Error leyendo estado:', e);
  }
  return getDefaultAppState();
}

function getCurrentCourse() {
  let course = appState.courses.find(c => c.id === appState.activeCourseId);
  if (!course) {
    course = appState.courses[0];
    appState.activeCourseId = course.id;
  }
  return course;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.error('Error guardando en localStorage:', e);
  }
}

// =========================================================
// VALIDACIÓN ESTRICTA DE RANGO DE NOTAS (0 - MAX_SCALE)
// =========================================================
function sanitizeGradeValue(rawValue, maxScale) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return '';
  const num = parseFloat(rawValue);
  if (isNaN(num)) return '';
  const maxVal = parseFloat(maxScale) || 20;

  if (num > maxVal) return String(maxVal);
  if (num < 0) return '0';
  return rawValue;
}

function enforceAllGradesWithinScale(course) {
  const maxVal = parseFloat(course.maxScale) || 20;
  course.components.forEach(comp => {
    comp.items.forEach(item => {
      if (item.grade !== '') {
        const num = parseFloat(item.grade);
        if (!isNaN(num)) {
          if (num > maxVal) item.grade = String(maxVal);
          if (num < 0) item.grade = '0';
        }
      }
    });
  });
}

// =========================================================
// GESTIÓN DE MÚLTIPLES CURSOS
// =========================================================
function renderCoursesBar() {
  const listEl = document.getElementById('coursesTabsList');
  const deleteCourseBtn = document.getElementById('btnDeleteCurrentCourse');

  listEl.innerHTML = appState.courses.map((course, idx) => {
    const isActive = course.id === appState.activeCourseId;
    const label = course.courseName.trim() || `Curso ${idx + 1}`;
    const res = calculateAllGradesForCourse(course);
    const avgBadge = res.currentCourseAverage !== null ? res.currentCourseAverage.toFixed(1) : '—';

    return `
      <button
        type="button"
        onclick="selectCourse('${course.id}')"
        class="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
          isActive
            ? 'bg-slate-900 dark:bg-brand-600 text-white border-slate-900 dark:border-brand-500 shadow-sm'
            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900'
        }"
      >
        <span class="truncate max-w-[140px]">${escapeHtml(label)}</span>
        <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
          isActive ? 'bg-brand-500 dark:bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
        }">${avgBadge}</span>
      </button>
    `;
  }).join('');

  if (appState.courses.length > 1) {
    deleteCourseBtn.classList.remove('hidden');
  } else {
    deleteCourseBtn.classList.add('hidden');
  }
}

function selectCourse(courseId) {
  appState.activeCourseId = courseId;
  saveState();
  syncTopInputs();
  renderCoursesBar();
  renderComponents();
  renderAttendance();
}

function createNewCourse() {
  const newCourse = createDefaultCourse('', false);
  appState.courses.push(newCourse);
  appState.activeCourseId = newCourse.id;
  saveState();
  syncTopInputs();
  renderCoursesBar();
  renderComponents();
  renderAttendance();
}

function deleteCurrentCourse() {
  if (appState.courses.length <= 1) return;
  appState.courses = appState.courses.filter(c => c.id !== appState.activeCourseId);
  appState.activeCourseId = appState.courses[0].id;
  saveState();
  syncTopInputs();
  renderCoursesBar();
  renderComponents();
  renderAttendance();
}

// =========================================================
// NAVEGACIÓN ENTRE PESTAÑAS (NOTAS / ASISTENCIA)
// =========================================================
function switchMainTab(tab) {
  appState.activeTab = tab;
  saveState();

  const viewGrades = document.getElementById('viewGrades');
  const viewAttendance = document.getElementById('viewAttendance');
  const btnGrades = document.getElementById('navTabGrades');
  const btnAtt = document.getElementById('navTabAttendance');

  if (tab === 'grades') {
    viewGrades.classList.remove('hidden');
    viewGrades.classList.add('grid');
    viewAttendance.classList.add('hidden');
    viewAttendance.classList.remove('grid');

    btnGrades.className = 'tab-active flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer';
    btnAtt.className = 'tab-inactive flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer';
  } else {
    viewAttendance.classList.remove('hidden');
    viewAttendance.classList.add('grid');
    viewGrades.classList.add('hidden');
    viewGrades.classList.remove('grid');

    btnAtt.className = 'tab-active flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer';
    btnGrades.className = 'tab-inactive flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer';
  }
}

// =========================================================
// LÓGICA DE CÁLCULO DE NOTAS POR COMPONENTE
// =========================================================
function calculateComponentStats(comp) {
  const validItems = [];
  comp.items.forEach((item, index) => {
    const g = parseFloat(item.grade);
    const w = parseFloat(item.weight);
    if (!isNaN(g)) {
      validItems.push({
        id: item.id,
        index,
        name: item.name,
        grade: g,
        weight: isNaN(w) || w < 0 ? 0 : w
      });
    }
  });

  const dropCount = Math.max(0, parseInt(comp.dropLowest) || 0);
  const droppedIds = new Set();

  if (dropCount > 0 && validItems.length > dropCount) {
    const sortedByGrade = [...validItems].sort((a, b) => a.grade - b.grade);
    for (let i = 0; i < dropCount; i++) {
      droppedIds.add(sortedByGrade[i].id);
    }
  }

  const activeItems = validItems.filter(item => !droppedIds.has(item.id));

  let average = null;
  let totalDefinedWeight = 0;
  let evaluatedWeight = 0;

  comp.items.forEach(item => {
    if (!droppedIds.has(item.id)) {
      const w = parseFloat(item.weight);
      if (!isNaN(w) && w > 0) totalDefinedWeight += w;
    }
  });

  if (activeItems.length > 0) {
    if (comp.calcType === 'simple') {
      const sum = activeItems.reduce((acc, it) => acc + it.grade, 0);
      average = sum / activeItems.length;
    } else {
      let weightedSum = 0;
      activeItems.forEach(it => {
        weightedSum += it.grade * it.weight;
        evaluatedWeight += it.weight;
      });
      average = evaluatedWeight > 0 ? weightedSum / evaluatedWeight : 0;
    }
  }

  return {
    average,
    droppedIds,
    validCount: validItems.length,
    activeCount: activeItems.length,
    totalItemsCount: comp.items.length,
    totalDefinedWeight,
    evaluatedWeight,
    dropCount
  };
}

function calculateAllGradesForCourse(course) {
  const componentResults = course.components.map(comp => {
    const stats = calculateComponentStats(comp);
    const compWeight = Math.max(0, parseFloat(comp.weight) || 0);
    return {
      component: comp,
      weight: compWeight,
      stats
    };
  });

  const totalBlockWeight = componentResults.reduce((sum, r) => sum + r.weight, 0);
  let evaluatedBlockWeight = 0;
  let accumulatedWeightedGrade = 0;

  componentResults.forEach(r => {
    if (r.stats.average !== null && r.weight > 0) {
      evaluatedBlockWeight += r.weight;
      accumulatedWeightedGrade += r.stats.average * r.weight;
    }
  });

  const currentCourseAverage = evaluatedBlockWeight > 0
    ? accumulatedWeightedGrade / evaluatedBlockWeight
    : null;

  return {
    componentResults,
    totalBlockWeight,
    evaluatedBlockWeight,
    accumulatedWeightedGrade,
    currentCourseAverage
  };
}

function calculateAllGrades() {
  return calculateAllGradesForCourse(getCurrentCourse());
}

// =========================================================
// RENDERIZADO DE NOTAS
// =========================================================
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const componentsContainer = document.getElementById('componentsContainer');

function renderComponents() {
  const course = getCurrentCourse();
  const results = calculateAllGrades();
  componentsContainer.innerHTML = '';

  const palette = [
    { badge: 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300' },
    { badge: 'bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300' },
    { badge: 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' },
    { badge: 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300' }
  ];

  results.componentResults.forEach((res, compIdx) => {
    const comp = res.component;
    const stats = res.stats;
    const color = palette[compIdx % palette.length];

    const card = document.createElement('section');
    card.className = 'glass-card rounded-2xl p-5 sm:p-6 transition-all';

    const maxDropOptions = Math.max(0, comp.items.length - 1);
    let dropOptionsHtml = `<option value="0" ${comp.dropLowest == 0 ? 'selected' : ''}>No eliminar ninguna</option>`;
    for (let d = 1; d <= Math.min(5, Math.max(1, maxDropOptions)); d++) {
      dropOptionsHtml += `<option value="${d}" ${comp.dropLowest == d ? 'selected' : ''}>Eliminar ${d} más baja${d > 1 ? 's' : ''}</option>`;
    }

    const avgText = stats.average !== null ? stats.average.toFixed(2) : '—';
    const showInternalWeightWarning = comp.calcType === 'weighted' && Math.abs(stats.totalDefinedWeight - 100) > 0.1;

    let rowsHtml = '';
    comp.items.forEach((item, itemIdx) => {
      const isDropped = stats.droppedIds.has(item.id);
      const rowBg = isDropped
        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-900/60 opacity-85'
        : 'bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100/70 dark:hover:bg-slate-800 border-slate-200/60 dark:border-slate-700/70';

      rowsHtml += `
        <div class="grid grid-cols-12 gap-2 sm:gap-3 items-center p-2.5 rounded-xl border ${rowBg} transition">
          <!-- Nombre -->
          <div class="${comp.calcType === 'weighted' ? 'col-span-5 sm:col-span-6' : 'col-span-7 sm:col-span-8'} flex items-center gap-2">
            <span class="w-5 h-5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-400 flex items-center justify-center shrink-0">
              ${itemIdx + 1}
            </span>
            <input
              type="text"
              value="${escapeHtml(item.name)}"
              data-comp="${comp.id}"
              data-item="${item.id}"
              data-field="name"
              placeholder="Nota ${itemIdx + 1}"
              class="comp-item-input w-full bg-transparent text-xs sm:text-sm font-medium ${isDropped ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'} focus:outline-none"
            />
            ${isDropped ? `<span class="shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300" title="Nota más baja eliminada automáticamente">Eliminada</span>` : ''}
          </div>

          <!-- Nota con límite estricto (0 a maxScale) -->
          <div class="${comp.calcType === 'weighted' ? 'col-span-3' : 'col-span-4 sm:col-span-3'}">
            <input
              type="number"
              step="0.01"
              min="0"
              max="${course.maxScale}"
              value="${item.grade}"
              data-comp="${comp.id}"
              data-item="${item.id}"
              data-field="grade"
              placeholder="—"
              class="comp-item-input w-full text-center font-bold text-sm py-1.5 px-2 rounded-lg border ${isDropped ? 'bg-rose-100/50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-500 line-through' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20'} focus:outline-none transition"
            />
          </div>

          <!-- Peso interno -->
          ${comp.calcType === 'weighted' ? `
            <div class="col-span-3 sm:col-span-2 relative">
              <input
                type="number"
                step="1"
                min="0"
                max="100"
                value="${item.weight}"
                data-comp="${comp.id}"
                data-item="${item.id}"
                data-field="weight"
                placeholder="0"
                class="comp-item-input w-full text-center font-semibold text-xs sm:text-sm py-1.5 pl-1.5 pr-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none transition"
              />
              <span class="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 pointer-events-none">%</span>
            </div>
          ` : ''}

          <!-- Eliminar fila -->
          <div class="col-span-1 flex justify-end">
            <button
              type="button"
              onclick="removeItemFromComponent('${comp.id}', '${item.id}')"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
              title="Quitar evaluación"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
          </div>
        </div>
      `;
    });

    card.innerHTML = `
      <!-- Header del Bloque -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-3 flex-1">
          <span class="px-2.5 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider ${color.badge}">
            Bloque ${compIdx + 1}
          </span>
          <input
            type="text"
            value="${escapeHtml(comp.name)}"
            onchange="updateComponentField('${comp.id}', 'name', this.value)"
            placeholder="Nombre del bloque (ej. Teoría)"
            class="text-lg font-extrabold text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-brand-500 focus:outline-none px-1 py-0.5 w-full max-w-[220px]"
          />
        </div>

        <div class="flex items-center gap-3 self-end sm:self-center">
          <div class="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Peso curso:</span>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value="${comp.weight}"
              oninput="updateComponentField('${comp.id}', 'weight', this.value)"
              class="w-12 text-right font-extrabold text-sm text-brand-600 dark:text-brand-400 bg-transparent focus:outline-none"
            />
            <span class="text-xs font-bold text-slate-400">%</span>
          </div>

          <div class="text-right min-w-[76px]">
            <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Prom. Bloque</span>
            <span class="text-lg font-extrabold ${stats.average !== null ? 'text-slate-900 dark:text-white' : 'text-slate-300 dark:text-slate-600'}">${avgText}</span>
          </div>

          ${course.components.length > 1 ? `
            <button
              type="button"
              onclick="removeComponent('${comp.id}')"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
              title="Eliminar todo este bloque"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Reglas internas del bloque -->
      <div class="mt-4 mb-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
        <div class="flex items-center gap-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Cálculo interno:</span>
          <div class="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onclick="updateComponentField('${comp.id}', 'calcType', 'simple')"
              class="px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${comp.calcType === 'simple' ? 'bg-white dark:bg-slate-800 text-brand-700 dark:text-brand-400 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
            >
              Promedio Simple
            </button>
            <button
              type="button"
              onclick="updateComponentField('${comp.id}', 'calcType', 'weighted')"
              class="px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${comp.calcType === 'weighted' ? 'bg-white dark:bg-slate-800 text-brand-700 dark:text-brand-400 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
            >
              Por Porcentajes (%)
            </button>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <label class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path></svg>
            Regla:
          </label>
          <select
            onchange="updateComponentField('${comp.id}', 'dropLowest', this.value)"
            class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-brand-500 cursor-pointer"
          >
            ${dropOptionsHtml}
          </select>
        </div>
      </div>

      <!-- Cabecera de columnas -->
      <div class="grid grid-cols-12 gap-2 sm:gap-3 px-2.5 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        <div class="${comp.calcType === 'weighted' ? 'col-span-5 sm:col-span-6' : 'col-span-7 sm:col-span-8'}">Evaluación (${comp.items.length})</div>
        <div class="${comp.calcType === 'weighted' ? 'col-span-3' : 'col-span-4 sm:col-span-3'} text-center">Nota (0–${course.maxScale})</div>
        ${comp.calcType === 'weighted' ? '<div class="col-span-3 sm:col-span-2 text-center">Peso %</div>' : ''}
        <div class="col-span-1"></div>
      </div>

      <div class="space-y-2">${rowsHtml}</div>

      ${showInternalWeightWarning ? `
        <div class="mt-3 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800 rounded-lg px-3 py-2 flex items-center justify-between">
          <span>Los porcentajes internos de <strong>${escapeHtml(comp.name)}</strong> suman <strong>${stats.totalDefinedWeight.toFixed(0)}%</strong> (deberían sumar 100%).</span>
          <button type="button" onclick="normalizeComponentWeights('${comp.id}')" class="underline font-bold hover:text-amber-900 dark:hover:text-amber-200 ml-2 shrink-0 cursor-pointer">Ajustar a 100%</button>
        </div>
      ` : ''}

      <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <button
          type="button"
          onclick="addItemToComponent('${comp.id}')"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-400 hover:text-brand-700 bg-brand-50 dark:bg-brand-950/60 hover:bg-brand-100 px-3 py-1.5 rounded-lg transition cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"></path></svg>
          Agregar nota a ${escapeHtml(comp.name)}
        </button>

        <span class="text-xs text-slate-400">
          ${stats.dropCount > 0 && stats.validCount <= stats.dropCount
            ? `Ingresa más de ${stats.dropCount} nota(s) para aplicar eliminación`
            : stats.droppedIds.size > 0
              ? `Se descartó ${stats.droppedIds.size} nota baja`
              : `${stats.validCount} de ${comp.items.length} notas ingresadas`}
        </span>
      </div>
    `;

    componentsContainer.appendChild(card);
  });

  // Listeners con validación estricta (no permite pasar el máximo de escala)
  document.querySelectorAll('.comp-item-input').forEach(input => {
    input.addEventListener('input', (e) => {
      const compId = e.target.dataset.comp;
      const itemId = e.target.dataset.item;
      const field = e.target.dataset.field;
      let val = e.target.value;

      const comp = course.components.find(c => c.id === compId);
      if (!comp) return;
      const item = comp.items.find(i => i.id === itemId);
      if (!item) return;

      if (field === 'grade') {
        const sanitized = sanitizeGradeValue(val, course.maxScale);
        if (sanitized !== val) {
          val = sanitized;
          e.target.value = sanitized;
        }
      } else if (field === 'weight') {
        const numW = parseFloat(val);
        if (!isNaN(numW)) {
          if (numW > 100) { val = '100'; e.target.value = '100'; }
          if (numW < 0) { val = '0'; e.target.value = '0'; }
        }
      }

      item[field] = val;
      saveState();
      renderCoursesBar();

      if (field === 'grade' && parseInt(comp.dropLowest) > 0) {
        const activeElementInfo = { compId, itemId, field, selectionStart: e.target.selectionStart };
        renderComponents();
        restoreFocus(activeElementInfo);
      } else {
        updateGradesSummaryUI();
        if (field === 'weight') {
          const activeElementInfo = { compId, itemId, field, selectionStart: e.target.selectionStart };
          renderComponents();
          restoreFocus(activeElementInfo);
        }
      }
    });
  });

  updateGradesSummaryUI();
}

function restoreFocus(info) {
  if (!info) return;
  const selector = `.comp-item-input[data-comp="${info.compId}"][data-item="${info.itemId}"][data-field="${info.field}"]`;
  const el = document.querySelector(selector);
  if (el) {
    el.focus();
    if (typeof info.selectionStart === 'number' && el.type === 'text') {
      el.setSelectionRange(info.selectionStart, info.selectionStart);
    }
  }
}

function updateGradesSummaryUI() {
  const course = getCurrentCourse();
  const results = calculateAllGrades();
  const maxScale = parseFloat(course.maxScale) || 20;
  const passingGrade = parseFloat(course.passingGrade) || (maxScale * 0.525);

  const weightText = document.getElementById('totalBlockWeightText');
  const weightBar = document.getElementById('blocksWeightBar');
  const weightWarning = document.getElementById('blockWeightWarning');

  const barColors = ['bg-indigo-500', 'bg-teal-500', 'bg-amber-500', 'bg-rose-500'];
  weightBar.innerHTML = '';

  results.componentResults.forEach((res, idx) => {
    if (res.weight > 0) {
      const seg = document.createElement('div');
      seg.className = `${barColors[idx % barColors.length]} h-full transition-all duration-300`;
      seg.style.width = `${Math.min(100, (res.weight / Math.max(100, results.totalBlockWeight)) * 100)}%`;
      seg.title = `${res.component.name}: ${res.weight}%`;
      weightBar.appendChild(seg);
    }
  });

  if (Math.abs(results.totalBlockWeight - 100) < 0.01) {
    weightText.textContent = '100% asignado';
    weightText.className = 'font-bold text-emerald-600 dark:text-emerald-400';
    weightWarning.classList.add('hidden');
  } else {
    weightText.textContent = `${results.totalBlockWeight}% asignado`;
    weightText.className = 'font-bold text-amber-600 dark:text-amber-400';
    weightWarning.textContent = `Aviso: Los pesos de tus bloques suman ${results.totalBlockWeight}%. Asegúrate de que sumen 100% para que el promedio final sea exacto.`;
    weightWarning.classList.remove('hidden');
  }

  const finalAvgEl = document.getElementById('finalAverageDisplay');
  const maxSuffixEl = document.getElementById('maxScaleSuffix');
  const badgeEl = document.getElementById('statusBadge');
  const summaryListEl = document.getElementById('componentsSummaryList');
  const navBadgeGrade = document.getElementById('navBadgeGrade');

  maxSuffixEl.textContent = `/ ${maxScale}`;

  summaryListEl.innerHTML = '';
  results.componentResults.forEach(res => {
    const avgStr = res.stats.average !== null ? res.stats.average.toFixed(2) : 'Pendiente';
    const contrib = (res.stats.average !== null && results.totalBlockWeight > 0)
      ? ((res.stats.average * res.weight) / 100).toFixed(2)
      : '0.00';

    const row = document.createElement('div');
    row.className = 'flex items-center justify-between';
    row.innerHTML = `
      <span class="text-slate-300">${escapeHtml(res.component.name)} <span class="text-slate-400">(${res.weight}%)</span>:</span>
      <span class="font-bold text-white">${avgStr} <span class="text-[11px] font-normal text-slate-400">(+${contrib} pts)</span></span>
    `;
    summaryListEl.appendChild(row);
  });

  if (results.currentCourseAverage === null) {
    finalAvgEl.textContent = '—';
    badgeEl.textContent = 'Sin notas';
    badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 text-slate-200 backdrop-blur-sm';
    navBadgeGrade.classList.add('hidden');
  } else {
    const avg = results.currentCourseAverage;
    finalAvgEl.textContent = avg.toFixed(2);
    navBadgeGrade.textContent = avg.toFixed(2);
    navBadgeGrade.classList.remove('hidden');

    if (avg >= passingGrade) {
      badgeEl.textContent = 'Aprobado';
      badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30';
    } else {
      badgeEl.textContent = 'Desaprobado';
      badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30';
    }
  }

  updateGradeSimulator(results, passingGrade, maxScale);
  updateGlobalCourseStatus();
}

function updateGradeSimulator(results, passingGrade, maxScale) {
  const simText = document.getElementById('simulatorText');
  const simIcon = document.getElementById('simulatorIcon');
  const simBox = document.getElementById('simulatorBox');

  if (results.currentCourseAverage === null) {
    simBox.className = 'rounded-xl p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700';
    simIcon.className = 'w-8 h-8 rounded-lg bg-brand-100 dark:bg-brand-950 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0 mt-0.5';
    simText.innerHTML = 'Completa tus notas en <strong>Teoría</strong> y <strong>Laboratorio</strong> para calcular tu promedio.';
    return;
  }

  const pendingBlocks = results.componentResults.filter(r => r.stats.average === null && r.weight > 0);
  const pendingWeight = pendingBlocks.reduce((s, r) => s + r.weight, 0);

  if (pendingWeight > 0) {
    const currentPoints = results.accumulatedWeightedGrade / 100;
    const neededInPending = ((passingGrade - currentPoints) * 100) / pendingWeight;
    const names = pendingBlocks.map(b => b.component.name).join(' y ');

    if (neededInPending <= 0) {
      simBox.className = 'rounded-xl p-4 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800';
      simIcon.className = 'w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5';
      simText.innerHTML = `¡Ya aseguraste el curso! Incluso con <strong>0</strong> en <strong>${escapeHtml(names)}</strong> ya superas la nota mínima (${passingGrade}).`;
    } else if (neededInPending <= maxScale) {
      simBox.className = 'rounded-xl p-4 bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200/80 dark:border-brand-800';
      simIcon.className = 'w-8 h-8 rounded-lg bg-brand-100 dark:bg-brand-900/60 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0 mt-0.5';
      simText.innerHTML = `Necesitas sacar al menos <strong class="text-brand-700 dark:text-brand-300">${neededInPending.toFixed(2)}</strong> de promedio en <strong>${escapeHtml(names)}</strong> (${pendingWeight}% restante) para aprobar con ${passingGrade}.`;
    } else {
      simBox.className = 'rounded-xl p-4 bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800';
      simIcon.className = 'w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5';
      simText.innerHTML = `Necesitarías <strong class="text-rose-700 dark:text-rose-300">${neededInPending.toFixed(2)}</strong> en <strong>${escapeHtml(names)}</strong> (supera la nota máxima de ${maxScale}).`;
    }
    return;
  }

  const avg = results.currentCourseAverage;
  if (avg >= passingGrade) {
    simBox.className = 'rounded-xl p-4 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800';
    simIcon.className = 'w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5';
    simText.innerHTML = `Estás aprobando con <strong class="text-emerald-700 dark:text-emerald-300">${avg.toFixed(2)}</strong> (+${(avg - passingGrade).toFixed(2)} pts sobre el mínimo).`;
  } else {
    simBox.className = 'rounded-xl p-4 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800';
    simIcon.className = 'w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5';
    simText.innerHTML = `Tu promedio actual es <strong class="text-amber-700 dark:text-amber-300">${avg.toFixed(2)}</strong>. Te faltan <strong>${(passingGrade - avg).toFixed(2)}</strong> puntos para llegar a ${passingGrade}.`;
  }
}

function updateComponentField(compId, field, value) {
  const course = getCurrentCourse();
  const comp = course.components.find(c => c.id === compId);
  if (!comp) return;
  if (field === 'weight') {
    comp.weight = Math.min(100, Math.max(0, parseFloat(value) || 0));
  } else if (field === 'dropLowest') {
    comp.dropLowest = parseInt(value) || 0;
  } else {
    comp[field] = value;
  }
  saveState();
  renderComponents();
}

function addItemToComponent(compId) {
  const course = getCurrentCourse();
  const comp = course.components.find(c => c.id === compId);
  if (!comp) return;
  const nextNum = comp.items.length + 1;
  comp.items.push({
    id: generateId('item'),
    name: `${comp.name.slice(0, 4)} ${nextNum}`,
    grade: '',
    weight: comp.calcType === 'weighted' ? '10' : '25'
  });
  saveState();
  renderComponents();
}

function removeItemFromComponent(compId, itemId) {
  const course = getCurrentCourse();
  const comp = course.components.find(c => c.id === compId);
  if (!comp) return;
  if (comp.items.length <= 1) {
    comp.items[0].grade = '';
  } else {
    comp.items = comp.items.filter(i => i.id !== itemId);
    if (comp.dropLowest >= comp.items.length) {
      comp.dropLowest = Math.max(0, comp.items.length - 1);
    }
  }
  saveState();
  renderComponents();
}

function normalizeComponentWeights(compId) {
  const course = getCurrentCourse();
  const comp = course.components.find(c => c.id === compId);
  if (!comp || comp.items.length === 0) return;
  const sum = comp.items.reduce((acc, it) => acc + (parseFloat(it.weight) || 0), 0);
  if (sum <= 0) {
    const equal = (100 / comp.items.length).toFixed(1);
    comp.items.forEach(it => it.weight = equal);
  } else {
    comp.items.forEach(it => {
      const w = parseFloat(it.weight) || 0;
      it.weight = ((w / sum) * 100).toFixed(1).replace(/\.0$/, '');
    });
  }
  saveState();
  renderComponents();
}

function removeComponent(compId) {
  const course = getCurrentCourse();
  if (course.components.length <= 1) return;
  course.components = course.components.filter(c => c.id !== compId);
  saveState();
  renderComponents();
}

document.getElementById('btnAddComponent').addEventListener('click', () => {
  const course = getCurrentCourse();
  const idx = course.components.length + 1;
  course.components.push({
    id: generateId('comp'),
    name: `Componente ${idx}`,
    weight: 0,
    calcType: 'simple',
    dropLowest: 0,
    items: [
      { id: generateId('item'), name: 'Nota 1', grade: '', weight: '50' },
      { id: generateId('item'), name: 'Nota 2', grade: '', weight: '50' }
    ]
  });
  saveState();
  renderComponents();
});

// =========================================================
// LÓGICA DE CONTROL DE ASISTENCIA
// =========================================================
function setAttendanceMode(mode) {
  getCurrentCourse().attendance.mode = mode;
  saveState();
  renderAttendance();
}

function setQuickAbsencePct(pct) {
  getCurrentCourse().attendance.maxAbsencePct = pct;
  document.getElementById('attMaxAbsencePctInput').value = pct;
  saveState();
  renderAttendance();
}

function updateMaxAbsencePct(val) {
  const parsed = Math.min(100, Math.max(1, parseFloat(val) || 30));
  getCurrentCourse().attendance.maxAbsencePct = parsed;
  saveState();
  renderAttendance();
}

function toggleCountLates(checked) {
  getCurrentCourse().attendance.countLates = checked;
  saveState();
  renderAttendance();
}

function getTargetAttendanceList() {
  const att = getCurrentCourse().attendance;
  return att.mode === 'combined' ? [att.combined] : att.blocks;
}

function updateAttendanceBlockField(blockId, field, value) {
  const block = getTargetAttendanceList().find(b => b.id === blockId);
  if (!block) return;

  if (field === 'name' || field === 'inputMode') {
    block[field] = value;
  } else {
    block[field] = Math.max(0, parseInt(value) || 0);
  }

  if (block.inputMode === 'weeks') {
    block.totalClasses = Math.max(1, (parseInt(block.weeks) || 0) * (parseInt(block.classesPerWeek) || 0));
  } else {
    block.totalClasses = Math.max(1, parseInt(block.totalClasses) || 1);
  }

  saveState();
  renderAttendance();
}

function stepAttendanceCounter(blockId, field, delta) {
  const block = getTargetAttendanceList().find(b => b.id === blockId);
  if (!block) return;
  block[field] = Math.max(0, (parseInt(block[field]) || 0) + delta);
  saveState();
  renderAttendance();
}

function addAttendanceBlock() {
  const att = getCurrentCourse().attendance;
  const idx = att.blocks.length + 1;
  att.blocks.push({
    id: generateId('att'),
    name: `Bloque ${idx}`,
    inputMode: 'total',
    weeks: 16,
    classesPerWeek: 1,
    totalClasses: 16,
    absences: 0,
    lates: 0
  });
  saveState();
  renderAttendance();
}

function removeAttendanceBlock(blockId) {
  const att = getCurrentCourse().attendance;
  if (att.blocks.length <= 1) return;
  att.blocks = att.blocks.filter(b => b.id !== blockId);
  saveState();
  renderAttendance();
}

function calculateBlockAttendanceStats(block) {
  const att = getCurrentCourse().attendance;
  const maxAbsencePct = parseFloat(att.maxAbsencePct) || 30;
  const totalClasses = block.inputMode === 'weeks'
    ? Math.max(1, (parseInt(block.weeks) || 0) * (parseInt(block.classesPerWeek) || 0))
    : Math.max(1, parseInt(block.totalClasses) || 1);

  const rawAbsences = Math.max(0, parseInt(block.absences) || 0);
  const lates = att.countLates ? Math.max(0, parseInt(block.lates) || 0) : 0;
  const effectiveAbsences = rawAbsences + Math.floor(lates / 3);

  const maxAllowedAbsences = Math.floor((totalClasses * maxAbsencePct) / 100);
  const remainingAbsences = maxAllowedAbsences - effectiveAbsences;
  const absencePct = (effectiveAbsences / totalClasses) * 100;
  const attendancePct = Math.max(0, 100 - absencePct);

  let status = 'ok';
  if (effectiveAbsences > maxAllowedAbsences) {
    status = 'danger';
  } else if (remainingAbsences === 0) {
    status = 'warning';
  }

  return {
    totalClasses,
    rawAbsences,
    lates,
    effectiveAbsences,
    maxAllowedAbsences,
    remainingAbsences,
    absencePct,
    attendancePct,
    status
  };
}

function renderAttendance() {
  const att = getCurrentCourse().attendance;
  const maxPct = parseFloat(att.maxAbsencePct) || 30;
  const minAttPct = Math.max(0, 100 - maxPct);

  const btnSeparate = document.getElementById('btnAttModeSeparate');
  const btnCombined = document.getElementById('btnAttModeCombined');
  const addBlockWrapper = document.getElementById('attAddBlockWrapper');
  const ruleHint = document.getElementById('attRuleHint');

  if (att.mode === 'separate') {
    btnSeparate.className = 'py-2.5 px-3 rounded-lg text-xs font-bold transition text-center cursor-pointer bg-white dark:bg-slate-900 text-brand-700 dark:text-brand-400 shadow-sm';
    btnCombined.className = 'py-2.5 px-3 rounded-lg text-xs font-bold transition text-center cursor-pointer text-slate-600 dark:text-slate-300 hover:text-slate-900';
    addBlockWrapper.classList.remove('hidden');
    ruleHint.innerHTML = `Si superas el <strong class="text-slate-700 dark:text-slate-200">${maxPct}%</strong> de faltas en <strong class="text-slate-700 dark:text-slate-200">cualquiera</strong> de los bloques, repruebas por inasistencia (DPI).`;
  } else {
    btnCombined.className = 'py-2.5 px-3 rounded-lg text-xs font-bold transition text-center cursor-pointer bg-white dark:bg-slate-900 text-brand-700 dark:text-brand-400 shadow-sm';
    btnSeparate.className = 'py-2.5 px-3 rounded-lg text-xs font-bold transition text-center cursor-pointer text-slate-600 dark:text-slate-300 hover:text-slate-900';
    addBlockWrapper.classList.add('hidden');
    ruleHint.innerHTML = `Todas tus sesiones de Teoría y Laboratorio se suman en un solo paquete con límite del <strong class="text-slate-700 dark:text-slate-200">${maxPct}%</strong>.`;
  }

  document.getElementById('attMaxAbsencePctInput').value = maxPct;
  document.getElementById('minRequiredAttPctText').textContent = `${minAttPct}%`;
  document.getElementById('attCountLatesToggle').checked = !!att.countLates;

  const container = document.getElementById('attendanceCardsContainer');
  container.innerHTML = '';

  const list = getTargetAttendanceList();
  const allStats = list.map(block => ({
    block,
    stats: calculateBlockAttendanceStats(block)
  }));

  allStats.forEach(({ block, stats }, idx) => {
    const card = document.createElement('section');
    card.className = 'glass-card rounded-2xl p-5 sm:p-6 transition-all';

    let statusPill = '';
    let barColor = 'bg-emerald-500';
    if (stats.status === 'danger') {
      statusPill = `<span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">Límite excedido (DPI)</span>`;
      barColor = 'bg-rose-500';
    } else if (stats.status === 'warning') {
      statusPill = `<span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">Al límite (0 faltas libres)</span>`;
      barColor = 'bg-amber-500';
    } else {
      statusPill = `<span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">En regla (${stats.remainingAbsences} libre${stats.remainingAbsences === 1 ? '' : 's'})</span>`;
      barColor = 'bg-emerald-500';
    }

    const barRatio = Math.min(100, (stats.absencePct / Math.max(1, maxPct)) * 100);

    card.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-2.5 flex-1">
          <span class="w-7 h-7 rounded-lg bg-brand-50 dark:bg-brand-950 text-brand-700 dark:text-brand-400 font-extrabold text-xs flex items-center justify-center shrink-0">
            ${idx + 1}
          </span>
          <input
            type="text"
            value="${escapeHtml(block.name)}"
            onchange="updateAttendanceBlockField('${block.id}', 'name', this.value)"
            class="text-lg font-extrabold text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-brand-500 focus:outline-none px-1 py-0.5 w-full max-w-xs"
          />
        </div>

        <div class="flex items-center gap-2 self-end sm:self-center">
          ${statusPill}
          ${att.mode === 'separate' && att.blocks.length > 1 ? `
            <button
              type="button"
              onclick="removeAttendanceBlock('${block.id}')"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
              title="Eliminar bloque"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
          ` : ''}
        </div>
      </div>

      <div class="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-slate-50/90 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
        <div class="md:col-span-5">
          <span class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Cálculo de clases del ciclo</span>
          <div class="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5 w-full">
            <button
              type="button"
              onclick="updateAttendanceBlockField('${block.id}', 'inputMode', 'weeks')"
              class="flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition cursor-pointer ${block.inputMode === 'weeks' ? 'bg-white dark:bg-slate-800 text-brand-700 dark:text-brand-400 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
            >
              Por semanas
            </button>
            <button
              type="button"
              onclick="updateAttendanceBlockField('${block.id}', 'inputMode', 'total')"
              class="flex-1 py-1.5 px-2 rounded-md text-xs font-bold transition cursor-pointer ${block.inputMode === 'total' ? 'bg-white dark:bg-slate-800 text-brand-700 dark:text-brand-400 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
            >
              Total directo
            </button>
          </div>
        </div>

        <div class="md:col-span-7 flex flex-wrap items-center gap-3">
          ${block.inputMode === 'weeks' ? `
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Semanas</label>
              <input type="number" min="1" max="52" value="${block.weeks}" oninput="updateAttendanceBlockField('${block.id}', 'weeks', this.value)" class="w-16 text-center font-bold text-sm py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white focus:outline-none focus:border-brand-500" />
            </div>
            <span class="text-slate-400 font-bold mt-4">×</span>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Clases/sem</label>
              <input type="number" min="1" max="14" value="${block.classesPerWeek}" oninput="updateAttendanceBlockField('${block.id}', 'classesPerWeek', this.value)" class="w-16 text-center font-bold text-sm py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white focus:outline-none focus:border-brand-500" />
            </div>
            <span class="text-slate-400 font-bold mt-4">=</span>
          ` : `
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Total sesiones</label>
              <input type="number" min="1" max="300" value="${block.totalClasses}" oninput="updateAttendanceBlockField('${block.id}', 'totalClasses', this.value)" class="w-24 text-center font-bold text-sm py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white focus:outline-none focus:border-brand-500" />
            </div>
          `}

          <div class="ml-auto text-right">
            <span class="block text-[10px] font-bold uppercase text-slate-400">Total sesiones</span>
            <span class="text-base font-extrabold text-slate-900 dark:text-white">${stats.totalClasses} clases</span>
          </div>
        </div>
      </div>

      <div class="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 flex flex-col justify-between">
          <span class="text-xs font-bold text-slate-500 dark:text-slate-400">Faltas registradas</span>
          <div class="flex items-center justify-between mt-2">
            <button type="button" onclick="stepAttendanceCounter('${block.id}', 'absences', -1)" class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-lg flex items-center justify-center transition cursor-pointer">−</button>
            <input type="number" min="0" value="${block.absences}" oninput="updateAttendanceBlockField('${block.id}', 'absences', this.value)" class="w-14 text-center text-2xl font-extrabold text-slate-900 dark:text-white bg-transparent focus:outline-none" />
            <button type="button" onclick="stepAttendanceCounter('${block.id}', 'absences', 1)" class="w-9 h-9 rounded-lg bg-brand-50 dark:bg-brand-950 hover:bg-brand-100 text-brand-700 dark:text-brand-400 font-extrabold text-lg flex items-center justify-center transition cursor-pointer">+</button>
          </div>
        </div>

        ${att.countLates ? `
          <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 flex flex-col justify-between">
            <span class="text-xs font-bold text-slate-500 dark:text-slate-400">Tardanzas (3 = 1 falta)</span>
            <div class="flex items-center justify-between mt-2">
              <button type="button" onclick="stepAttendanceCounter('${block.id}', 'lates', -1)" class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-lg flex items-center justify-center transition cursor-pointer">−</button>
              <input type="number" min="0" value="${block.lates}" oninput="updateAttendanceBlockField('${block.id}', 'lates', this.value)" class="w-14 text-center text-2xl font-extrabold text-amber-600 dark:text-amber-400 bg-transparent focus:outline-none" />
              <button type="button" onclick="stepAttendanceCounter('${block.id}', 'lates', 1)" class="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950 hover:bg-amber-100 text-amber-700 dark:text-amber-400 font-extrabold text-lg flex items-center justify-center transition cursor-pointer">+</button>
            </div>
          </div>
        ` : `
          <div class="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col justify-center">
            <span class="text-xs font-bold text-slate-500 dark:text-slate-400">Tope máximo (${maxPct}%)</span>
            <div class="mt-1 flex items-baseline gap-1.5">
              <span class="text-2xl font-extrabold text-slate-900 dark:text-white">${stats.maxAllowedAbsences}</span>
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">falta${stats.maxAllowedAbsences === 1 ? '' : 's'} máx.</span>
            </div>
            <span class="text-[11px] text-slate-400 mt-0.5">Con ${stats.maxAllowedAbsences + 1} faltas repruebas</span>
          </div>
        `}

        <div class="p-3.5 rounded-xl border ${stats.status === 'danger' ? 'border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/30' : stats.status === 'warning' ? 'border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30' : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30'} flex flex-col justify-center">
          <span class="text-xs font-bold ${stats.status === 'danger' ? 'text-rose-700 dark:text-rose-300' : stats.status === 'warning' ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-800 dark:text-emerald-300'}">
            ${stats.remainingAbsences >= 0 ? 'Aún puedes faltar' : 'Exceso de faltas'}
          </span>
          <div class="mt-1 flex items-baseline gap-1.5">
            <span class="text-2xl font-extrabold ${stats.status === 'danger' ? 'text-rose-700 dark:text-rose-400' : stats.status === 'warning' ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}">
              ${Math.abs(stats.remainingAbsences)}
            </span>
            <span class="text-xs font-semibold ${stats.status === 'danger' ? 'text-rose-600 dark:text-rose-300' : stats.status === 'warning' ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}">
              clase${Math.abs(stats.remainingAbsences) === 1 ? '' : 's'}
            </span>
          </div>
          <span class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Inasistencia actual: <strong>${stats.absencePct.toFixed(1)}%</strong></span>
        </div>
      </div>

      <div class="mt-4">
        <div class="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
          <span>Progreso de faltas (${stats.effectiveAbsences} de ${stats.maxAllowedAbsences} permitidas)</span>
          <span>Asistencia: <strong class="text-slate-800 dark:text-white">${stats.attendancePct.toFixed(1)}%</strong></span>
        </div>
        <div class="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div class="${barColor} h-full transition-all duration-300 rounded-full" style="width: ${barRatio}%"></div>
        </div>
      </div>
    `;

    container.appendChild(card);
  });

  updateAttendanceSidebarUI(allStats, maxPct);
}

function updateAttendanceSidebarUI(allStats, maxPct) {
  const badgeEl = document.getElementById('attOverallBadge');
  const mainBigEl = document.getElementById('attMainMetricBig');
  const mainSubEl = document.getElementById('attMainMetricSub');
  const headerSubEl = document.getElementById('attHeaderSubtext');
  const breakdownEl = document.getElementById('attSidebarBreakdown');
  const adviceBox = document.getElementById('attAdviceBox');
  const adviceIcon = document.getElementById('attAdviceIcon');
  const adviceText = document.getElementById('attAdviceText');
  const navBadgeAtt = document.getElementById('navBadgeAtt');

  const totalEffectiveAbsences = allStats.reduce((s, item) => s + item.stats.effectiveAbsences, 0);
  const anyDanger = allStats.some(item => item.stats.status === 'danger');
  const anyWarning = allStats.some(item => item.stats.status === 'warning');

  mainBigEl.textContent = totalEffectiveAbsences;
  mainSubEl.textContent = totalEffectiveAbsences === 1 ? 'falta acumulada' : 'faltas acumuladas';
  headerSubEl.textContent = `Tolerancia configurada: hasta ${maxPct}% de inasistencias.`;

  breakdownEl.innerHTML = '';
  allStats.forEach(({ block, stats }) => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between';
    const colorCls = stats.status === 'danger' ? 'text-rose-300' : stats.status === 'warning' ? 'text-amber-300' : 'text-emerald-300';

    row.innerHTML = `
      <span class="text-slate-300 truncate max-w-[145px]">${escapeHtml(block.name)}:</span>
      <span class="font-bold ${colorCls}">
        ${stats.effectiveAbsences}/${stats.maxAllowedAbsences} faltas (${stats.absencePct.toFixed(0)}%)
      </span>
    `;
    breakdownEl.appendChild(row);
  });

  if (anyDanger) {
    badgeEl.textContent = 'Inhabilitado (DPI)';
    badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30';
    navBadgeAtt.textContent = 'DPI';
    navBadgeAtt.className = 'inline-block text-[11px] px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-700 font-extrabold';

    const dangerNames = allStats.filter(i => i.stats.status === 'danger').map(i => i.block.name).join(' y ');
    adviceBox.className = 'rounded-xl p-4 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800';
    adviceIcon.className = 'w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5';
    adviceText.innerHTML = `Superaste el límite del <strong>${maxPct}%</strong> en <strong>${escapeHtml(dangerNames)}</strong>. Revisa si puedes justificar alguna falta con certificado médico.`;
  } else if (anyWarning) {
    badgeEl.textContent = 'Al límite';
    badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30';
    navBadgeAtt.textContent = '0 libres';
    navBadgeAtt.className = 'inline-block text-[11px] px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 font-extrabold';

    const warnNames = allStats.filter(i => i.stats.status === 'warning').map(i => i.block.name).join(' y ');
    adviceBox.className = 'rounded-xl p-4 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800';
    adviceIcon.className = 'w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5';
    adviceText.innerHTML = `¡Cuidado! Ya no te quedan faltas disponibles en <strong>${escapeHtml(warnNames)}</strong>. Si faltas una vez más, perderás el curso por asistencia.`;
  } else {
    badgeEl.textContent = 'En regla';
    badgeEl.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30';
    navBadgeAtt.textContent = 'OK';
    navBadgeAtt.className = 'inline-block text-[11px] px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-700 font-extrabold';

    const summaryParts = allStats.map(i => `<strong>${i.stats.remainingAbsences}</strong> en ${escapeHtml(i.block.name)}`);
    adviceBox.className = 'rounded-xl p-4 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800';
    adviceIcon.className = 'w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5';
    adviceText.innerHTML = `Vas bien. Todavía tienes margen para faltar ${summaryParts.join(' y ')} sin pasarte del ${maxPct}%.`;
  }

  updateGlobalCourseStatus();
}

function updateGlobalCourseStatus() {
  const course = getCurrentCourse();
  const pill = document.getElementById('globalCourseStatusPill');
  const gradeRes = calculateAllGrades();
  const maxScale = parseFloat(course.maxScale) || 20;
  const passingGrade = parseFloat(course.passingGrade) || (maxScale * 0.525);

  const attList = getTargetAttendanceList().map(b => calculateBlockAttendanceStats(b));
  const attDanger = attList.some(s => s.status === 'danger');
  const attWarning = attList.some(s => s.status === 'warning');

  if (attDanger) {
    pill.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800';
    pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span><span>Riesgo por inasistencia (DPI)</span>`;
    return;
  }

  if (gradeRes.currentCourseAverage === null) {
    pill.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
    pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>Asistencia OK • Falta ingresar notas</span>`;
    return;
  }

  const passingGrades = gradeRes.currentCourseAverage >= passingGrade;
  if (passingGrades && !attWarning) {
    pill.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800';
    pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>Curso aprobado y asistencia en regla</span>`;
  } else if (passingGrades && attWarning) {
    pill.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800';
    pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span><span>Notas aprobadas • Asistencia al límite</span>`;
  } else {
    pill.className = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800';
    pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span><span>Promedio por debajo de ${passingGrade}</span>`;
  }
}

// =========================================================
// EXPORTAR REPORTE COMPLETO
// =========================================================
function buildSummaryText() {
  const course = getCurrentCourse();
  const results = calculateAllGrades();
  const courseTitle = course.courseName.trim() || 'Curso sin nombre';
  const maxScale = parseFloat(course.maxScale) || 20;
  const passingGrade = parseFloat(course.passingGrade) || 10.5;

  let lines = [
    `📊 REPORTE ACADÉMICO — VERIFOURT`,
    `Curso: ${courseTitle}`,
    `Escala: 0 a ${maxScale} (Mínima aprobatoria: ${passingGrade})`,
    `====================================`
  ];

  results.componentResults.forEach(res => {
    const comp = res.component;
    const stats = res.stats;
    const avgStr = stats.average !== null ? stats.average.toFixed(2) : 'Sin notas';
    lines.push(`\n▶ ${comp.name.toUpperCase()} (Peso: ${res.weight}% | Promedio: ${avgStr})`);

    comp.items.forEach(it => {
      const isDropped = stats.droppedIds.has(it.id);
      const gStr = it.grade !== '' ? it.grade : '—';
      const wStr = comp.calcType === 'weighted' ? ` (${it.weight}%)` : '';
      const dropTag = isDropped ? ' [ELIMINADA]' : '';
      lines.push(`   • ${it.name}: ${gStr}${wStr}${dropTag}`);
    });
  });

  lines.push(`\n------------------------------------`);
  const finalStr = results.currentCourseAverage !== null ? results.currentCourseAverage.toFixed(2) : '—';
  const statusStr = results.currentCourseAverage !== null
    ? (results.currentCourseAverage >= passingGrade ? 'APROBADO' : 'DESAPROBADO')
    : 'PENDIENTE';
  lines.push(`PROMEDIO FINAL: ${finalStr} / ${maxScale} (${statusStr})`);

  lines.push(`\n📅 CONTROL DE ASISTENCIA (Límite faltas: ${course.attendance.maxAbsencePct}%)`);
  getTargetAttendanceList().forEach(block => {
    const s = calculateBlockAttendanceStats(block);
    lines.push(`   • ${block.name}: ${s.effectiveAbsences}/${s.maxAllowedAbsences} faltas (${s.absencePct.toFixed(1)}% inasistencia | Te quedan ${Math.max(0, s.remainingAbsences)} faltas libres)`);
  });

  return lines.join('\n');
}

function copyFullCourseReport() {
  const text = buildSummaryText();
  navigator.clipboard.writeText(text).then(() => {
    const btnGrades = document.getElementById('copyBtnText');
    const btnAtt = document.getElementById('copyBtnTextAtt');
    if (btnGrades) btnGrades.textContent = '¡Reporte copiado!';
    if (btnAtt) btnAtt.textContent = '¡Reporte copiado!';
    setTimeout(() => {
      if (btnGrades) btnGrades.textContent = 'Copiar reporte completo';
      if (btnAtt) btnAtt.textContent = 'Copiar notas + asistencia';
    }, 2000);
  });
}

document.getElementById('btnCopySummary').addEventListener('click', copyFullCourseReport);

document.getElementById('btnDownloadTxt').addEventListener('click', () => {
  const course = getCurrentCourse();
  const text = buildSummaryText();
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (course.courseName.trim() || 'verifourt_reporte').toLowerCase().replace(/\s+/g, '_');
  a.href = url;
  a.download = `${slug}.txt`;
  a.click();
  URL.revokeObjectURL(url);
});

// =========================================================
// EVENTOS GLOBALES
// =========================================================
const courseNameInput = document.getElementById('courseNameInput');
const scaleSelect = document.getElementById('scaleSelect');
const passingGradeInput = document.getElementById('passingGradeInput');

courseNameInput.addEventListener('input', (e) => {
  getCurrentCourse().courseName = e.target.value;
  saveState();
  renderCoursesBar();
});

scaleSelect.addEventListener('change', (e) => {
  const course = getCurrentCourse();
  const newMax = parseFloat(e.target.value);
  course.maxScale = newMax;
  if (newMax === 20) course.passingGrade = 10.5;
  else if (newMax === 10) course.passingGrade = 6.0;
  else if (newMax === 100) course.passingGrade = 60;
  else if (newMax === 7) course.passingGrade = 4.0;
  else if (newMax === 5) course.passingGrade = 3.0;
  passingGradeInput.value = course.passingGrade;

  enforceAllGradesWithinScale(course);
  saveState();
  renderCoursesBar();
  renderComponents();
});

passingGradeInput.addEventListener('input', (e) => {
  const course = getCurrentCourse();
  const maxVal = parseFloat(course.maxScale) || 20;
  let val = parseFloat(e.target.value) || 0;
  if (val > maxVal) {
    val = maxVal;
    e.target.value = maxVal;
  }
  course.passingGrade = val;
  saveState();
  updateGradesSummaryUI();
});

document.getElementById('btnClearGradesOnly').addEventListener('click', () => {
  getCurrentCourse().components.forEach(comp => {
    comp.items.forEach(item => item.grade = '');
  });
  saveState();
  renderCoursesBar();
  renderComponents();
});

document.getElementById('btnResetAll').addEventListener('click', () => {
  const current = getCurrentCourse();
  const idx = appState.courses.findIndex(c => c.id === current.id);
  const blank = createDefaultCourse('', false);
  blank.id = current.id;
  appState.courses[idx] = blank;
  syncTopInputs();
  saveState();
  renderCoursesBar();
  renderComponents();
  renderAttendance();
});

document.getElementById('btnLoadExample').addEventListener('click', () => {
  const current = getCurrentCourse();
  const idx = appState.courses.findIndex(c => c.id === current.id);
  const example = createDefaultCourse('Química General', true);
  example.id = current.id;
  appState.courses[idx] = example;
  syncTopInputs();
  saveState();
  renderCoursesBar();
  renderComponents();
  renderAttendance();
});

function syncTopInputs() {
  const course = getCurrentCourse();
  courseNameInput.value = course.courseName || '';
  scaleSelect.value = course.maxScale;
  passingGradeInput.value = course.passingGrade;
}

// Inicializar aplicación
syncTopInputs();
switchMainTab(appState.activeTab || 'grades');
renderCoursesBar();
renderComponents();
renderAttendance();