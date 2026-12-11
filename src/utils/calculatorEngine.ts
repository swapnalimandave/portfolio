export type CalculatorOperator = '+' | '-' | '*' | '/';

export interface CalculatorState {
  display: string;
  accumulator: number | null;
  pendingOperator: CalculatorOperator | null;
  waitingForOperand: boolean;
  expression: string;
  error: boolean;
}

export const INITIAL_CALCULATOR_STATE: CalculatorState = {
  display: '0',
  accumulator: null,
  pendingOperator: null,
  waitingForOperand: false,
  expression: '',
  error: false
};

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  // Avoid IEEE-754 artifacts such as 0.1 + 0.2 = 0.30000000000000004
  const rounded = Number.parseFloat(value.toPrecision(12));
  const str = String(rounded);
  if (str.length > 14) {
    return rounded.toExponential(6);
  }
  return str;
}

function applyOperator(left: number, right: number, op: CalculatorOperator): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      if (right === 0) return null;
      return left / right;
  }
}

function operatorSymbol(op: CalculatorOperator): string {
  switch (op) {
    case '+':
      return '+';
    case '-':
      return '−';
    case '*':
      return '×';
    case '/':
      return '÷';
  }
}

export function clearCalculator(): CalculatorState {
  return { ...INITIAL_CALCULATOR_STATE };
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (!/^[0-9]$/.test(digit)) return state;
  if (state.error) {
    return {
      ...INITIAL_CALCULATOR_STATE,
      display: digit
    };
  }
  if (state.waitingForOperand) {
    return {
      ...state,
      display: digit,
      waitingForOperand: false
    };
  }
  if (state.display === '0') {
    return { ...state, display: digit };
  }
  if (state.display.replace('-', '').length >= 13) {
    return state;
  }
  return {
    ...state,
    display: state.display + digit
  };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.error) {
    return {
      ...INITIAL_CALCULATOR_STATE,
      display: '0.'
    };
  }
  if (state.waitingForOperand) {
    return {
      ...state,
      display: '0.',
      waitingForOperand: false
    };
  }
  if (state.display.includes('.')) {
    return state;
  }
  return {
    ...state,
    display: state.display + '.'
  };
}

export function backspaceCalculator(state: CalculatorState): CalculatorState {
  if (state.error) return clearCalculator();
  if (state.waitingForOperand) return state;
  if (state.display.length <= 1 || (state.display.length === 2 && state.display.startsWith('-'))) {
    return { ...state, display: '0' };
  }
  return {
    ...state,
    display: state.display.slice(0, -1)
  };
}

export function toggleSignCalculator(state: CalculatorState): CalculatorState {
  if (state.error || state.display === '0') return state;
  return {
    ...state,
    display: state.display.startsWith('-') ? state.display.slice(1) : '-' + state.display
  };
}

export function percentCalculator(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const current = Number.parseFloat(state.display);
  if (Number.isNaN(current)) return state;
  return {
    ...state,
    display: formatNumber(current / 100),
    waitingForOperand: false
  };
}

export function inputOperator(state: CalculatorState, nextOp: CalculatorOperator): CalculatorState {
  if (state.error) return state;
  const inputValue = Number.parseFloat(state.display);
  if (Number.isNaN(inputValue)) return state;

  if (state.accumulator === null) {
    return {
      ...state,
      accumulator: inputValue,
      pendingOperator: nextOp,
      waitingForOperand: true,
      expression: `${formatNumber(inputValue)} ${operatorSymbol(nextOp)}`
    };
  }

  if (state.waitingForOperand) {
    return {
      ...state,
      pendingOperator: nextOp,
      expression: `${formatNumber(state.accumulator)} ${operatorSymbol(nextOp)}`
    };
  }

  if (state.pendingOperator) {
    const result = applyOperator(state.accumulator, inputValue, state.pendingOperator);
    if (result === null) {
      return {
        display: 'Error',
        accumulator: null,
        pendingOperator: null,
        waitingForOperand: true,
        expression: 'Cannot divide by zero',
        error: true
      };
    }
    const formatted = formatNumber(result);
    return {
      display: formatted,
      accumulator: result,
      pendingOperator: nextOp,
      waitingForOperand: true,
      expression: `${formatted} ${operatorSymbol(nextOp)}`,
      error: false
    };
  }

  return {
    ...state,
    accumulator: inputValue,
    pendingOperator: nextOp,
    waitingForOperand: true,
    expression: `${formatNumber(inputValue)} ${operatorSymbol(nextOp)}`
  };
}

export function evaluateCalculator(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  if (state.pendingOperator === null || state.accumulator === null) {
    return state;
  }
  const right = Number.parseFloat(state.display);
  if (Number.isNaN(right)) return state;

  const result = applyOperator(state.accumulator, right, state.pendingOperator);
  if (result === null) {
    return {
      display: 'Error',
      accumulator: null,
      pendingOperator: null,
      waitingForOperand: true,
      expression: 'Cannot divide by zero',
      error: true
    };
  }
  const formatted = formatNumber(result);
  return {
    display: formatted,
    accumulator: null,
    pendingOperator: null,
    waitingForOperand: true,
    expression: `${formatNumber(state.accumulator)} ${operatorSymbol(state.pendingOperator)} ${formatNumber(right)} =`,
    error: false
  };
}

export function handleCalculatorKey(state: CalculatorState, key: string): CalculatorState | null {
  if (/^[0-9]$/.test(key)) return inputDigit(state, key);
  if (key === '.') return inputDecimal(state);
  if (key === '+' || key === '-' || key === '*' || key === '/') return inputOperator(state, key);
  if (key === 'Enter' || key === '=') return evaluateCalculator(state);
  if (key === 'Backspace') return backspaceCalculator(state);
  if (key === 'Escape' || key === 'c' || key === 'C') return clearCalculator();
  if (key === '%') return percentCalculator(state);
  return null;
}
