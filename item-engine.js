(function (global) {
  'use strict';

  const VARIANTS = Object.freeze({
    Type: ['Bug', 'Dark', 'Dragon', 'Electric', 'Fairy', 'Fighting', 'Fire', 'Flying', 'Ghost', 'Grass', 'Ground', 'Ice', 'Normal', 'Poison', 'Psychic', 'Rock', 'Steel', 'Water'],
    Stat: ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'],
    'Contest Stat': ['Beauty', 'Cool', 'Cute', 'Smart', 'Tough']
  });
  // Case, accents, punctuation and a plural don't matter.
  const key = name => String(name || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '');

  // Kinds of one item, as [{name, cost}]: those it lists, or every Type, Stat or Contest Stat. A species is free text.
  function variantsOf(item) {
    const list = typeof item.variants === 'string' ? VARIANTS[item.variants] || [] : item.variants || [];
    return list.map(variant => typeof variant === 'string' ? { name: variant } : variant);
  }

  // What an item can be called: its name, its aliases, and the number of a TM alone.
  const labelsOf = item => [item.name, ...(item.aliases || []), ...(item.move ? [item.name.split(' ')[0]] : [])];

  // The place of each label in a list, the first item winning. A list of the catalogue never changes, so it is indexed once.
  const indexes = new WeakMap();
  function placesOf(items) {
    if (!indexes.has(items)) {
      const places = new Map();
      items.forEach((item, place) => labelsOf(item).map(key).forEach(label => places.has(label) || places.set(label, place)));
      indexes.set(items, places);
    }
    return indexes.get(items);
  }

  /* Finds "Potion", "potions", "TM 35", "Type Booster (Fire)" or an alias such as "Old Rod". Returns {item, variant, kind}, or null.
   * kind: the name of the variant, or what is written in brackets, such as the species of a Fossil. */
  function findItem(items, name) {
    const [, base, kind] = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(name || '') || [null, name, ''], wanted = key(base);
    if (!wanted) return null;
    const places = placesOf(items), item = items[Math.min(places.get(wanted) ?? Infinity, places.get(key(name)) ?? Infinity)];
    if (!item) return null;
    const variant = variantsOf(item).find(entry => key(entry.name) === key(kind) || key(entry.name) === wanted);
    return { item, variant: variant || null, kind: variant?.name || kind || '' };
  }

  // Names offered while typing.
  function itemNames(items) {
    return items.flatMap(item => [item.name, ...(item.aliases || []), ...variantsOf(item).filter(variant => !(item.aliases || []).includes(variant.name)).map(variant => `${item.name} (${variant.name})`)]);
  }

  // The one price of an item or of its variant, or undefined: the book prints none, or it depends on the variant.
  const priceOf = (item, variant = null) => variant?.cost ?? item.cost;

  // Price as printed: that of the variant, one price, or the range of its variants. Empty when the book prints none.
  function costText(item, variant = null) {
    const money = value => `$${value.toLocaleString('en-US')}`, cost = priceOf(item, variant);
    if (cost !== undefined) return money(cost);
    const costs = variantsOf(item).map(entry => entry.cost).filter(value => value !== undefined);
    return costs.length ? `${money(Math.min(...costs))}–${money(Math.max(...costs))}` : '';
  }

  // Address of a picture that data/sprites.yaml names, or an empty text.
  const addressOf = (sprites, picture) => !picture ? '' : /^https:/.test(picture) ? picture : `${sprites.items.source}/${picture}.png`;
  // The picture of an item, by its id, its kind, and the Type of its Move for a TM. Empty when it has none.
  function pictureUrl(sprites, { id, kind = '', moveType = '' }) {
    if (!sprites?.items) return '';
    const { ids, names = {}, kinds = {}, discs = {} } = sprites.items, ofKind = Object.entries(kinds[id] || {}).find(([name]) => key(name) === key(kind));
    return addressOf(sprites, ofKind?.[1] || names[id] || (ids.includes(id) ? id : discs[moveType]));
  }
  const categoryPictureUrl = (sprites, category) => addressOf(sprites, sprites?.items?.categories?.[category]);

  global.PTUItemEngine = Object.freeze({ pictureUrl, categoryPictureUrl, variantsOf, findItem, itemNames, priceOf, costText });
})(window);
