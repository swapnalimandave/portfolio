import React, { useEffect, useState } from 'react';
import { Delete } from 'lucide-react';
import {
  CalculatorOperator,
  CalculatorState,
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
} from '../../utils/calculatorEngine';

interface CalculatorAppProps {
  isActive: boolean;
}

export const CalculatorApp: React.FC<CalculatorAppProps> = ({ isActive }) => {
  const [calc, setCalc] = useState<CalculatorState>(INITIAL_CALCULATOR_STATE);

  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const next = handleCalculatorKey(calc, e.key);
      if (next) {
        e.preventDefault();
        setCalc(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, calc]);

  const opBtn = (label: string, op: CalculatorOperator) => {
    const active = calc.pendingOperator === op && calc.waitingForOperand;
    return (
      <button
        type="button"
        onClick={() => setCalc((s) => inputOperator(s, op))}
        aria-label={`Operator ${label}`}
        className={`h-11 rounded-xl font-medium text-base transition-colors ${
          active
            ? 'bg-[#8E4960] text-white'
            : 'bg-[#E9B9C9] text-[#3B1E28] hover:bg-[#DFA7BA]'
        }`}
      >
        {label}
      </button>
    );
  };

  const numBtn = (digit: string, spanTwo = false) => (
    <button
      type="button"
      onClick={() => setCalc((s) => inputDigit(s, digit))}
      className={`${
        spanTwo ? 'col-span-2 text-left pl-5' : ''
      } h-11 rounded-xl bg-white hover:bg-[#FAF1F4] border border-[#EEDCE2] text-[#3B262D] font-medium text-base font-mono tabular-nums transition-colors`}
    >
      {digit}
    </button>
  );

  return (
    <div className="p-4 h-full flex flex-col justify-between bg-[#FDF8FA] select-none">
      {/* Display */}
      <div className="p-3.5 rounded-2xl bg-[#FFFDFD] border border-[#EFE0E5] text-right space-y-1">
        <div
          className="text-[11px] font-mono text-[#96737F] h-4 truncate tabular-nums"
          data-testid="calc-expression"
        >
          {calc.expression || 'Ready'}
        </div>
        <div
          className="text-3xl font-mono font-semibold text-[#2E1B21] truncate tabular-nums"
          data-testid="calc-display"
        >
          {calc.display}
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2 pt-3">
        <button
          type="button"
          onClick={() => setCalc(clearCalculator())}
          aria-label="Clear"
          className="h-11 rounded-xl bg-[#F6E4EA] hover:bg-[#EED5DE] text-[#5B3542] text-sm font-semibold transition-colors"
        >
          AC
        </button>
        <button
          type="button"
          onClick={() => setCalc((s) => toggleSignCalculator(s))}
          aria-label="Toggle sign"
          className="h-11 rounded-xl bg-[#F6E4EA] hover:bg-[#EED5DE] text-[#5B3542] text-sm font-semibold transition-colors"
        >
          ±
        </button>
        <button
          type="button"
          onClick={() => setCalc((s) => percentCalculator(s))}
          aria-label="Percent"
          className="h-11 rounded-xl bg-[#F6E4EA] hover:bg-[#EED5DE] text-[#5B3542] text-sm font-semibold transition-colors"
        >
          %
        </button>
        {opBtn('÷', '/')}

        {numBtn('7')}
        {numBtn('8')}
        {numBtn('9')}
        {opBtn('×', '*')}

        {numBtn('4')}
        {numBtn('5')}
        {numBtn('6')}
        {opBtn('−', '-')}

        {numBtn('1')}
        {numBtn('2')}
        {numBtn('3')}
        {opBtn('+', '+')}

        {numBtn('0')}
        <button
          type="button"
          onClick={() => setCalc((s) => inputDecimal(s))}
          aria-label="Decimal point"
          className="h-11 rounded-xl bg-white hover:bg-[#FAF1F4] border border-[#EEDCE2] text-[#3B262D] font-medium text-base font-mono transition-colors"
        >
          .
        </button>
        <button
          type="button"
          onClick={() => setCalc((s) => backspaceCalculator(s))}
          aria-label="Backspace"
          className="h-11 rounded-xl bg-[#F6E4EA] hover:bg-[#EED5DE] text-[#5B3542] flex items-center justify-center transition-colors"
        >
          <Delete className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setCalc((s) => evaluateCalculator(s))}
          aria-label="Equals"
          className="h-11 rounded-xl bg-[#B35D78] hover:bg-[#9D4D67] text-white font-semibold text-base transition-colors"
        >
          =
        </button>
      </div>
    </div>
  );
};
