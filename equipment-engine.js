(function (global) {
  'use strict';

  const STAT_NAMES = Object.freeze([
    'HP',
    'Attack',
    'Defense',
    'Special Attack',
    'Special Defense',
    'Speed'
  ]);
  const MAX_CARDS = 200;
  const MAX_NAME_LENGTH = 60;
  const MAX_DESCRIPTION_LENGTH = 500;
  const MAX_BONUS = 100;

  function normalizeCards(value, categoryIds = [], fallbackCategoryId = null, legacyCategories = {}) {
    if (!Array.isArray(value)) return [];
    const validCategories = new Set(categoryIds);
    const ids = new Set();
    return value.slice(0, MAX_CARDS).filter(card => card && typeof card === 'object' && !Array.isArray(card)).map((card, index) => {
      const requestedId = typeof card.id === 'string' ? card.id.trim() : '';
      let id = /^[a-zA-Z0-9_-]{1,60}$/.test(requestedId) && !ids.has(requestedId)
        ? requestedId
        : `gear-${index + 1}`;
      let suffix = 1;
      while (ids.has(id)) id = `gear-${index + 1}-${suffix++}`;
      ids.add(id);

      const savedCategory = typeof card.categoryId === 'string' ? card.categoryId : '';
      const requestedCategory = validCategories.has(savedCategory)
        ? savedCategory
        : legacyCategories[requestedId];
      const categoryId = validCategories.has(requestedCategory)
        ? requestedCategory
        : validCategories.has(fallbackCategoryId) ? fallbackCategoryId : null;

      const bonuses = [];
      const usedStats = new Set();
      (Array.isArray(card.bonuses) ? card.bonuses : []).forEach(bonus => {
        if (!bonus || typeof bonus !== 'object') return;
        const stat = STAT_NAMES.find(name => name === bonus.stat);
        const value = Number(bonus.value);
        if (!stat || usedStats.has(stat) || !Number.isInteger(value) || value < 1 || value > MAX_BONUS) return;
        usedStats.add(stat);
        bonuses.push({ stat, value });
      });

      return {
        id,
        name: String(card.name || '').trim().slice(0, MAX_NAME_LENGTH),
        description: String(card.description || '').trim().slice(0, MAX_DESCRIPTION_LENGTH),
        categoryId,
        bonuses
      };
    });
  }

  function normalizeLoadout(value, cards, slotIds) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const cardsById = new Map(cards.map(card => [card.id, card]));
    const equipped = new Set();
    return Object.fromEntries(slotIds.map(slotId => {
      const cardId = typeof source[slotId] === 'string' ? source[slotId] : '';
      const card = cardsById.get(cardId);
      if (!card || !card.name || card.categoryId !== slotId || equipped.has(cardId)) return [slotId, null];
      equipped.add(cardId);
      return [slotId, cardId];
    }));
  }

  function calculateBonuses(cards, loadout, slotIds) {
    const totals = Object.fromEntries(STAT_NAMES.map(stat => [stat, 0]));
    const cardsById = new Map(cards.map(card => [card.id, card]));
    slotIds.forEach(slotId => {
      const card = cardsById.get(loadout?.[slotId]);
      if (!card) return;
      card.bonuses.forEach(bonus => {
        if (Object.prototype.hasOwnProperty.call(totals, bonus.stat) && Number.isInteger(bonus.value) && bonus.value > 0) {
          totals[bonus.stat] += bonus.value;
        }
      });
    });
    return totals;
  }

  global.PTUEquipmentEngine = Object.freeze({
    STAT_NAMES,
    MAX_CARDS,
    normalizeCards,
    normalizeLoadout,
    calculateBonuses
  });
})(window);
