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
  const MAX_GIFTS = 40;
  const ID = /^[a-z0-9-]{1,80}$/;
  // A picture that the player chose, already made small by the page.
  const PICTURE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
  const MAX_PICTURE_LENGTH = 80000;
  // The picture itself when a save can hold it, or an empty text.
  function pictureOf(image, maxLength = MAX_PICTURE_LENGTH) {
    return typeof image === 'string' && image.length <= maxLength && PICTURE.test(image) ? image : '';
  }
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
  /* What the player writes that a card gives, besides its Stats: {kind, name, id, value, terrains}.
   *   skill: the name of the Skill, and the Ranks it gains (value)
   *   ability, move, capability: the element of the catalogue, by its id. A Capability with a figure has the value added to it,
   *   and Naturewalk its terrains.
   *   edge, feature: the same, with the options that it asks for, kept as in an entry of the save: {statChoice: 'Attack'} */
  const GIFT_KINDS = ['skill', 'capability', 'ability', 'move', 'edge', 'feature'];
  const OPTION_KEY = /^(choice\d?|statChoice|type|skillName[AB]?|skillCategory)$/;
  function normalizeOptions(options) {
    const isWritten = ([key, value]) => OPTION_KEY.test(key) && typeof value === 'string' && value.trim();
    return Object.fromEntries(Object.entries(options && typeof options === 'object' ? options : {}).filter(isWritten)
      .map(([key, value]) => [key, value.trim().slice(0, MAX_NAME_LENGTH)]));
  }
  const isWhole = (value, max) => Number.isInteger(value) && value >= 1 && value <= max;
  function normalizeGift(gift) {
    const { kind, name, id, value, terrains, options } = gift && typeof gift === 'object' ? gift : {};
    if (!GIFT_KINDS.includes(kind) || typeof name !== 'string' || !name.trim()) return null;
    const known = { kind, name: name.trim().slice(0, MAX_NAME_LENGTH) };
    // From Pathetic to Master, a Skill gains 5 Ranks at most.
    if (kind === 'skill') return isWhole(value, RANKS.length - 1) ? { ...known, value } : null;
    if (typeof id !== 'string' || !ID.test(id)) return null;
    if (kind === 'edge' || kind === 'feature') {
      const chosen = normalizeOptions(options);
      return { ...known, id, ...(Object.keys(chosen).length && { options: chosen }) };
    }
    const named = Array.isArray(terrains) ? terrains.filter(terrain => typeof terrain === 'string').map(terrain => terrain.slice(0, 40)) : [];
    return { ...known, id, ...(isWhole(value, MAX_BONUS) && { value }), ...(named.length && { terrains: named }) };
  }
  // Each Skill and each element is given once by a card, except an Edge or a Feature with other options.
  function normalizeGifts(value) {
    const gifts = (Array.isArray(value) ? value : []).map(normalizeGift).filter(Boolean);
    const keyOf = ({ kind, id, name, options }) => JSON.stringify([kind, id || name, options]), keys = gifts.map(keyOf);
    const isFirst = (gift, index) => keys.indexOf(keys[index]) === index;
    return gifts.filter(isFirst).slice(0, MAX_GIFTS);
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
        gives: normalizeGifts(card.gives),
        // Both are optional: a card without them is gear of the player's own design.
        itemId: typeof card.itemId === 'string' && ID.test(card.itemId) ? card.itemId : '',
        itemVariant: typeof card.itemVariant === 'string' ? card.itemVariant.slice(0, MAX_NAME_LENGTH) : '',
        weapon: normalizeWeapon(card.weapon),
        // How it looks, when the player chose it: the name of an icon, or a picture.
        icon: typeof card.icon === 'string' && ID.test(card.icon) ? card.icon : '',
        image: pictureOf(card.image)
      };
    });
  }

  /* The category of each socket the player added: a socket of the book (bookIds), or the id of the first socket of a category of the
   * player's own. One without a valid category has its own, as all of them had in older saves. */
  function normalizeCategories(sockets, bookIds) {
    const isBook = id => bookIds.includes(id), isKnown = id => sockets.some(socket => socket.id === id);
    const isOwner = ({ id, category }) => !isBook(category) && (category === id || !isKnown(category));
    const owners = sockets.filter(isOwner).map(({ id }) => id);
    return sockets.map(socket => ({ ...socket, category: isBook(socket.category) || owners.includes(socket.category) ? socket.category : socket.id }));
  }

  // categoryOf: the category of a socket. A card only goes in the sockets of its own.
  function normalizeLoadout(value, cards, slotIds, categoryOf = slotId => slotId) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const cardsById = new Map(cards.map(card => [card.id, card]));
    const equipped = new Set();
    return Object.fromEntries(slotIds.map(slotId => {
      const cardId = typeof source[slotId] === 'string' ? source[slotId] : '';
      const card = cardsById.get(cardId);
      if (!card || !card.name || card.categoryId !== categoryOf(slotId) || equipped.has(cardId)) return [slotId, null];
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
  // What the player wrote on a card, as the `equipped` of an item of the catalogue. figureOf: see equipmentEffects().
  function ownEffects(card, figureOf) {
    const gifts = kind => (card.gives || []).filter(gift => gift.kind === kind), capabilities = gifts('capability');
    const sums = (list, keyOf) => Object.fromEntries(list.map(gift => [keyOf(gift), gift.value || 0]));
    return {
      skillRanks: sums(gifts('skill'), gift => gift.name),
      capabilityBonuses: sums(capabilities.filter(({ id }) => figureOf(id)), ({ id }) => figureOf(id)),
      capabilities: capabilities.filter(({ id }) => !figureOf(id)).map(({ id, terrains }) => ({ capability: id, ...(terrains && { terrains }) })),
      abilities: gifts('ability').map(({ id }) => id), moves: gifts('move').map(({ id }) => id),
      edges: gifts('edge').map(({ id, options }) => ({ edge: id, options })), features: gifts('feature').map(({ id, options }) => ({ feature: id, options }))
    };
  }
  // The elements that these effects give. The Capabilities that last for a time stay in the text of the item.
  function givenElements({ abilities = [], moves = [], capabilities = [], edges = [], features = [] }) {
    return [
      ...abilities.map(id => ({ kind: 'ability', id })), ...moves.map(id => ({ kind: 'move', id })),
      ...capabilities.filter(({ temporary }) => !temporary).map(({ capability, terrains }) => ({ kind: 'capability', id: capability, ...(terrains && { terrains }) })),
      ...edges.map(({ edge, options = {} }) => ({ kind: 'edge', id: edge, options })),
      ...features.map(({ feature, options = {} }) => ({ kind: 'feature', id: feature, options }))
    ];
  }
  /* What the gear worn gives in all. equipped: [{card, item}], in the order of the slots. figureOf(id): the figure that a Capability
   * raises, or undefined for a Special one. Of the items sharing a `unique` name, such as the Focus (Core p. 295), only the first one
   * applies; the cards of the others are listed in `ignored`, and only give what the player wrote on them.
   * given: [{kind, id, terrains, options, source, cardId, byWeapon}], the elements with the name and the id of the card that gives each
   * one. */
  function equipmentEffects(equipped, figureOf = () => undefined) {
    const total = {
      stats: Object.fromEntries(STAT_NAMES.map(stat => [stat, 0])), evasion: 0, damageReduction: 0, capabilityBonuses: {}, skillRanks: {}, skillBonuses: [],
      given: [], ignored: []
    };
    const seen = new Set(), add = (sums, more = {}) => Object.entries(more).forEach(([name, value]) => { sums[name] = (sums[name] || 0) + value; });
    const wear = (card, effects) => {
      const { stat, evasionBonus = 0, damageReduction = 0, skillBonus } = effects;
      if (stat) total.stats[stat.stat] += stat.value;
      total.evasion += evasionBonus;
      total.damageReduction += damageReduction;
      add(total.capabilityBonuses, effects.capabilityBonuses);
      add(total.skillRanks, effects.skillRanks);
      if (skillBonus) total.skillBonuses.push(skillBonus);
      total.given.push(...givenElements(effects).map(element => ({ ...element, source: card.name, cardId: card.id, byWeapon: Boolean(card.weapon) })));
    };
    equipped.forEach(({ card, item }) => {
      const effects = itemEffects(card, item), { unique } = effects, isIgnored = Boolean(unique) && seen.has(unique);
      if (unique) seen.add(unique);
      if (isIgnored) total.ignored.push(card.id);
      else wear(card, effects);
      wear(card, ownEffects(card, figureOf));
    });
    return total;
  }
  // The Rank of a Skill with those its gear gives: up to Master, and never under what it is already, such as the 8 of Virtuoso.
  function raisedRank(rank, gained = 0) {
    return Math.max(rank, Math.min(RANKS.length, rank + gained));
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
  const signed = value => `${value > 0 ? '+' : '−'}${Math.abs(value)}`;
  function ranksText(name, value) { return `${signed(value)} ${value === 1 ? 'Rank' : 'Ranks'} ${name}`; }
  // The figures that the item of a card gives, in words, sorted: [{group, text}].
  function effectLabels(card, item) {
    const { stat, evasionBonus, damageReduction, capabilityBonuses = {}, skillRanks = {}, skillBonus } = itemEffects(card, item);
    const capabilityName = name => name.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase());
    const label = (group, text) => text && { group, text };
    return [
      label('STATS', stat && `${signed(stat.value)} ${stat.stat}`),
      ...Object.entries(skillRanks).map(([name, value]) => label('SKILLS', ranksText(name, value))),
      label('SKILLS', skillBonus && `${signed(skillBonus.bonus)} ${skillBonus.skills.join(', ')}`),
      label('DEFENSE', evasionBonus && `${signed(evasionBonus)} Evasion`), label('DEFENSE', damageReduction && `${damageReduction} Damage Reduction`),
      ...Object.entries(capabilityBonuses).map(([name, value]) => label('CAPABILITIES', `${signed(value)} ${capabilityName(name)}`))
    ].filter(Boolean);
  }
  // The elements that the item of a card gives: [{kind, id, terrains, options}].
  function itemElements(card, item) { return givenElements(itemEffects(card, item)); }

  // slotId, here and below: the socket of the book where the Weapon is, or the one whose category an added socket has.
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
    pictureOf,
    STAT_NAMES,
    MAX_CARDS,
    WEAPON_TYPES: Object.freeze(Object.keys(WEAPONS)),
    weaponRanks,
    weaponMoveList,
    isTwoHanded,
    equip,
    equipmentEffects,
    raisedRank,
    addSkillBonuses,
    ranksText,
    effectLabels,
    itemElements,
    weaponAttack,
    struggleAttack,
    weaponMoveIds,
    normalizeCards,
    normalizeCategories,
    normalizeLoadout,
    calculateBonuses
  });
})(window);
