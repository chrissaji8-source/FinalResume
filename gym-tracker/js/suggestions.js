/**
 * GymPulse – Suggestion Engine
 * Analyses workout + diet history and returns an array of suggestion objects.
 *
 * Each suggestion: { title, body (HTML string), priority ('high'|'medium'|'low'), category ('workout'|'diet'|'recovery'), icon }
 */

const SuggestionEngine = (() => {

  const MUSCLE_LABELS = {
    chest:     'Chest',
    back:      'Back',
    shoulders: 'Shoulders',
    legs:      'Legs',
    arms:      'Arms',
    core:      'Core',
    cardio:    'Cardio',
    fullbody:  'Full Body',
    rest:      'Rest',
  };

  // Ordered push sequence for a classic PPL-style split
  const PUSH_PULL_LEGS = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'];

  /* ───────────────────────────── helpers ───────────────────────────── */

  function today() {
    return new Date().toISOString().split('T')[0];
  }

  function daysBetween(dateA, dateB) {
    return Math.round((new Date(dateA) - new Date(dateB)) / 86400000);
  }

  function isoDateOnly(d) {
    return typeof d === 'string' ? d : new Date(d).toISOString().split('T')[0];
  }

  /**
   * Returns how many consecutive days ending at (and including) today have at
   * least one workout logged.
   */
  function calcStreak(workouts) {
    if (!workouts.length) return 0;
    const dates = [...new Set(workouts.map(w => w.date))].sort().reverse();
    let streak = 0;
    let cursor = today();
    for (const d of dates) {
      if (d === cursor) {
        streak++;
        const dt = new Date(cursor);
        dt.setDate(dt.getDate() - 1);
        cursor = dt.toISOString().split('T')[0];
      } else if (d < cursor) {
        break;
      }
    }
    return streak;
  }

  /**
   * Detect progressive overload opportunities.
   * If an exercise appears 3+ times and the weight hasn't increased in the last 3 sessions,
   * suggest increasing the weight.
   */
  function progressiveOverloadSuggestions(workouts) {
    const byExercise = {};

    workouts.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const key = ex.name.toLowerCase().trim();
        if (!key) return;
        if (!byExercise[key]) byExercise[key] = [];
        byExercise[key].push({ date: w.date, weight: parseFloat(ex.weight) || 0, sets: ex.sets, reps: ex.reps });
      });
    });

    const suggestions = [];

    Object.entries(byExercise).forEach(([name, entries]) => {
      entries.sort((a, b) => (a.date > b.date ? 1 : -1));
      if (entries.length < 3) return;
      const last3 = entries.slice(-3);
      const weights = last3.map(e => e.weight);
      if (weights.every(w => w > 0) && weights[0] === weights[1] && weights[1] === weights[2]) {
        const cap = name.charAt(0).toUpperCase() + name.slice(1);
        suggestions.push({
          title: `Increase weight on ${cap}`,
          body: `You've done <strong>${cap}</strong> at <strong>${weights[0]} kg</strong> for the last 3 sessions without progression. Try adding <strong>2.5–5 kg</strong> next time to keep making gains (progressive overload).`,
          priority: 'high',
          category: 'workout',
          icon: '⬆️',
        });
      }
    });

    return suggestions;
  }

  /**
   * Detect muscle-group imbalances over the last 7 days.
   */
  function muscleBalanceSuggestions(workouts) {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const weekIso = oneWeekAgo.toISOString().split('T')[0];

    const recent = workouts.filter(w => w.date >= weekIso);

    // Count each group
    const counts = {};
    PUSH_PULL_LEGS.forEach(g => (counts[g] = 0));
    recent.forEach(w => {
      if (w.type && counts[w.type] !== undefined) counts[w.type]++;
      if (w.type === 'fullbody') {
        ['chest', 'back', 'shoulders', 'legs'].forEach(g => counts[g]++);
      }
    });

    // Find unworked groups (excluding cardio / rest which are optional)
    const coreGroups = PUSH_PULL_LEGS.filter(g => !['cardio', 'rest'].includes(g));
    const unworked = coreGroups.filter(g => counts[g] === 0);

    if (!unworked.length) return [];

    const labels = unworked.map(g => MUSCLE_LABELS[g]).join(', ');
    return [{
      title: 'Muscle groups not trained this week',
      body: `You haven't trained <strong>${labels}</strong> in the past 7 days. Include at least one session targeting these groups to ensure balanced development.`,
      priority: 'medium',
      category: 'workout',
      icon: '⚖️',
    }];
  }

  /**
   * Suggest rest if the user has worked out 5+ consecutive days.
   */
  function restDaySuggestion(workouts) {
    const streak = calcStreak(workouts);
    if (streak >= 5) {
      return [{
        title: 'Rest day recommended',
        body: `You've worked out <strong>${streak} days in a row</strong>. Muscles grow during recovery, not during training. Consider taking a full rest day or doing light mobility/stretching today.`,
        priority: 'high',
        category: 'recovery',
        icon: '😴',
      }];
    }
    return [];
  }

  /**
   * Suggest next muscle group based on the last workout type and the PPL split.
   */
  function nextSessionSuggestion(workouts) {
    if (!workouts.length) return [];
    const sorted = [...workouts].sort((a, b) => (a.date > b.date ? 1 : -1));
    const last = sorted[sorted.length - 1];
    const idx = PUSH_PULL_LEGS.indexOf(last.type);
    if (idx === -1) {
      // Unknown or untracked type – suggest starting from the beginning of the split
      const nextLabel = MUSCLE_LABELS[PUSH_PULL_LEGS[0]];
      return [{
        title: `Next session: ${nextLabel}`,
        body: `Your last workout type (<strong>${last.type || 'unknown'}</strong>) isn't part of the standard split. Consider starting with <strong>${nextLabel}</strong> for your next session.`,
        priority: 'low',
        category: 'workout',
        icon: '📋',
      }];
    }
    const nextType = PUSH_PULL_LEGS[(idx + 1) % PUSH_PULL_LEGS.length];
    const nextLabel = MUSCLE_LABELS[nextType] || nextType;
    return [{
      title: `Next session: ${nextLabel}`,
      body: `Your last workout focused on <strong>${MUSCLE_LABELS[last.type] || last.type}</strong>. Following a balanced split, your next training session should target <strong>${nextLabel}</strong>.`,
      priority: 'low',
      category: 'workout',
      icon: '📋',
    }];
  }

  /**
   * Analyse calorie intake vs goal.
   */
  function calorieSuggestions(meals, goals) {
    const todayStr = today();
    const todayMeals = meals.filter(m => m.date === todayStr);
    if (!todayMeals.length) return [];

    const totalCal = todayMeals.reduce((s, m) => s + (m.calories || 0), 0);
    const goal = goals.calories || 2000;
    const diff = goal - totalCal;

    if (diff > 400) {
      return [{
        title: 'Under your calorie goal today',
        body: `You've consumed <strong>${totalCal} kcal</strong> so far and your goal is <strong>${goal} kcal</strong>. You still have <strong>${diff} kcal</strong> to go — consider a balanced meal or post-workout shake.`,
        priority: 'medium',
        category: 'diet',
        icon: '🍽️',
      }];
    }
    if (diff < -200) {
      return [{
        title: 'Over your calorie goal today',
        body: `You've consumed <strong>${totalCal} kcal</strong>, which is <strong>${Math.abs(diff)} kcal</strong> over your daily goal of <strong>${goal} kcal</strong>. Aim to stay at maintenance or in a controlled surplus/deficit.`,
        priority: 'medium',
        category: 'diet',
        icon: '⚠️',
      }];
    }
    return [];
  }

  /**
   * Check protein adequacy.
   */
  function proteinSuggestions(meals, goals) {
    const todayStr = today();
    const todayMeals = meals.filter(m => m.date === todayStr);
    if (!todayMeals.length) return [];

    const totalPro = todayMeals.reduce((s, m) => s + (m.protein || 0), 0);
    const goal = goals.protein || 150;

    if (totalPro < goal * 0.7) {
      return [{
        title: 'Low protein intake today',
        body: `You've had <strong>${totalPro}g protein</strong> today. Your goal is <strong>${goal}g</strong>. Protein is critical for muscle repair — try adding chicken, eggs, Greek yogurt, or a protein shake.`,
        priority: 'high',
        category: 'diet',
        icon: '🥩',
      }];
    }
    return [];
  }

  /**
   * Hydration reminder (simple heuristic – workout day with no logged fluids).
   */
  function hydrationSuggestion(workouts) {
    const todayStr = today();
    const workedToday = workouts.some(w => w.date === todayStr);
    if (workedToday) {
      return [{
        title: 'Stay hydrated on workout days',
        body: `You have a workout logged for today. Aim for at least <strong>3–4 litres of water</strong> on training days to support performance, recovery, and metabolism.`,
        priority: 'low',
        category: 'recovery',
        icon: '💧',
      }];
    }
    return [];
  }

  /* ──────────────────────────── public API ──────────────────────────── */

  return {
    /**
     * @param {Array} workouts
     * @param {Array} meals
     * @param {Object} goals
     * @returns {Array<{title,body,priority,category,icon}>}
     */
    generate(workouts, meals, goals) {
      if (!workouts.length && !meals.length) return [];

      return [
        ...restDaySuggestion(workouts),
        ...progressiveOverloadSuggestions(workouts),
        ...muscleBalanceSuggestions(workouts),
        ...nextSessionSuggestion(workouts),
        ...proteinSuggestions(meals, goals),
        ...calorieSuggestions(meals, goals),
        ...hydrationSuggestion(workouts),
      ];
    },

    calcStreak,
  };
})();
