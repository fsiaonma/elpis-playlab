/**
 * Zero-eval safe recursive-descent math expression evaluator.
 * Supports: + - * / ^ ( ) unary +/-, numbers, identifiers, and whitelisted functions.
 */

const SAFE_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  sqrt: (x) => (x < 0 ? 0 : Math.sqrt(x)),
  pow: Math.pow,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: (x) => (x <= 0 ? 0 : Math.log(x)),
  log10: (x) => (x <= 0 ? 0 : Math.log10(x)),
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
};

const SAFE_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
};

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let start = i;
      while (i < expr.length && /[0-9.]/.test(expr[i])) i++;
      const num = Number(expr.slice(start, i));
      if (!Number.isFinite(num)) throw new Error(`Invalid number near ${expr.slice(start, i)}`);
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let start = i;
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) i++;
      tokens.push({ type: 'id', value: expr.slice(start, i) });
      continue;
    }
    if (ch === '*' && expr[i + 1] === '*') {
      tokens.push({ type: 'op', value: '^' });
      i += 2;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    throw new Error(`Disallowed character in formula: ${ch}`);
  }
  return tokens;
}

export function evaluateFormula(expr: string, vars: Record<string, number>): number {
  const cleaned = String(expr || '').trim();
  if (!cleaned || cleaned.length > 240) return NaN;

  const tokens = tokenize(cleaned);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '+' || (peek() as { value: string }).value === '-')) {
      const op = (consume() as { value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '*' || (peek() as { value: string }).value === '/')) {
      const op = (consume() as { value: string }).value;
      const right = parsePower();
      if (op === '/') {
        left = Math.abs(right) < 1e-9 ? left / (right < 0 ? -1e-9 : 1e-9) : left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '-') {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of formula');
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      return val;
    }
    if (tok.type === 'id') {
      consume();
      if (peek()?.type === 'paren' && (peek() as { value: string }).value === '(') {
        consume();
        const fn = SAFE_FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function: ${tok.value}`);
        const args: number[] = [];
        if (!(peek()?.type === 'paren' && (peek() as { value: string }).value === ')')) {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        const close = consume();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error(`Missing closing parenthesis for ${tok.value}`);
        }
        return fn(...args);
      }
      if (Object.prototype.hasOwnProperty.call(vars, tok.value)) {
        const v = Number(vars[tok.value]);
        return Number.isFinite(v) ? v : 0;
      }
      if (Object.prototype.hasOwnProperty.call(SAFE_CONSTANTS, tok.value)) {
        return SAFE_CONSTANTS[tok.value];
      }
      throw new Error(`Unknown variable: ${tok.value}`);
    }
    throw new Error(`Unexpected token`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens');
  }
  return Number.isFinite(result) ? result : NaN;
}

export function isValidFormula(expr: string, sampleVars: Record<string, number>): boolean {
  try {
    const val = evaluateFormula(expr, sampleVars);
    return Number.isFinite(val);
  } catch {
    return false;
  }
}
