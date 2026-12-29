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

  // Finds "Potion", "potions", "Type Booster (Fire)" or an alias such as "Old Rod". Returns {item, variant}, or null.
  function findItem(items, name) {
    const [, base, kind] = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(name || '') || [null, name, ''], wanted = key(base);
    if (!wanted) return null;
    const full = key(name), item = items.find(entry => [entry.name, ...(entry.aliases || [])].some(label => key(label) === wanted || key(label) === full));
    if (!item) return null;
    const variant = variantsOf(item).find(entry => key(entry.name) === key(kind) || key(entry.name) === wanted);
    return { item, variant: variant || null };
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

  // Address of the picture of an item, or an empty text: see data/sprites.yaml.
  function pictureUrl(sprites, id) {
    return sprites?.items?.ids.includes(id) ? `${sprites.items.source}/${id}.png` : '';
  }

  global.PTUItemEngine = Object.freeze({ pictureUrl, variantsOf, findItem, itemNames, priceOf, costText });
})(window);
