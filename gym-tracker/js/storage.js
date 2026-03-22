/**
 * GymPulse – Local Storage helpers
 * All data is persisted in localStorage under "gymPulse.*" keys.
 */

const KEYS = {
  workouts: 'gymPulse.workouts',
  meals:    'gymPulse.meals',
  goals:    'gymPulse.goals',
};

const Storage = {
  /* ── workouts ── */
  getWorkouts() {
    return JSON.parse(localStorage.getItem(KEYS.workouts) || '[]');
  },
  saveWorkout(workout) {
    const list = this.getWorkouts();
    list.push(workout);
    localStorage.setItem(KEYS.workouts, JSON.stringify(list));
  },
  deleteWorkout(id) {
    const list = this.getWorkouts().filter(w => w.id !== id);
    localStorage.setItem(KEYS.workouts, JSON.stringify(list));
  },

  /* ── meals ── */
  getMeals() {
    return JSON.parse(localStorage.getItem(KEYS.meals) || '[]');
  },
  saveMeal(meal) {
    const list = this.getMeals();
    list.push(meal);
    localStorage.setItem(KEYS.meals, JSON.stringify(list));
  },
  deleteMeal(id) {
    const list = this.getMeals().filter(m => m.id !== id);
    localStorage.setItem(KEYS.meals, JSON.stringify(list));
  },

  /* ── goals ── */
  getGoals() {
    return JSON.parse(localStorage.getItem(KEYS.goals) || '{"calories":2000,"protein":150}');
  },
  saveGoals(goals) {
    localStorage.setItem(KEYS.goals, JSON.stringify(goals));
  },

  /* ── helpers ── */
  clearAll() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
  },
};
