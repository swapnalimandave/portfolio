import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_CALCULATOR_STATE,
  backspaceCalculator,
  clearCalculator,
  evaluateCalculator,
  handleCalculatorKey,
  inputDecimal,
  inputDigit,
  inputOperator,
  percentCalculator,
  toggleSignCalculator
} from './calculatorEngine';

test('calculator performs basic arithmetic and avoids IEEE-754 float artifacts', () => {
  let state = INITIAL_CALCULATOR_STATE;
  state = inputDigit(state, '0');
  state = inputDecimal(state);
  state = inputDigit(state, '1');
  state = inputOperator(state, '+');
  state = inputDigit(state, '0');
  state = inputDecimal(state);
  state = inputDigit(state, '2');
  state = evaluateCalculator(state);
  assert.equal(state.display, '0.3');
  assert.equal(state.error, false);
});

test('calculator handles chained operations, backspace, sign toggle, and percent', () => {
  let state = INITIAL_CALCULATOR_STATE;
  state = inputDigit(state, '1');
  state = inputDigit(state, '2');
  state = inputDigit(state, '5');
  state = backspaceCalculator(state);
  assert.equal(state.display, '12');

  state = inputOperator(state, '*');
  state = inputDigit(state, '3');
  state = inputOperator(state, '-');
  assert.equal(state.display, '36');

  state = inputDigit(state, '6');
  state = evaluateCalculator(state);
  assert.equal(state.display, '30');

  state = toggleSignCalculator(state);
  assert.equal(state.display, '-30');

  state = percentCalculator(state);
  assert.equal(state.display, '-0.3');

  state = clearCalculator();
  assert.equal(state.display, '0');
});

test('calculator reports division by zero gracefully and recovers on next digit', () => {
  let state = INITIAL_CALCULATOR_STATE;
  state = inputDigit(state, '9');
  state = inputOperator(state, '/');
  state = inputDigit(state, '0');
  state = evaluateCalculator(state);
  assert.equal(state.error, true);
  assert.equal(state.display, 'Error');

  state = inputDigit(state, '7');
  assert.equal(state.error, false);
  assert.equal(state.display, '7');
});

test('handleCalculatorKey maps keyboard keys accurately', () => {
  let state = INITIAL_CALCULATOR_STATE;
  for (const k of ['4', '5', '+', '5', 'Enter']) {
    state = handleCalculatorKey(state, k) ?? state;
  }
  assert.equal(state.display, '50');
  state = handleCalculatorKey(state, 'Escape') ?? state;
  assert.equal(state.display, '0');
});
