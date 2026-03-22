/**
 * GymPulse – Main Application Logic
 */

/* ─────────────────── Utility ─────────────────── */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function capitalise(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { t.classList.add('hidden'); }, 2800);
}

/* ─────────────────── Navigation ─────────────────── */
function initNav() {
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      switchTab(link.dataset.tab);
      // close mobile menu
      document.querySelector('.nav-links').classList.remove('open');
    });
  });

  document.getElementById('navToggle').addEventListener('click', () => {
    document.querySelector('.nav-links').classList.toggle('open');
  });

  // inner tabs (history)
  document.querySelectorAll('.inner-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.inner-tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.inner-section').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.inner).classList.add('active');
    });
  });
}

function switchTab(name) {
  document.querySelectorAll('.nav-link').forEach(l => {
    l.classList.toggle('active', l.dataset.tab === name);
  });
  document.querySelectorAll('.tab-section').forEach(s => {
    s.classList.toggle('active', s.id === `tab-${name}`);
  });

  // Refresh relevant sections
  if (name === 'dashboard') renderDashboard();
  if (name === 'history')   renderHistory();
  if (name === 'suggest')   renderSuggestions();
  if (name === 'diet')      renderDietProgress();
}

/* ─────────────────── Exercise Rows ─────────────────── */
function createExerciseRow() {
  const row = document.createElement('div');
  row.className = 'exercise-row';
  row.innerHTML = `
    <input class="ex-name" type="text" placeholder="Exercise name" required />
    <input type="number" class="ex-sets" placeholder="Sets" min="1" max="20" required />
    <input type="number" class="ex-reps" placeholder="Reps" min="1" max="100" required />
    <input type="number" class="ex-weight" placeholder="kg" min="0" step="0.5" />
    <button type="button" class="btn-danger remove-ex" title="Remove">✕</button>
  `;
  row.querySelector('.remove-ex').addEventListener('click', () => {
    row.remove();
    if (document.querySelectorAll('.exercise-row').length === 0) addExerciseRow();
  });
  return row;
}

function addExerciseRow() {
  document.getElementById('exerciseList').appendChild(createExerciseRow());
}

/* ─────────────────── Workout Form ─────────────────── */
function initWorkoutForm() {
  document.getElementById('workoutDate').value = todayISO();
  addExerciseRow();

  document.getElementById('addExerciseBtn').addEventListener('click', addExerciseRow);

  document.getElementById('workoutForm').addEventListener('submit', e => {
    e.preventDefault();

    const rows = document.querySelectorAll('.exercise-row');
    const exercises = [];
    for (const row of rows) {
      const name = row.querySelector('.ex-name').value.trim();
      if (!name) continue;
      exercises.push({
        name,
        sets:   parseInt(row.querySelector('.ex-sets').value) || 0,
        reps:   parseInt(row.querySelector('.ex-reps').value) || 0,
        weight: parseFloat(row.querySelector('.ex-weight').value) || 0,
      });
    }

    if (!exercises.length) {
      showToast('Add at least one exercise.', 'error');
      return;
    }

    const workout = {
      id:        uid(),
      date:      document.getElementById('workoutDate').value,
      type:      document.getElementById('workoutType').value,
      exercises,
      notes:     document.getElementById('workoutNotes').value.trim(),
      createdAt: new Date().toISOString(),
    };

    Storage.saveWorkout(workout);
    showToast('Workout saved! 🏋️');

    // Reset form
    document.getElementById('workoutForm').reset();
    document.getElementById('workoutDate').value = todayISO();
    document.getElementById('exerciseList').innerHTML = '';
    addExerciseRow();
  });
}

/* ─────────────────── Diet Form ─────────────────── */
function initDietForm() {
  document.getElementById('mealDate').value = todayISO();

  // Load saved goals into inputs
  const goals = Storage.getGoals();
  document.getElementById('goalCalories').value = goals.calories || '';
  document.getElementById('goalProtein').value  = goals.protein  || '';

  document.getElementById('saveGoalsBtn').addEventListener('click', () => {
    const cal = parseInt(document.getElementById('goalCalories').value) || 2000;
    const pro = parseInt(document.getElementById('goalProtein').value)  || 150;
    Storage.saveGoals({ calories: cal, protein: pro });
    showToast('Goals saved!');
    renderDietProgress();
  });

  document.getElementById('dietForm').addEventListener('submit', e => {
    e.preventDefault();

    const meal = {
      id:        uid(),
      date:      document.getElementById('mealDate').value,
      time:      document.getElementById('mealTime').value,
      name:      document.getElementById('mealName').value.trim(),
      calories:  parseInt(document.getElementById('mealCalories').value)  || 0,
      protein:   parseFloat(document.getElementById('mealProtein').value) || 0,
      carbs:     parseFloat(document.getElementById('mealCarbs').value)   || 0,
      fat:       parseFloat(document.getElementById('mealFat').value)     || 0,
      createdAt: new Date().toISOString(),
    };

    Storage.saveMeal(meal);
    showToast('Meal saved! 🍽️');
    document.getElementById('dietForm').reset();
    document.getElementById('mealDate').value = todayISO();
    renderDietProgress();
  });
}

/* ─────────────────── Diet Progress Bars ─────────────────── */
function renderDietProgress() {
  const goals    = Storage.getGoals();
  const meals    = Storage.getMeals();
  const todayStr = todayISO();
  const todayMeals = meals.filter(m => m.date === todayStr);

  const totalCal = todayMeals.reduce((s, m) => s + (m.calories || 0), 0);
  const totalPro = todayMeals.reduce((s, m) => s + (m.protein  || 0), 0);

  document.getElementById('calProgress').textContent = `${totalCal} / ${goals.calories || 2000} kcal`;
  document.getElementById('proProgress').textContent = `${totalPro}g / ${goals.protein  || 150}g`;

  const calPct = Math.min(100, (totalCal / (goals.calories || 2000)) * 100);
  const proPct = Math.min(100, (totalPro / (goals.protein  || 150))  * 100);

  document.getElementById('calBar').style.width = calPct + '%';
  document.getElementById('proBar').style.width = proPct + '%';
}

/* ─────────────────── Dashboard ─────────────────── */
function renderDashboard() {
  const workouts = Storage.getWorkouts();
  const meals    = Storage.getMeals();
  const goals    = Storage.getGoals();
  const todayStr = todayISO();

  // Stats
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const weekISO = oneWeekAgo.toISOString().split('T')[0];

  const workoutsThisWeek = workouts.filter(w => w.date >= weekISO).length;
  document.getElementById('stat-workouts-week').textContent = workoutsThisWeek;

  const todayMeals = meals.filter(m => m.date === todayStr);
  const calToday   = todayMeals.reduce((s, m) => s + (m.calories || 0), 0);
  const proToday   = todayMeals.reduce((s, m) => s + (m.protein  || 0), 0);
  document.getElementById('stat-calories-today').textContent = calToday;
  document.getElementById('stat-protein-today').textContent  = `${proToday}g`;
  document.getElementById('stat-streak').textContent = SuggestionEngine.calcStreak(workouts);

  // Recent workouts list (last 5)
  const rwList = document.getElementById('recentWorkouts');
  const recent5W = [...workouts].sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 5);
  if (recent5W.length) {
    rwList.innerHTML = recent5W.map(w => `
      <li class="activity-item">
        <span class="act-name">${capitalise(w.type)} Day</span>
        <span class="act-meta">${w.exercises ? w.exercises.length + ' exercise(s)' : ''}</span>
        <span class="act-badge">${formatDate(w.date)}</span>
      </li>
    `).join('');
  } else {
    rwList.innerHTML = '<li class="empty-state">No workouts logged yet.</li>';
  }

  // Recent meals list (last 5)
  const rmList = document.getElementById('recentMeals');
  const recent5M = [...meals].sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 5);
  if (recent5M.length) {
    rmList.innerHTML = recent5M.map(m => `
      <li class="activity-item">
        <span class="act-name">${m.name}</span>
        <span class="act-meta">${capitalise(m.time)}</span>
        <span class="act-badge">${m.calories} kcal | ${formatDate(m.date)}</span>
      </li>
    `).join('');
  } else {
    rmList.innerHTML = '<li class="empty-state">No meals logged yet.</li>';
  }

  // Dashboard suggestion snippet
  const suggestions = SuggestionEngine.generate(workouts, meals, goals);
  const dashText = document.getElementById('dashSuggestionText');
  if (suggestions.length) {
    dashText.innerHTML = suggestions[0].body;
  } else {
    dashText.textContent = 'Keep logging workouts and meals to get personalised recommendations.';
  }
}

/* ─────────────────── History ─────────────────── */
function renderHistory() {
  renderWorkoutHistory();
  renderDietHistory();
}

function renderWorkoutHistory() {
  const workouts = [...Storage.getWorkouts()].sort((a, b) => (a.date > b.date ? -1 : 1));
  const panel = document.getElementById('workoutHistoryPanel');

  if (!workouts.length) {
    panel.innerHTML = '<p class="empty-state">No workouts logged yet.</p>';
    return;
  }

  panel.innerHTML = workouts.map(w => `
    <div class="history-card" id="wcard-${w.id}">
      <div class="history-card-header" onclick="toggleCard('wbody-${w.id}')">
        <h4>${capitalise(w.type)} Day</h4>
        <div class="hdr-meta">
          <span>${formatDate(w.date)}</span>
          <span>${w.exercises ? w.exercises.length + ' exercise(s)' : ''}</span>
          <button class="btn-danger" style="font-size:.75rem;padding:.2rem .5rem;" onclick="deleteWorkout('${w.id}', event)">Delete</button>
        </div>
      </div>
      <div class="history-card-body" id="wbody-${w.id}">
        ${w.exercises && w.exercises.length ? `
          <table class="exercise-table">
            <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight (kg)</th></tr></thead>
            <tbody>
              ${w.exercises.map(ex => `
                <tr>
                  <td>${ex.name}</td>
                  <td>${ex.sets}</td>
                  <td>${ex.reps}</td>
                  <td>${ex.weight || '–'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : '<p class="empty-state">No exercises recorded.</p>'}
        ${w.notes ? `<p style="margin-top:.75rem;font-size:.85rem;color:var(--muted)">📝 ${w.notes}</p>` : ''}
      </div>
    </div>
  `).join('');
}

function renderDietHistory() {
  const meals = [...Storage.getMeals()].sort((a, b) => (a.date > b.date ? -1 : 1));
  const panel = document.getElementById('dietHistoryPanel');

  if (!meals.length) {
    panel.innerHTML = '<p class="empty-state">No meals logged yet.</p>';
    return;
  }

  // Group by date
  const byDate = {};
  meals.forEach(m => {
    if (!byDate[m.date]) byDate[m.date] = [];
    byDate[m.date].push(m);
  });

  panel.innerHTML = Object.entries(byDate)
    .sort(([a], [b]) => (a > b ? -1 : 1))
    .map(([date, dayMeals]) => {
      const totalCal = dayMeals.reduce((s, m) => s + (m.calories || 0), 0);
      const totalPro = dayMeals.reduce((s, m) => s + (m.protein  || 0), 0);
      return `
        <div class="history-card">
          <div class="history-card-header" onclick="toggleCard('dbody-${date}')">
            <h4>${formatDate(date)}</h4>
            <div class="hdr-meta">
              <span>${dayMeals.length} meal(s)</span>
              <span>${totalCal} kcal</span>
              <span>${totalPro}g protein</span>
            </div>
          </div>
          <div class="history-card-body" id="dbody-${date}">
            ${dayMeals.map(m => `
              <div class="meal-row" style="display:flex;justify-content:space-between;align-items:center">
                <div>
                  <strong>${m.name}</strong>
                  <span style="color:var(--muted);font-size:.8rem;margin-left:.5rem">${capitalise(m.time)}</span>
                </div>
                <div style="display:flex;gap:.75rem;align-items:center;font-size:.8rem;color:var(--muted)">
                  <span>${m.calories} kcal</span>
                  <span>P: ${m.protein}g</span>
                  <span>C: ${m.carbs}g</span>
                  <span>F: ${m.fat}g</span>
                  <button class="btn-danger" style="font-size:.75rem;padding:.2rem .5rem;" onclick="deleteMeal('${m.id}')">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');
}

/* ─────────────────── Toggle card body ─────────────────── */
function toggleCard(bodyId) {
  const body = document.getElementById(bodyId);
  if (body) body.classList.toggle('open');
}

/* ─────────────────── Delete handlers ─────────────────── */
function deleteWorkout(id, event) {
  event.stopPropagation();
  if (!confirm('Delete this workout?')) return;
  Storage.deleteWorkout(id);
  renderWorkoutHistory();
  renderDashboard();
  showToast('Workout deleted.');
}

function deleteMeal(id) {
  if (!confirm('Delete this meal?')) return;
  Storage.deleteMeal(id);
  renderDietHistory();
  renderDietProgress();
  renderDashboard();
  showToast('Meal deleted.');
}

/* ─────────────────── Suggestions ─────────────────── */
function renderSuggestions() {
  const workouts = Storage.getWorkouts();
  const meals    = Storage.getMeals();
  const goals    = Storage.getGoals();

  const container = document.getElementById('suggestionsContainer');
  const items = SuggestionEngine.generate(workouts, meals, goals);

  if (!items.length) {
    container.innerHTML = '<p class="empty-state panel">Log at least a few workouts and meals to get tailored recommendations.</p>';
    return;
  }

  container.innerHTML = items.map(s => `
    <div class="suggest-card priority-${s.priority}">
      <div class="suggest-card-title">
        <span>${s.icon}</span>
        <span>${s.title}</span>
        <span class="suggest-pill pill-${s.category}">${capitalise(s.category)}</span>
      </div>
      <div class="suggest-card-body">${s.body}</div>
    </div>
  `).join('');
}

/* ─────────────────── Boot ─────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initWorkoutForm();
  initDietForm();
  renderDashboard();
  renderDietProgress();
});
