import test from 'node:test';
import assert from 'node:assert/strict';
import { runAgent, practiceTools, scorePractice, formatAnswer } from './agent.mjs';

test('calculator tool + final answer formatting', () => {
  const task = { plan: (s, step) => step === 0 ? { type:'tool', tool:'calculator', args:{expr:'6*7'} } : { type:'final', answer:` ${s.observation}. ` } };
  const r = runAgent(task, practiceTools);
  assert.equal(r.answer, '42'); assert.equal(r.status, 'COMPLETED');
});
test('unknown tool is recorded, agent recovers', () => {
  const task = { plan: (s, step) => step === 0 ? { type:'tool', tool:'nope', args:{} } : { type:'final', answer:'recovered' } };
  const r = runAgent(task, practiceTools);
  assert.equal(r.answer, 'recovered'); assert.match(r.trace[0].error, /unknown_tool/);
});
test('step budget enforced', () => {
  const task = { plan: () => ({ type:'tool', tool:'lookup', args:{key:'capital_france'} }) };
  const r = runAgent(task, practiceTools, 3);
  assert.equal(r.status, 'STEP_BUDGET_EXHAUSTED'); assert.equal(r.steps, 3);
});
test('unsafe calculator expression rejected', () => {
  assert.throws(() => practiceTools.calculator({ expr: 'process.exit()' }), /unsafe_expr/);
});
test('practice scoring is exact-match, null when empty', () => {
  assert.deepEqual(scorePractice([{answer:'Paris',expected:'Paris'},{answer:'paris',expected:'Paris'}]), {correct:1,total:2,rate:0.5});
  assert.equal(scorePractice([]).rate, null);
  assert.equal(formatAnswer('  H2O. '), 'H2O');
});
