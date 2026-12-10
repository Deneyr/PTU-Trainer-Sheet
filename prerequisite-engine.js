/* Generic, data-driven prerequisite evaluator for PTU catalog expressions. */
(function (global) {
  'use strict';

  function evaluate(expression, context, requestedRank = 1) {
    const ctx = context || {};
    if (!expression || typeof expression !== 'object') {
      return { ok: false, unknown: true, invalid: false, reason: 'Invalid prerequisite expression', review: ['Prerequisite expression could not be interpreted'] };
    }

    const type = expression.type;
    if (type === 'all' || type === 'any') {
      const results = (expression.conditions || []).map(condition => evaluate(condition, ctx, requestedRank));
      if (type === 'all') {
        const failed = results.filter(result => !result.ok);
        if (!failed.length) return { ok: true, unknown: false, missing: [] };
        return { ok: false, unknown: failed.every(result => result.unknown), invalid: failed.some(result => !result.unknown), reason: failed.map(result => result.reason).filter(Boolean).join('; '), missing: failed.flatMap(result => result.missing || []), review: failed.flatMap(result => result.review || []) };
      }
      if (results.some(result => result.ok)) return { ok: true, unknown: false, missing: [] };
      const missing = results.flatMap(result => result.missing || (result.reason ? [result.reason] : []));
      if (results.some(result => result.unknown)) {
        return { ok: false, unknown: true, invalid: false, reason: 'At least one alternative needs manual review', missing: [], review: results.flatMap(result => [...(result.review || []), ...(result.missing || [])]) };
      }
      return { ok: false, unknown: false, invalid: true, reason: 'No alternative is satisfied', missing };
    }

    if (type === 'feature') {
      return ctx.hasFeature?.(expression.id)
        ? { ok: true, unknown: false }
        : { ok: false, unknown: false, invalid: true, reason: `Requires Feature ${ctx.featureName?.(expression.id) || expression.id}`, missing: [`${ctx.featureName?.(expression.id) || expression.id}`] };
    }
    if (type === 'skillRank') {
      const ranks = ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'];
      const required = ranks.indexOf(expression.rank) + 1;
      const actual = ctx.skillRank?.(expression.skill);
      if (required < 1 || actual == null) return { ok: false, unknown: true, invalid: false, reason: 'Unknown skill or rank', review: [`${expression.rank} ${expression.skill} (unverified)`] };
      return actual >= required
        ? { ok: true, unknown: false }
        : { ok: false, unknown: false, invalid: true, reason: `Requires ${expression.rank} ${expression.skill}`, missing: [`${expression.rank} ${expression.skill}`] };
    }
    if (type === 'trainerLevel') {
      return Number(ctx.trainerLevel || 1) >= Number(expression.level)
        ? { ok: true, unknown: false }
        : { ok: false, unknown: false, invalid: true, reason: `Requires Trainer Level ${expression.level}`, missing: [`Trainer Level ${expression.level}`] };
    }
    if (type === 'classFeatureCount') {
      const count = ctx.classFeatureCount?.(expression.classId) ?? 0;
      return count >= Number(expression.count)
        ? { ok: true, unknown: false }
        : { ok: false, unknown: false, invalid: true, reason: `Requires ${expression.count} Class Features`, missing: [`${expression.count} Class Features`] };
    }
    if (type === 'featureRank') {
      const actual = ctx.featureRank?.(expression.id);
      return actual != null && actual >= Number(expression.rank || 1)
        ? { ok: true, unknown: false }
        : { ok: false, unknown: false, invalid: true, reason: `Requires Feature ${ctx.featureName?.(expression.id) || expression.id} Rank ${expression.rank || 1}`, missing: [`${ctx.featureName?.(expression.id) || expression.id} · Rank ${expression.rank || 1}`] };
    }
    if (type === 'rankedFeature') {
      const targetRank = Math.max(1, Number(requestedRank) || 1);
      const requirements = expression.rankPrerequisites || {};
      for (let rank = 1; rank <= targetRank; rank += 1) {
        if (requirements[String(rank)]) {
          const result = evaluate(requirements[String(rank)], ctx, rank);
          if (!result.ok) return result;
        }
      }
      return { ok: true, unknown: false };
    }
    return { ok: false, unknown: true, invalid: false, reason: `Unsupported prerequisite type: ${type || 'missing'}`, review: [`Unsupported prerequisite: ${type || 'missing'}`] };
  }

  function collectFeatureRefs(expression, output = [], operator = 'AND', rankGate = null) {
    if (!expression || typeof expression !== 'object') return output;
    if (expression.type === 'feature' || expression.type === 'featureRank') {
      output.push({ id: expression.id, rank: expression.rank || rankGate || null, operator });
    }
    const childOperator = expression.type === 'any' ? 'OR' : expression.type === 'all' ? 'AND' : operator;
    (expression.conditions || []).forEach(child => collectFeatureRefs(child, output, childOperator, rankGate));
    Object.entries(expression.rankPrerequisites || {}).forEach(([rank, child]) => {
      collectFeatureRefs(child, output, 'RANK', Number(rank));
    });
    return output;
  }

  global.PTUPrerequisiteEngine = Object.freeze({ evaluate, collectFeatureRefs });
})(window);
