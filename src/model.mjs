export class InputError extends Error {}

export function generate(runs) {
  if (![8, 16].includes(runs)) throw new InputError('L8 または L16 を選んでください。');
  const width = Math.log2(runs);
  return {
    source: 'generated',
    encoding: 'levels',
    headings: Array(runs - 1).fill(null),
    rows: Array.from({ length: runs }, (_, r) => {
      let bits = 0;
      for (let i = 0; i < width; i++) bits = (bits << 1) | ((r >> i) & 1);
      return Array.from({ length: runs - 1 }, (_, i) => {
        let flag = bits & (i + 1), parity = 0;
        while (flag) { parity ^= flag & 1; flag >>= 1; }
        return parity ? -1 : 1;
      });
    }),
  };
}

export function toPaste(rows, encoding = 'levels') {
  return rows.map((row) => row.map((n) => encoding === 'levels' ? (n === 1 ? '1' : '2') : String(n)).join('\t')).join('\n');
}

function tokenize(row) {
  if (row.includes('\t')) return row.split('\t').map((value) => value.trim());
  if (row.includes(',')) return row.split(',').map((value) => value.trim());
  return row.trim().split(/\s+/u);
}

export function parseTable(input, { header = false, rowIds = false } = {}) {
  if (input.length > 30000) throw new InputError('30,000文字以内の表を貼り付けてください。');
  const lines = String(input).normalize('NFKC').replaceAll('−', '-').split(/\r\n|\n|\r/u)
    .map((line, index) => ({ line, index: index + 1 })).filter(({ line }) => line.trim().length);
  if (lines.length === 0) throw new InputError('表を貼り付けてください。');
  const headerLine = header ? lines.shift() : null;
  if (lines.length < 4 || lines.length > 64 || lines.length % 4 !== 0) {
    throw new InputError('実験行は4〜64行（4の倍数）にしてください。');
  }
  const cells = lines.map(({ line }) => tokenize(line).slice(rowIds ? 1 : 0));
  const width = cells[0].length;
  if (width < 2 || width >= lines.length) {
    throw new InputError('データ列は2列以上、実験行数未満にしてください。');
  }
  for (let r = 0; r < cells.length; r++) {
    if (cells[r].length !== width) {
      throw new InputError(lines[r].index + '行目の列数が異なります。空欄や区切りを確認してください。');
    }
    for (let c = 0; c < width; c++) {
      if (!['1', '2', '+1', '-1'].includes(cells[r][c])) {
        throw new InputError(lines[r].index + '行目、データ列' + (c + 1) + '：1/2 または ±1 を入力してください。');
      }
    }
  }
  const flat = cells.flat();
  const anyLevel2 = flat.includes('2'), anySigned = flat.some((token) => token === '+1' || token === '-1');
  if (anyLevel2 && anySigned) throw new InputError('1/2 と ±1 を混ぜず、表全体で同じ表記にそろえてください。');
  const encoding = anySigned ? 'signs' : 'levels';
  const rows = cells.map((row) => row.map((token) => token === '2' || token === '-1' ? -1 : 1));
  const headings = headerLine ? tokenize(headerLine.line).slice(rowIds ? 1 : 0) : Array(width).fill(null);
  if (headings.length !== width || headings.some((heading) => heading === '')) {
    throw new InputError('見出し行の列数・空欄を確認してください。');
  }
  assertOrthogonal(rows);
  return { source: 'pasted', rows, headings, encoding };
}

export function assertOrthogonal(rows) {
  for (let i = 0; i < rows[0].length; i++) {
    if (rows.reduce((sum, row) => sum + row[i], 0) !== 0) {
      throw new InputError('列' + (i + 1) + '：2水準の回数が同じではありません。');
    }
    for (let j = 0; j < i; j++) {
      if (rows.reduce((sum, row) => sum + row[j] * row[i], 0) !== 0) {
        throw new InputError('列' + (j + 1) + 'と列' + (i + 1) + '：2水準の組み合わせが同数ではありません。');
      }
    }
  }
}

export function parseAssignments(raw, width) {
  if (raw.length > 800) throw new InputError('割付は800文字以内で入力してください。');
  const value = raw.normalize('NFKC').replace(/[^\S\r\n]*([×*])[^\S\r\n]*/gu, '$1').trim();
  if (!value) return [];
  const parts = value.split(/[,、;\n]+|\s+(?=[A-Za-z])/u).map((s) => s.trim()).filter(Boolean);
  const used = new Set();
  return parts.map((part) => {
    const parsed = /^([A-Za-z](?:[×*]?[A-Za-z])?)\s*=\s*(\d+)$/u.exec(part);
    if (!parsed) throw new InputError('A=3、D=9、A×D=10 の形で入力してください。');
    const name = parsed[1].toUpperCase().replace(/[×*]/gu, '').split('').sort().join('');
    if (name.length === 2 && name[0] === name[1]) throw new InputError('交互作用は異なる2因子を指定してください。');
    if (used.has(name)) throw new InputError(displayName(name) + ' が重複しています。');
    const column = Number(parsed[2]);
    if (column < 1 || column > width) throw new InputError(displayName(name) + ' は列1〜' + width + 'に割り付けてください。');
    used.add(name);
    return { name, column };
  });
}

export function displayName(name) {
  return name.split('').join('×');
}

export function inspect(table, a, b, assignments = []) {
  const { rows } = table;
  const width = rows[0].length;
  if (![a, b].every((n) => Number.isInteger(n) && n >= 1 && n <= width) || a === b) {
    throw new InputError('異なる2列を選んでください。');
  }
  const product = rows.map((row) => row[a - 1] * row[b - 1]);
  const matches = [];
  const regularProduct = table.source === 'generated' ? (a ^ b) : null;
  const at = (c) => assignments.filter(({ column }) => column === c);
  const factors = (c) => at(c).filter(({ name }) => name.length === 1);
  const factorA = factors(a), factorB = factors(b);
  const effect = factorA.length === 1 && factorB.length === 1 ? [factorA[0].name, factorB[0].name].sort().join('') : null;

  const intended = effect ? assignments.find(({ name }) => name === effect) : null;
  for (let i = 0; i < width; i++) {
    const concordant = rows.reduce((count, row, j) => count + (row[i] === product[j] ? 1 : 0), 0);
    if (concordant !== rows.length && concordant !== 0) continue;
    const used = at(i + 1);
    const conflicts = used.filter(({ name }) => name !== effect);
    matches.push({
      column: i + 1,
      relation: concordant > 0 ? 'same' : 'opposite',
      conflicts,
      used,
      intendedHere: intended?.column === i + 1,
    });
  }
  return { product, matches, regularProduct, effect, intended, wrongAssignment: Boolean(intended && !matches.some(({ column }) => column === intended.column)) };
}

export const pasteExample = 'A\tD\t候補\t別列\n' +
  toPaste(generate(8).rows.map((r) => [r[0], r[1], -r[2], r[3]]), 'signs');
