// Allowed values, their short codes, and their logical sort order (array order).
// Difficulty levels (not degrees). Codes L1-L5 are what the table shows.
const LEVELS = [
  { name: 'Beginner', code: 'L1' },      // definitions and intuition, no derivation
  { name: 'Elementary', code: 'L2' },    // apply a standard result, small worked computations
  { name: 'Intermediate', code: 'L3' },  // standard derivations from a first full ML course
  { name: 'Advanced', code: 'L4' },      // deeper reasoning: optimisation, architectures, trade-offs
  { name: 'Expert', code: 'L5' },        // graduate-level proofs and theory
];
// The level and length rubric (README, "Levels and lengths"), as rules the validator enforces.
// allowedLengths: which answer lengths each level may have. maxSteps: the most answer steps a level may have.
const LEVEL_RULES = {
  Beginner: { allowedLengths: ['One-liner', 'Short'], maxSteps: 5 },
  Elementary: { allowedLengths: ['One-liner', 'Short', 'Medium'], maxSteps: 6 },
  Intermediate: { allowedLengths: ['Short', 'Medium', 'Long'] },
  Advanced: { allowedLengths: ['Medium', 'Long'] },
  Expert: { allowedLengths: ['Medium', 'Long'] },
};
// maxSteps per length; minutes: the range an answer_length_hint may state (e.g. "about 3 minutes").
const LENGTH_RULES = {
  'One-liner': { maxSteps: 3, minutes: [0, 0.99] },
  Short: { maxSteps: 5, minutes: [0, 2] },
  Medium: { maxSteps: 7, minutes: [1, 5] },
  Long: { maxSteps: 8, minutes: [5, 15] },
};
// Length is shown as the full word.
const LENGTHS = [
  { name: 'One-liner', code: 'One-liner' },
  { name: 'Short', code: 'Short' },
  { name: 'Medium', code: 'Medium' },
  { name: 'Long', code: 'Long' },
];
const NATURES = [
  { name: 'Theoretical', code: 'Th' },
  { name: 'Mathematical', code: 'Mat' },
  { name: 'Both', code: 'Th+Mat' },
];
// draft: question only, answer "coming soon". sample: example entry with full answer. done: real entry.
const STATUSES = ['draft', 'sample', 'done'];

function slug(s) {
  return String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function find(list, name) {
  const i = list.findIndex((x) => x.name === name);
  return i < 0 ? null : { ...list[i], index: i, slug: slug(name) };
}

module.exports = { LEVELS, LENGTHS, NATURES, STATUSES, LEVEL_RULES, LENGTH_RULES, slug, find };
