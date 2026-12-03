#!/usr/bin/env node
// Writes the current questions as CSV (to stdout), e.g. to switch to editing in a spreadsheet:
//   npm run export-csv > questions.csv
const { loadQuestions, questionsToCsv } = require('./lib/load');
process.stdout.write(questionsToCsv(loadQuestions().questions));
