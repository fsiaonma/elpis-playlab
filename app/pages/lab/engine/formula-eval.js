const SAFE_FUNCTIONS = {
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

const SAFE_CONSTANTS = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
};

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      while (i < expr.length && /[0-9.]/.test(expr[i])) i++;
      tokens.push({ type: 'num', value: Number(expr.slice(start, i)) });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) i++;
      tokens.push({ type: 'id', value: expr.slice(start, i) });
      continue;
    }
    if (ch === '*' && expr[i + 1] === '*') {
      tokens.push({ type: 'op', value: '^' });
      i += 2;
      continue;
    }
    if ('+-*/^'.includes(ch)) { tokens.push({ type: 'op', value: ch }); i++; continue; }
    if (ch === '(' || ch === ')') { tokens.push({ type: 'paren', value: ch }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'comma' }); i++; continue; }
    throw new Error(`Disallowed char: ${ch}`);
  }
  return tokens;
}

export function evaluateFormula(expr, vars = {}) {
  const cleaned = String(expr || '').trim();
  if (!cleaned) return 0;
  try {
    const tokens = tokenize(cleaned);
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function parseTerm() {
      let left = parsePow();
      while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePow();
        if (op === '/') {
          left = Math.abs(right) < 1e-9 ? left / (right < 0 ? -1e-9 : 1e-9) : left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }
    function parsePow() {
      const base = parseUnary();
      if (peek()?.type === 'op' && peek().value === '^') {
        consume();
        return Math.pow(base, parsePow());
      }
      return base;
    }
    function parseUnary() {
      if (peek()?.type === 'op' && peek().value === '-') { consume(); return -parseUnary(); }
      if (peek()?.type === 'op' && peek().value === '+') { consume(); return parseUnary(); }
      return parsePrimary();
    }
    function parsePrimary() {
      const tok = peek();
      if (!tok) return 0;
      if (tok.type === 'num') { consume(); return tok.value; }
      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const v = parseExpr();
        consume();
        return v;
      }
      if (tok.type === 'id') {
        consume();
        if (peek()?.type === 'paren' && peek().value === '(') {
          consume();
          const fn = SAFE_FUNCTIONS[tok.value];
          const args = [];
          if (!(peek()?.type === 'paren' && peek().value === ')')) {
            args.push(parseExpr());
            while (peek()?.type === 'comma') { consume(); args.push(parseExpr()); }
          }
          consume();
          return fn ? fn(...args) : 0;
        }
        if (Object.prototype.hasOwnProperty.call(vars, tok.value)) return Number(vars[tok.value]) || 0;
        if (Object.prototype.hasOwnProperty.call(SAFE_CONSTANTS, tok.value)) return SAFE_CONSTANTS[tok.value];
      }
      return 0;
    }
    const res = parseExpr();
    return Number.isFinite(res) ? res : 0;
  } catch {
    return 0;
  }
}
