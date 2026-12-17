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
  const ID = /^[a-z0-9-]{1,80}$/;
  // Changes a Weapon makes to the attacks used with it (Core p. 287).
  const WEAPONS = Object.freeze({
    'Small Melee': { ac: 0, damageBase: 1, range: 'Melee' },
    'Large Melee': { ac: 1, damageBase: 2, range: 'Melee', twoHanded: true },
    'Short Range': { ac: 0, damageBase: 0, range: '4 meters' },
    'Long Range': { ac: 1, damageBase: 1, range: '12 meters, not within 4', twoHanded: true }
  });

  const RANKS = ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'];
  // Skill and Ranks that open the two Moves of a Weapon (Core p. 287, GoT p. 44). Those of Arcane Weapons are the Ranks of
  // the Arcane Weapon Moves of the rules version (moves: its catalogue), which a later version can change.
  function weaponRanks(weapon, moves = []) {
    if (!weapon?.arcane) return { skill: 'Combat', ranks: ['Adept', 'Master'] };
    const ranks = RANKS.filter(rank => moves.some(move => move.arcane && move.weaponRank === rank));
    return { skill: 'Occult Education', ranks: ranks.length === 2 ? ranks : ['Novice', 'Expert'] };
  }
  // The two Moves of a Weapon, first and second, whatever its Ranks. Older saves and the catalogue key them by Rank.
  const POSITIONS = [['Novice', 'Adept'], ['Expert', 'Master']];
  function weaponMoveList(moves) {
    const list = Array.isArray(moves) ? moves : POSITIONS.map(names => names.map(name => moves?.[name]).find(Boolean));
    return [0, 1].map(index => typeof list[index] === 'string' && ID.test(list[index]) ? list[index] : null);
  }
  function normalizeWeapon(value) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(WEAPONS, value.type)) return null;
    return { type: value.type, arcane: value.arcane === true, moves: weaponMoveList(value.moves) };
  }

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
        bonuses,
        // Both are optional: a card without them is gear of the player's own design.
        itemId: typeof card.itemId === 'string' && ID.test(card.itemId) ? card.itemId : '',
        itemVariant: typeof card.itemVariant === 'string' ? card.itemVariant.slice(0, MAX_NAME_LENGTH) : '',
        weapon: normalizeWeapon(card.weapon)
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

  function isTwoHanded(card, item) {
    return Boolean(WEAPONS[card?.weapon?.type]?.twoHanded || item?.twoHanded);
  }
  // Puts a card in its slot, and empties the other hand when either one needs both (Core p. 287).
  function equip(loadout, slotId, cardId, twoHandedIds) {
    const result = Object.fromEntries(Object.entries(loadout).map(([id, current]) => [id, current === cardId ? null : current]));
    result[slotId] = cardId;
    const other = { mainHand: 'offHand', offHand: 'mainHand' }[slotId];
    if (other && result[other] && [cardId, result[other]].some(id => twoHandedIds.has(id))) result[other] = null;
    return result;
  }

  // Effects that the linked item of a card has while worn, for the variant chosen on the card.
  function itemEffects(card, item) {
    const { byVariant = {}, statBonus, ...always } = item?.equipped || {}, effects = { ...always, ...byVariant[card.itemVariant] };
    return { ...effects, ...(statBonus && STAT_NAMES.includes(card.itemVariant) && { stat: { stat: card.itemVariant, value: statBonus } }) };
  }
  // equipped: [{card, item}], in the order of the slots. Of the items sharing a `unique` name, such as the Focus
  // (Core p. 295), only the first one applies; the cards of the others are listed in `ignored`.
  function equipmentEffects(equipped) {
    const total = { stats: Object.fromEntries(STAT_NAMES.map(stat => [stat, 0])), evasion: 0, damageReduction: 0, capabilityBonuses: {}, skillBonuses: [], ignored: [] }, seen = new Set();
    equipped.forEach(({ card, item }) => {
      const { unique, stat, evasionBonus = 0, damageReduction = 0, capabilityBonuses = {}, skillBonus } = itemEffects(card, item);
      if (unique && seen.has(unique)) { total.ignored.push(card.id); return; }
      if (unique) seen.add(unique);
      if (stat) total.stats[stat.stat] += stat.value;
      total.evasion += evasionBonus;
      total.damageReduction += damageReduction;
      Object.entries(capabilityBonuses).forEach(([name, value]) => { total.capabilityBonuses[name] = (total.capabilityBonuses[name] || 0) + value; });
      if (skillBonus) total.skillBonuses.push(skillBonus);
    });
    return total;
  }
  // "+2 to Athletics Checks, to a maximum total modifier of +3": the item never lowers a modifier that is already higher.
  function addSkillBonuses(current, skillBonuses) {
    const result = { ...current };
    skillBonuses.forEach(({ skills, bonus, maxTotal }) => skills.forEach(skill => {
      const own = result[skill] || 0, total = Math.max(own, Math.min(own + bonus, maxTotal));
      if (total) result[skill] = total;
    }));
    return result;
  }
  function effectLabels(card, item) {
    const { stat, evasionBonus, damageReduction, capabilityBonuses = {}, skillBonus } = itemEffects(card, item), signed = value => `${value > 0 ? '+' : '−'}${Math.abs(value)}`;
    return [
      stat && `${signed(stat.value)} ${stat.stat}`, evasionBonus && `${signed(evasionBonus)} Evasion`, damageReduction && `${damageReduction} Damage Reduction`,
      ...Object.entries(capabilityBonuses).map(([name, value]) => `${signed(value)} ${name.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase())}`),
      skillBonus && `${signed(skillBonus.bonus)} ${skillBonus.skills.join(', ')}`
    ].filter(Boolean);
  }

  // AC, Damage Base and Range of an attack used with a Weapon. Worn on the feet, it has 1 more AC (Core p. 287).
  function weaponAttack({ ac, damageBase, range = 'WR' }, weapon, slotId) {
    const change = WEAPONS[weapon.type];
    return {
      ac: typeof ac === 'number' ? ac + change.ac + (slotId === 'feet' ? 1 : 0) : ac,
      damageBase: typeof damageBase === 'number' ? damageBase + change.damageBase : damageBase,
      range: range.replace(/\bWR\b/g, change.range)
    };
  }
  // Struggle Attack (Core p. 240), with the Rank that its Weapon uses.
  function struggleAttack(rank, weapon, slotId) {
    return weaponAttack(rank >= 5 ? { ac: 3, damageBase: 5 } : { ac: 4, damageBase: 4 }, weapon, slotId);
  }
  // Moves a Weapon grants at these effective Ranks, 1 to 6: {Skill: rank}. In the Off-Hand slot, a one-handed Weapon
  // doesn't grant its second one (Core p. 287).
  // moves: the catalogue of the rules version, as for weaponRanks().
  function weaponMoveIds(weapon, slotId, ranksOf, moves) {
    const { skill, ranks } = weaponRanks(weapon, moves);
    return ranks.map((rank, index) => ({ rank, index, id: weapon.moves[index] }))
      .filter(({ rank, index, id }) => id && ranksOf(skill) > RANKS.indexOf(rank) && !(index === 1 && slotId === 'offHand' && !WEAPONS[weapon.type].twoHanded))
      .map(({ rank, id }) => ({ rank: `${rank} ${skill}`, id }));
  }

  global.PTUEquipmentEngine = Object.freeze({
    STAT_NAMES,
    MAX_CARDS,
    WEAPON_TYPES: Object.freeze(Object.keys(WEAPONS)),
    weaponRanks,
    weaponMoveList,
    isTwoHanded,
    equip,
    equipmentEffects,
    addSkillBonuses,
    effectLabels,
    weaponAttack,
    struggleAttack,
    weaponMoveIds,
    normalizeCards,
    normalizeLoadout,
    calculateBonuses
  });
})(window);
