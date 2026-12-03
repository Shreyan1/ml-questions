// Allowed values, their short codes, and their logical sort order (array order).
// Difficulty levels (not degrees). Codes L1-L5 are what the table shows.
const LEVELS = [
  { name: 'Beginner', code: 'L1' },      // definitions and intuition, no derivation
  { name: 'Elementary', code: 'L2' },    // apply a standard result, small worked computations
  { name: 'Intermediate', code: 'L3' },  // standard derivations from a first full ML course
  { name: 'Advanced', code: 'L4' },      // deeper reasoning: optimisation, architectures, trade-offs
  { name: 'Expert', code: 'L5' },        // graduate-level proofs and theory
];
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

module.exports = { LEVELS, LENGTHS, NATURES, STATUSES, slug, find };
