export function colIndexToLetter(index: number): string {
  let col = '';
  let n = index;
  while (n >= 0) {
    col = String.fromCharCode((n % 26) + 65) + col;
    n = Math.floor(n / 26) - 1;
  }
  return col;
}

export function letterToColIndex(letters: string): number {
  let result = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function cellKey(row: number, col: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function parseCellKey(key: string): { row: number; col: number } | null {
  const match = key.trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (!match) return null;
  const col = letterToColIndex(match[1]);
  const row = Number(match[2]) - 1;
  if (row < 0 || col < 0) return null;
  return { row, col };
}

function expandRange(rangeStr: string): string[] {
  const parts = rangeStr.split(':');
  if (parts.length !== 2) return [rangeStr.trim().toUpperCase()];
  const start = parseCellKey(parts[0]);
  const end = parseCellKey(parts[1]);
  if (!start || !end) return [];

  const rMin = Math.min(start.row, end.row);
  const rMax = Math.max(start.row, end.row);
  const cMin = Math.min(start.col, end.col);
  const cMax = Math.max(start.col, end.col);
  const keys: string[] = [];

  for (let r = rMin; r <= rMax; r += 1) {
    for (let c = cMin; c <= cMax; c += 1) {
      keys.push(cellKey(r, c));
    }
  }
  return keys;
}

function toNumber(raw: string): number {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const cleaned = raw.replace(/[$,\s%]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function splitTopLevelArgs(argText: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < argText.length; i += 1) {
    const ch = argText[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      args.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim() !== '') args.push(current.trim());
  return args;
}

// Safe recursive-descent arithmetic evaluator (no eval / Function)
function evaluateArithmetic(expr: string): number {
  let pos = 0;
  const src = expr.replace(/\s+/g, '');

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < src.length && (src[pos] === '+' || src[pos] === '-')) {
      const op = src[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < src.length && (src[pos] === '*' || src[pos] === '/')) {
      const op = src[pos++];
      const rhs = parseFactor();
      if (op === '*') val *= rhs;
      else val = rhs === 0 ? NaN : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    if (src[pos] === '+') {
      pos += 1;
      return parseFactor();
    }
    if (src[pos] === '-') {
      pos += 1;
      return -parseFactor();
    }
    if (src[pos] === '(') {
      pos += 1;
      const val = parseExpr();
      if (src[pos] === ')') pos += 1;
      return val;
    }
    const start = pos;
    while (pos < src.length && /[0-9.]/.test(src[pos])) pos += 1;
    if (pos === start) return NaN;
    return Number(src.slice(start, pos));
  };

  const result = parseExpr();
  if (pos !== src.length) return NaN;
  return result;
}

export function evaluateCellValue(
  key: string,
  cells: Record<string, string>,
  visited = new Set<string>()
): string {
  const normalizedKey = key.toUpperCase().replace(/\$/g, '');
  const raw = cells[normalizedKey] ?? '';
  if (!raw.startsWith('=')) return raw;

  if (visited.has(normalizedKey)) return '#CYCLE!';
  const nextVisited = new Set(visited);
  nextVisited.add(normalizedKey);

  try {
    const formula = raw.slice(1).trim();

    const getNumericValuesFromArg = (arg: string): number[] => {
      const trimmed = arg.trim();
      if (trimmed.includes(':')) {
        return expandRange(trimmed)
          .map((k) => evaluateCellValue(k, cells, nextVisited))
          .filter((v) => v !== '' && !Number.isNaN(Number(v.replace(/[$,\s%]/g, ''))))
          .map(toNumber);
      }
      if (parseCellKey(trimmed)) {
        const val = evaluateCellValue(trimmed, cells, nextVisited);
        return val === '' ? [] : [toNumber(val)];
      }
      const num = Number(trimmed);
      return Number.isFinite(num) ? [num] : [];
    };

    const resolveFunctions = (text: string): string => {
      const fnRegex = /\b(SUM|AVERAGE|AVG|COUNT|MIN|MAX|MEDIAN|ROUND|IF|CONCAT)\s*\(/i;
      let working = text;
      let safety = 0;

      while (safety < 20) {
        safety += 1;
        const match = fnRegex.exec(working);
        if (!match) break;

        const fnName = match[1].toUpperCase();
        const openIdx = match.index + match[0].length - 1;
        let depth = 1;
        let closeIdx = openIdx + 1;
        while (closeIdx < working.length && depth > 0) {
          if (working[closeIdx] === '(') depth += 1;
          else if (working[closeIdx] === ')') depth -= 1;
          closeIdx += 1;
        }
        if (depth !== 0) return '#ERR!';

        const inner = working.slice(openIdx + 1, closeIdx - 1);
        const args = splitTopLevelArgs(inner);
        let replacement = '0';

        if (fnName === 'SUM') {
          const vals = args.flatMap(getNumericValuesFromArg);
          replacement = String(vals.reduce((a, b) => a + b, 0));
        } else if (fnName === 'AVERAGE' || fnName === 'AVG') {
          const vals = args.flatMap(getNumericValuesFromArg);
          replacement =
            vals.length === 0 ? '0' : String(vals.reduce((a, b) => a + b, 0) / vals.length);
        } else if (fnName === 'COUNT') {
          const vals = args.flatMap(getNumericValuesFromArg);
          replacement = String(vals.length);
        } else if (fnName === 'MIN') {
          const vals = args.flatMap(getNumericValuesFromArg);
          replacement = vals.length === 0 ? '0' : String(Math.min(...vals));
        } else if (fnName === 'MAX') {
          const vals = args.flatMap(getNumericValuesFromArg);
          replacement = vals.length === 0 ? '0' : String(Math.max(...vals));
        } else if (fnName === 'MEDIAN') {
          const vals = args.flatMap(getNumericValuesFromArg).sort((a, b) => a - b);
          if (vals.length === 0) replacement = '0';
          else {
            const mid = Math.floor(vals.length / 2);
            replacement =
              vals.length % 2 === 0
                ? String((vals[mid - 1] + vals[mid]) / 2)
                : String(vals[mid]);
          }
        } else if (fnName === 'ROUND') {
          const val = evaluateArithmetic(replaceRefs(args[0] ?? '0'));
          const digits = Math.max(0, Math.round(Number(args[1] ?? 0)));
          const factor = 10 ** digits;
          replacement = Number.isFinite(val)
            ? String(Math.round(val * factor) / factor)
            : '#VALUE!';
        } else if (fnName === 'CONCAT') {
          const pieces = args.map((arg) => {
            const t = arg.trim();
            if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
              return t.slice(1, -1);
            }
            if (parseCellKey(t)) return evaluateCellValue(t, cells, nextVisited);
            return t;
          });
          return pieces.join('');
        } else if (fnName === 'IF') {
          const cond = args[0] ?? '';
          const trueVal = (args[1] ?? '').trim().replace(/^["']|["']$/g, '');
          const falseVal = (args[2] ?? '').trim().replace(/^["']|["']$/g, '');
          const comp = cond.match(/^(.+?)(>=|<=|<>|!=|=|>|<)(.+)$/);
          let result = false;
          if (comp) {
            const left = evaluateArithmetic(replaceRefs(comp[1]));
            const right = evaluateArithmetic(replaceRefs(comp[3]));
            const op = comp[2];
            if (op === '>') result = left > right;
            else if (op === '<') result = left < right;
            else if (op === '>=') result = left >= right;
            else if (op === '<=') result = left <= right;
            else if (op === '=') result = left === right;
            else result = left !== right;
          }
          return result ? trueVal : falseVal;
        }

        working =
          working.slice(0, match.index) + replacement + working.slice(closeIdx);
      }
      return working;
    };

    const replaceRefs = (text: string): string =>
      text.replace(/\$?([A-Z]+)\$?(\d+)/gi, (ref) => {
        const val = evaluateCellValue(ref, cells, nextVisited);
        return String(toNumber(val));
      });

    const withFns = resolveFunctions(formula);
    if (!withFns.includes('#') && /^[a-zA-Z]/.test(withFns) && !/^[0-9+\-*/().\s]+$/.test(withFns)) {
      return withFns;
    }
    if (withFns.startsWith('#')) return withFns;

    const numericExpr = replaceRefs(withFns);
    const num = evaluateArithmetic(numericExpr);
    if (!Number.isFinite(num)) return '#DIV/0!';
    return Number.isInteger(num)
      ? String(num)
      : String(Math.round(num * 10000) / 10000);
  } catch {
    return '#ERROR!';
  }
}
