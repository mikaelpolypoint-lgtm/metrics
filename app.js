(function () {
  const STORAGE_KEY = 'metricsDashboard.v1';
  const PI_OPTIONS = ['25.1', '25.2', '25.3', '25.4', '26.1', '26.2', '26.3', '26.4'];
  const SPRINT_NUMBERS = [1, 2, 3, 4, 5, 6];
  const TEAMS = [
    { id: 'neon', label: 'Neon' },
    { id: 'h1', label: 'H1' },
    { id: 'tungsten', label: 'Tungsten' },
    { id: 'zn2c', label: 'Zn2C' },
    { id: 'org', label: 'PDEV Overall' },
  ];

  const PROJECT_FIELDS = [
    { path: 'projectManagement.programPredictionPct', label: 'Program Prediction %', type: 'percent', hint: 'Confidence vs PI plan' },
    { path: 'projectManagement.okrProgressPct', label: 'OKR Fortschritt %', type: 'percent', hint: 'Completion of OKRs' },
    { path: 'projectManagement.epicBurndownPct', label: 'Epic Burndown %', type: 'percent', hint: 'Burned vs planned EPs' },
    { path: 'projectManagement.spAcceptancePct', label: 'SP Acceptance %', type: 'percent', hint: 'Accepted story points' },
  ];

  const CAPACITY_FIELDS = [
    { path: 'capacity.capacityAllocation.developmentCHF', label: 'Development (CHF)', type: 'currency' },
    { path: 'capacity.capacityAllocation.maintenanceCHF', label: 'Maintenance (CHF)', type: 'currency' },
    { path: 'capacity.capacityAllocation.manageCHF', label: 'Manage (CHF)', type: 'currency' },
    { path: 'capacity.capacityAllocation.absencesCHF', label: 'Absences (CHF)', type: 'currency' },
    { path: 'capacity.capacityAllocation.totalCHF', label: 'Total Allocation (CHF)', type: 'currency', readonly: true, hint: 'Auto-summed' },
    { path: 'capacity.epicAllocation.actualCHF', label: 'Epic Allocation (CHF)', type: 'currency', hint: 'Actual spend' },
    { path: 'capacity.epicAllocation.variancePct', label: 'Epic Variance %', type: 'percent', hint: 'vs planned' },
    { path: 'capacity.capaAccuracyPct', label: 'Capa Accuracy %', type: 'percent', hint: 'Delivered vs committed' },
  ];

  const QUALITY_FIELDS = [
    { path: 'quality.ddr', label: 'DDR (ratio)', type: 'decimal', hint: 'Defect Detection Ratio' },
    { path: 'quality.cycleTime.bugsDays', label: 'Cycle Time Bugs (days)', type: 'number' },
    { path: 'quality.cycleTime.collaborationsDays', label: 'Cycle Time Collaborations (days)', type: 'number' },
    {
      path: 'quality.openBugsHierarchy',
      label: 'Open Bugs by Hierarchy',
      control: 'textarea',
      placeholder: 'e.g. Sev1:3\nSev2:7',
      hint: 'Format per line: Hierarchy:Count',
    },
    {
      path: 'quality.openCollaborationsHierarchy',
      label: 'Open Collaborations by Hierarchy',
      control: 'textarea',
      placeholder: 'e.g. GroupA:2',
      hint: 'Format per line: Hierarchy:Count',
    },
  ];

  const refs = {
    piSelect: document.getElementById('piSelect'),
    sprintSelect: document.getElementById('sprintSelect'),
    teamSelect: document.getElementById('teamSelect'),
    projectContainer: document.getElementById('projectFields'),
    capacityContainer: document.getElementById('capacityFields'),
    qualityContainer: document.getElementById('qualityFields'),
    panelTitle: document.getElementById('panelTitle'),
    lastSaved: document.getElementById('lastSaved'),
    saveBtn: document.getElementById('saveBtn'),
    resetBtn: document.getElementById('resetBtn'),
    exportBtn: document.getElementById('exportBtn'),
    teamForm: document.getElementById('teamForm'),
    orgSummary: document.getElementById('orgSummary'),
  };

  let state = loadState();
  hydrateSelectors();
  attachEvents();
  renderAll();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {
          entries: {},
          selected: { pi: PI_OPTIONS[0], sprint: SPRINT_NUMBERS[0], team: TEAMS[0].id },
        };
      }
      const parsed = JSON.parse(raw);
      parsed.selected = parsed.selected || { pi: PI_OPTIONS[0], sprint: SPRINT_NUMBERS[0], team: TEAMS[0].id };
      return parsed;
    } catch (err) {
      console.warn('Failed to load metrics state', err);
      return {
        entries: {},
        selected: { pi: PI_OPTIONS[0], sprint: SPRINT_NUMBERS[0], team: TEAMS[0].id },
      };
    }
  }

  function persistState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function hydrateSelectors() {
    refs.piSelect.innerHTML = PI_OPTIONS.map(pi => `<option value="${pi}">${pi}</option>`).join('');
    refs.sprintSelect.innerHTML = SPRINT_NUMBERS.map(n => {
      const label = n === 6 ? 'S6 (IP)' : `S${n}`;
      return `<option value="${n}">${label}</option>`;
    }).join('');
    refs.teamSelect.innerHTML = TEAMS.map(team => `<option value="${team.id}">${team.label}</option>`).join('');

    refs.piSelect.value = state.selected.pi;
    refs.sprintSelect.value = state.selected.sprint;
    refs.teamSelect.value = state.selected.team;
  }

  function attachEvents() {
    refs.piSelect.addEventListener('change', () => {
      state.selected.pi = refs.piSelect.value;
      persistState();
      renderAll();
    });
    refs.sprintSelect.addEventListener('change', () => {
      state.selected.sprint = Number(refs.sprintSelect.value);
      persistState();
      renderAll();
    });
    refs.teamSelect.addEventListener('change', () => {
      state.selected.team = refs.teamSelect.value;
      persistState();
      renderAll();
    });
    refs.saveBtn.addEventListener('click', handleManualSave);
    refs.resetBtn.addEventListener('click', handleReset);
    refs.exportBtn.addEventListener('click', handleExport);
  }

  function renderAll() {
    const sprintId = getSprintId();
    const teamId = state.selected.team;
    const isOrg = teamId === 'org';

    refs.panelTitle.textContent = `${getTeamLabel(teamId)} — ${sprintId}`;
    refs.teamForm.classList.toggle('hidden', isOrg);
    refs.orgSummary.classList.toggle('hidden', !isOrg);

    if (isOrg) {
      renderOrgSummary();
      refs.lastSaved.textContent = 'Aggregated values only';
      return;
    }

    const entry = getOrCreateEntry(sprintId, teamId);
    renderFieldGroup(refs.projectContainer, PROJECT_FIELDS, entry);
    renderFieldGroup(refs.capacityContainer, CAPACITY_FIELDS, entry);
    renderFieldGroup(refs.qualityContainer, QUALITY_FIELDS, entry);
    updateCapacityTotal(entry);
    refs.lastSaved.textContent = entry.meta?.updatedAt ? `Last saved ${new Date(entry.meta.updatedAt).toLocaleString()}` : 'Not saved yet';
  }

  function renderFieldGroup(container, fields, entry) {
    container.innerHTML = '';
    fields.forEach(field => {
      const wrapper = document.createElement('label');
      wrapper.className = 'metric-card';
      wrapper.dataset.path = field.path;

      const label = document.createElement('span');
      label.className = 'metric-label';
      label.textContent = field.label;

      let control;
      if (field.control === 'textarea') {
        control = document.createElement('textarea');
      } else {
        control = document.createElement('input');
        control.type = field.type === 'percent' || field.type === 'currency' || field.type === 'number' || field.type === 'decimal' ? 'number' : 'text';
        if (field.type === 'percent') {
          control.min = '0';
          control.max = '200';
          control.step = '0.1';
        }
        if (field.type === 'decimal') control.step = '0.01';
        if (field.type === 'currency') control.step = '0.05';
      }
      control.dataset.field = field.path;
      control.placeholder = field.placeholder || '';
      control.readOnly = Boolean(field.readonly);
      const value = getValue(entry, field.path);
      control.value = value ?? '';
      if (!field.readonly) {
        control.addEventListener('input', handleInput);
      }

      const help = document.createElement('small');
      help.className = 'help-text';
      help.textContent = field.hint || '';

      wrapper.appendChild(label);
      wrapper.appendChild(control);
      wrapper.appendChild(help);
      container.appendChild(wrapper);
    });
  }

  function handleInput(event) {
    const path = event.target.dataset.field;
    const value = event.target.value;
    const entry = getOrCreateEntry(getSprintId(), state.selected.team);
    setValue(entry, path, value);
    if (path.startsWith('capacity.capacityAllocation')) {
      updateCapacityTotal(entry);
    }
    autoStamp(entry);
    persistState();
    refs.lastSaved.textContent = `Last saved ${new Date(entry.meta.updatedAt).toLocaleString()}`;
  }

  function updateCapacityTotal(entry) {
    const keys = ['developmentCHF', 'maintenanceCHF', 'manageCHF', 'absencesCHF'];
    const hasValues = keys.some(key => entry.capacity.capacityAllocation[key] !== '' && entry.capacity.capacityAllocation[key] !== null && entry.capacity.capacityAllocation[key] !== undefined);
    const total = keys.map(key => Number(entry.capacity.capacityAllocation[key]) || 0).reduce((sum, val) => sum + val, 0);
    entry.capacity.capacityAllocation.totalCHF = hasValues ? total.toFixed(2) : '';
    const totalInput = refs.capacityContainer.querySelector('[data-field="capacity.capacityAllocation.totalCHF"]');
    if (totalInput) {
      totalInput.value = entry.capacity.capacityAllocation.totalCHF;
    }
  }

  function handleManualSave() {
    const entry = getOrCreateEntry(getSprintId(), state.selected.team);
    autoStamp(entry);
    persistState();
    refs.lastSaved.textContent = `Last saved ${new Date(entry.meta.updatedAt).toLocaleString()}`;
  }

  function handleReset() {
    if (!confirm('Clear all metrics for this sprint/team?')) return;
    const sprintId = getSprintId();
    const teamId = state.selected.team;
    if (state.entries[sprintId]) {
      delete state.entries[sprintId][teamId];
    }
    persistState();
    renderAll();
  }

  function handleExport() {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'metrics_dashboard_export.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function renderOrgSummary() {
    const sprintId = getSprintId();
    const dataset = state.entries[sprintId] || {};
    const teamEntries = TEAMS.filter(t => t.id !== 'org').map(team => dataset[team.id]).filter(Boolean);
    refs.orgSummary.innerHTML = '<h2>PDEV Overall — aggregated view</h2>';
    if (!teamEntries.length) {
      refs.orgSummary.innerHTML += '<p class="muted">Enter data for at least one team to see the overall summary.</p>';
      return;
    }

    const summary = computeOrgSummary(teamEntries);
    const section = document.createElement('div');
    section.className = 'summary-grid';

    function addCard(label, value, suffix = '') {
      const card = document.createElement('div');
      card.className = 'summary-card';
      const title = document.createElement('div');
      title.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value !== null && value !== undefined && value !== '' ? `${value}${suffix}` : '—';
      card.appendChild(title);
      card.appendChild(strong);
      section.appendChild(card);
    }

    addCard('Program Prediction', formatNumber(summary.project.programPredictionPct), '%');
    addCard('OKR Fortschritt', formatNumber(summary.project.okrProgressPct), '%');
    addCard('Epic Burndown', formatNumber(summary.project.epicBurndownPct), '%');
    addCard('SP Acceptance', formatNumber(summary.project.spAcceptancePct), '%');

    addCard('Capacity Total', formatCurrency(summary.capacity.capacityAllocation.totalCHF), ' CHF');
    addCard('Epic Allocation', formatCurrency(summary.capacity.epicAllocation.actualCHF), ' CHF');
    addCard('Epic Variance', formatNumber(summary.capacity.epicAllocation.variancePct), '%');
    addCard('Capa Accuracy', formatNumber(summary.capacity.capaAccuracyPct), '%');

    addCard('DDR', formatNumber(summary.quality.ddr));
    addCard('Cycle Time Bugs', formatNumber(summary.quality.cycleTime.bugsDays), 'd');
    addCard('Cycle Time Collaborations', formatNumber(summary.quality.cycleTime.collaborationsDays), 'd');

    refs.orgSummary.appendChild(section);

    const hierarchies = document.createElement('div');
    hierarchies.className = 'topic';
    const bugTitle = document.createElement('p');
    bugTitle.innerHTML = '<strong>Open Bugs</strong><br>' + formatHierarchy(summary.quality.openBugsHierarchy);
    const collabTitle = document.createElement('p');
    collabTitle.innerHTML = '<strong>Open Collaborations</strong><br>' + formatHierarchy(summary.quality.openCollaborationsHierarchy);
    hierarchies.appendChild(bugTitle);
    hierarchies.appendChild(collabTitle);
    refs.orgSummary.appendChild(hierarchies);
  }

  function computeOrgSummary(entries) {
    const aggregate = {
      project: {},
      capacity: {
        capacityAllocation: { developmentCHF: 0, maintenanceCHF: 0, manageCHF: 0, absencesCHF: 0, totalCHF: 0 },
        epicAllocation: { actualCHF: 0, variancePct: null },
        capaAccuracyPct: null,
      },
      quality: {
        ddr: null,
        cycleTime: { bugsDays: null, collaborationsDays: null },
        openBugsHierarchy: {},
        openCollaborationsHierarchy: {},
      },
    };

    const avg = (accessor) => {
      let sum = 0;
      let count = 0;
      entries.forEach(entry => {
        const raw = accessor(entry);
        if (raw === '' || raw === null || raw === undefined) return;
        const val = Number(raw);
        if (Number.isNaN(val)) return;
        sum += val;
        count += 1;
      });
      return count ? (sum / count).toFixed(2) : null;
    };

    aggregate.project.programPredictionPct = avg(entry => entry.projectManagement.programPredictionPct);
    aggregate.project.okrProgressPct = avg(entry => entry.projectManagement.okrProgressPct);
    aggregate.project.epicBurndownPct = avg(entry => entry.projectManagement.epicBurndownPct);
    aggregate.project.spAcceptancePct = avg(entry => entry.projectManagement.spAcceptancePct);

    ['developmentCHF', 'maintenanceCHF', 'manageCHF', 'absencesCHF', 'totalCHF'].forEach(key => {
      aggregate.capacity.capacityAllocation[key] = entries
        .map(entry => Number(entry.capacity.capacityAllocation[key]) || 0)
        .reduce((sum, val) => sum + val, 0)
        .toFixed(2);
    });
    aggregate.capacity.epicAllocation.actualCHF = entries
      .map(entry => Number(entry.capacity.epicAllocation.actualCHF) || 0)
      .reduce((sum, val) => sum + val, 0)
      .toFixed(2);
    aggregate.capacity.epicAllocation.variancePct = avg(entry => entry.capacity.epicAllocation.variancePct);
    aggregate.capacity.capaAccuracyPct = avg(entry => entry.capacity.capaAccuracyPct);

    aggregate.quality.ddr = avg(entry => entry.quality.ddr);
    aggregate.quality.cycleTime.bugsDays = avg(entry => entry.quality.cycleTime.bugsDays);
    aggregate.quality.cycleTime.collaborationsDays = avg(entry => entry.quality.cycleTime.collaborationsDays);

    entries.forEach(entry => {
      mergeHierarchy(aggregate.quality.openBugsHierarchy, parseHierarchy(entry.quality.openBugsHierarchy));
      mergeHierarchy(aggregate.quality.openCollaborationsHierarchy, parseHierarchy(entry.quality.openCollaborationsHierarchy));
    });

    return aggregate;
  }

  function formatNumber(value) {
    if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '—';
    return Number(value).toFixed(2);
  }

  function formatCurrency(value) {
    if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '—';
    return Number(value).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatHierarchy(map) {
    const entries = Object.entries(map);
    if (!entries.length) return '—';
    return entries.map(([k, v]) => `${k}: ${v}`).join(', ');
  }

  function parseHierarchy(text) {
    const map = {};
    if (!text) return map;
    text
      .split(/\n|,/)
      .map(line => line.trim())
      .filter(Boolean)
      .forEach(line => {
        const [key, rawCount] = line.split(':');
        if (!key || rawCount === undefined) return;
        const count = Number(rawCount);
        if (!Number.isNaN(count)) {
          map[key.trim()] = (map[key.trim()] || 0) + count;
        }
      });
    return map;
  }

  function mergeHierarchy(target, addition) {
    Object.entries(addition).forEach(([key, count]) => {
      target[key] = (target[key] || 0) + count;
    });
  }

  function getSprintId() {
    return `${state.selected.pi}-S${state.selected.sprint}`;
  }

  function getTeamLabel(teamId) {
    return TEAMS.find(team => team.id === teamId)?.label || teamId;
  }

  function getOrCreateEntry(sprintId, teamId) {
    if (!state.entries[sprintId]) state.entries[sprintId] = {};
    if (!state.entries[sprintId][teamId]) {
      state.entries[sprintId][teamId] = createEmptyEntry();
    }
    return state.entries[sprintId][teamId];
  }

  function createEmptyEntry() {
    return {
      projectManagement: {
        programPredictionPct: '',
        okrProgressPct: '',
        epicBurndownPct: '',
        spAcceptancePct: '',
      },
      capacity: {
        capacityAllocation: {
          developmentCHF: '',
          maintenanceCHF: '',
          manageCHF: '',
          absencesCHF: '',
          totalCHF: '',
        },
        epicAllocation: {
          actualCHF: '',
          variancePct: '',
        },
        capaAccuracyPct: '',
      },
      quality: {
        ddr: '',
        cycleTime: {
          bugsDays: '',
          collaborationsDays: '',
        },
        openBugsHierarchy: '',
        openCollaborationsHierarchy: '',
      },
      meta: {
        updatedAt: null,
      },
    };
  }

  function getValue(entry, path) {
    return path.split('.').reduce((obj, key) => (obj ? obj[key] : undefined), entry);
  }

  function setValue(entry, path, rawValue) {
    const segments = path.split('.');
    const last = segments.pop();
    const target = segments.reduce((obj, key) => {
      if (!obj[key]) obj[key] = {};
      return obj[key];
    }, entry);
    target[last] = rawValue;
  }

  function autoStamp(entry) {
    if (!entry.meta) entry.meta = {};
    entry.meta.updatedAt = new Date().toISOString();
  }

  // Expose for debugging
  window.__metricsState = state;
})();

