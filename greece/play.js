// Data for the Together section. Dates repeat what the linked moment in islands.js says,
// so its source covers them. FIT is our own light hearted reading of the same moments.
const spring = [3, 4, 5], summer = [6, 7, 8], autumn = [9, 10, 11];
export const SEASONS = [
  { id: 'naxos', theme: 'wild', what: 'Migrating birds at the lagoon', when: 'Late March to early May', months: [3, 4, 5] },
  { id: 'folegandros', theme: 'wild', what: "Eleonora's falcons over the cliffs", when: 'March to October', months: [3, 4, 5, 6, 7, 8, 9, 10] },
  { id: 'tilos', theme: 'wild', what: 'The most kinds of birds', when: 'Spring and autumn', months: [...spring, ...autumn] },
  { id: 'lesvos', theme: 'wild', what: 'Birds at the Kalloni salt pans', when: 'Spring and autumn', months: [...spring, ...autumn] },
  { id: 'santorini', theme: 'slow', what: 'Quieter weeks for the caldera walk', when: 'April to mid June, and from mid September', months: [4, 5, 6, 9, 10] },
  { id: 'santorini', theme: 'film', what: 'Open air cinema in Kamari', when: 'May to October', months: [5, 6, 7, 8, 9, 10] },
  { id: 'milos', theme: 'film', what: 'Free films in the rocks on Kimolos', when: 'June to September', months: [6, 7, 8, 9] },
  { id: 'crete', theme: 'film', what: 'Garden cinemas in Chania', when: 'Summer', months: summer },
  { id: 'crete', theme: 'wild', what: 'Vultures by day, a few observatory nights', when: 'Summer', months: summer },
  { id: 'folegandros', theme: 'food', what: 'Watermelon pie', when: 'Summer', months: summer },
  { id: 'tilos', theme: 'slow', what: 'The bar in the empty village', when: 'Summer', months: summer },
];
SEASONS.push({ id: 'athens', theme: 'film', what: 'Outdoor cinema under the Acropolis', when: 'Usually May through September', months: [5, 6, 7, 8, 9] });
export const TRAITS = {
  eat: 'good food', wild: 'birds and wild places', stars: 'dark skies', film: 'film nights', craft: 'handmade things',
  quiet: 'peace and quiet', town: 'a lively town', easy: 'an easy trip', swim: 'great swimming',
};
export const FIT = {
  naxos: { eat: 3, wild: 2, film: 2, easy: 3, swim: 3, town: 2 },
  sifnos: { eat: 3, craft: 3, quiet: 2 },
  folegandros: { eat: 2, wild: 2, quiet: 3 },
  santorini: { eat: 2, film: 3, easy: 3, town: 3 },
  milos: { eat: 2, film: 2, easy: 2, swim: 3 },
  syros: { eat: 2, film: 3, easy: 2, town: 3 },
  tilos: { wild: 3, quiet: 3, swim: 2 },
  lesvos: { eat: 3, wild: 3, easy: 2, town: 1 },
  crete: { eat: 3, wild: 2, stars: 2, film: 2, easy: 3, swim: 2, town: 3 },
  kefalonia: { eat: 2, stars: 3, easy: 2, swim: 2, quiet: 1 },
};
export const QUESTIONS = [
  ['A free morning. What gets you out of bed?', [['Binoculars and somewhere quiet', 'wild'], ['Being first at the bakery', 'eat'], ['A swim before anyone is up', 'swim']]],
  ['It gets dark. Where are you?', [['Watching a film outdoors', 'film'], ['Looking through a telescope', 'stars'], ['Still at the table', 'eat']]],
  ['One thing to bring home?', [['A bowl from the potter', 'craft'], ['Something sweet in a box', 'eat'], ['A photo of a bird', 'wild']]],
  ['How do you want to arrive?', [['A short flight', 'easy'], ['By boat, as far as it goes', 'quiet']]],
  ['Pick a village.', [['Cafés, music and a full square', 'town'], ['Two tavernas and a cat', 'quiet']]],
];
/** `on` names the islands that call for an item. No `on` means every trip. */
export const PACK = [
  { id: 'passport', name: 'Passports' },
  { id: 'plug', name: 'Plug adapter, type C or F' },
  { id: 'sun', name: 'Sunscreen and hats' },
  { id: 'swim', name: 'Swimsuits and a quick drying towel' },
  { id: 'film', name: 'The Polaroid camera and film' },
  { id: 'plato', name: "Plato's Apology, the short one", why: 'to read before the Agora. The Republic can wait', on: ['athens'] },
  { id: 'scope', name: 'Binoculars, or the scope and tripod', why: 'for the birds', on: ['naxos', 'folegandros', 'tilos', 'lesvos', 'crete'] },
  { id: 'red', name: 'A small red flashlight', why: 'for star nights', on: ['crete', 'kefalonia'] },
  { id: 'layer', name: 'A warm layer', why: 'for the late film', on: ['athens', 'naxos', 'santorini', 'milos', 'syros', 'crete'] },
  { id: 'cash', name: 'Cash for tickets', why: 'for the cinema door', on: ['santorini'] },
  { id: 'picnic', name: 'Picnic blanket and cooler bag', why: 'for beach lunches', on: ['milos', 'tilos'] },
  { id: 'shade', name: 'Beach shade and water bottles', why: 'most beaches have no facilities', on: ['tilos'] },
  { id: 'shoes', name: 'Walking shoes', why: 'for the paths', on: ['folegandros', 'santorini', 'tilos', 'crete'] },
  { id: 'boat', name: 'Something for seasickness', why: 'you arrive by boat', on: ['sifnos', 'folegandros', 'tilos'] },
  { id: 'car', name: "Driver's license", why: 'for a rental car', on: ['lesvos'] },
  { id: 'room', name: 'Room in the bag', why: 'for pottery', on: ['sifnos'] },
];
