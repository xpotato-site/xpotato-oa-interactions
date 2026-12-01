import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertOrthogonal, generate, inspect, InputError, parseAssignments, parseTable, pasteExample, toPaste } from '../src/model.mjs';

test('L8/L16 follow the numbered convention, balance, and orthogonality for every column pair', () => {
  for (const runs of [8, 16]) {
    const table = generate(runs);
    assert.equal(table.rows.length, runs);
    assert.equal(table.rows[0].length, runs - 1);
    assert.deepEqual(table.rows[0], Array(runs - 1).fill(1));
    const firstBlock = (runs >> 1) - 1;
    assert.deepEqual(table.rows[1], [...Array(firstBlock).fill(1), ...Array(runs / 2).fill(-1)]);
    assertOrthogonal(table.rows);
    for (let a = 1; a < runs; a++) {
      for (let b = a + 1; b < runs; b++) {
        const r = inspect(table, a, b);
        assert.deepEqual(r.matches.map((m) => [m.column,m.relation]), [[a ^ b, 'same']]);
        assert.deepEqual(r.product, table.rows.map((row) => row[(a ^ b) - 1]));
      }
    }
  }
  assert.throws(() => generate(12), InputError);
});

test('L16 A=3, D=9 gives 10; correctly booked, wrong, occupied and multiply assigned are distinguished', () => {
  const plan = (text) => inspect(generate(16), 3, 9, parseAssignments(text, 15));
  assert.equal(plan('A=3, D=9').effect, 'AD');
  assert.equal(plan('A=3, D=9').matches[0].column, 10);
  assert.equal(plan('A=3, D=9, DA=10').matches[0].intendedHere, true);
  assert.equal(plan('A=3, D=9, A×D=11').wrongAssignment, true);
  const collision = plan('A=3, D=9, B=10, AD=10');
  assert.deepEqual(collision.matches[0].conflicts, [{ name: 'B', column: 10 }]);
  assert.equal(collision.matches[0].intendedHere, true);
  assert.deepEqual(plan('A=3, D=9, BC=10').matches[0].conflicts, [{ name: 'BC', column: 10 }]);
});

test('pasted data can be reordered or have opposite polarity without using displayed XOR indices', () => {
  const result = inspect(parseTable(pasteExample, { header: true }), 1, 2);
  assert.equal(result.regularProduct, null);
  assert.deepEqual(result.matches.map((m) => [m.column, m.relation]), [[3, 'opposite']]);
  const original = generate(16).rows;
  const pasted = original.map(row => [row[9], row[8], row[2], row[1]]).reverse();
  const actual = inspect(parseTable(toPaste(pasted)), 2, 3);
  assert.deepEqual(actual.matches.map((m) => [m.column, m.relation]), [[1, 'same']]);
  // The alternate ordering (same product moved to column 4) contradicts naked position XOR.
  const shuffled = inspect(parseTable(toPaste(pasted.map(row => [row[3], row[1], row[2], row[0]]))), 2, 3);
  assert.equal(2 ^ 3, 1);
  assert.deepEqual(shuffled.matches.map((m) => [m.column,m.relation]), [[4, 'same']]);
});

test('a balanced orthogonal subset can omit the matching column', () => {
  const [a,b] = [1, 2];
  const subset = generate(8).rows.map(row => [row[0], row[1], row[3]]);
  const result = inspect(parseTable(toPaste(subset)), a, b);
  assert.equal(result.matches.length, 0);
  assert.equal(result.product.length, 8);
});

// Paley order-12 construction is independently orthogonal and nonregular.
function paley12() {
  const square = new Set(Array.from({ length: 5 }, (_, i) => (i + 1) ** 2 % 11));
  const core = Array.from({ length: 11 }, (_, i) =>
    Array.from({ length: 11 }, (_, j) => square.has((j - i + 11) % 11) ? 1 : -1));
  return [Array(11).fill(1), ...core];
}
test('no exact match does not imply independence: nonregular L12 has partial correlations', () => {
  const table = parseTable(toPaste(paley12()));
  for (const [a,b] of [[1,2], [2,9], [7,11]]) {
    const r = inspect(table, a, b);
    assert.equal(r.regularProduct, null);
    assert.equal(r.matches.length, 0);
    assert.ok(table.rows[0].some((_, i) => {
      const corr = table.rows.reduce((sum, row, j) => sum + row[i] * r.product[j], 0) / table.rows.length;
      return Math.abs(corr) === 1/3;
    }));
  }
});

test('input rejects invalid dimensions, nonlevels, mixed encodings, imbalance and confounded pasted columns', () => {
  const good = toPaste(generate(8).rows);
  assert.throws(() => parseTable(''), /貼り付け/);
  assert.throws(() => parseTable(good.split('\n').slice(1).join('\n')), /4の倍数/);
  assert.throws(() => parseTable(good.replace('1\t1', '1\t3')), /1行目、データ列2/);
  assert.throws(() => parseTable(good.replace('1\t1', '1\t−1')), /混ぜず/);
  assert.throws(() => parseTable(good.replace('1\t1', '1\t')), /データ列2/);
  const lines = good.split('\n');
  lines[1] += '\t1';
  assert.throws(() => parseTable(lines.join('\n')), /列数/);
  assert.throws(() => parseTable(good.replace('1\t1', '1\t2')), /回数が同じでは/);
  const duplicate = generate(8).rows.map((row) => [row[0], row[0]]);
  assert.throws(() => parseTable(toPaste(duplicate)), /組み合わせが同数では/);
  assert.throws(() => parseTable(good, { header: true }), InputError);
  assert.throws(() => inspect(generate(8), 2, 2), /異なる2列/);
  assert.throws(() => inspect(generate(8), 2, 8), /異なる2列/);
});

test('TSV with headings, numeric row IDs and fullwidth codes plus comma/space variants', () => {
  const raw = '\t因子Ａ\t因子Ｄ\t積列\n4\t＋１\t＋１\t＋１\n7\t＋１\t−１\t−１\n8\t−１\t＋１\t−１\n12\t−１\t−１\t＋１';
  const table = parseTable(raw, { header: true, rowIds: true });
  assert.deepEqual(table.headings, ['因子A', '因子D', '積列']);
  assert.equal(inspect(table, 1, 2).matches[0].column, 3);
  for (const separator of [' ', ',']) {
    assert.deepEqual(parseTable(toPaste(table.rows).replaceAll('\t',separator)).rows, table.rows);
  }
});

test('assignment syntax normalizes aliases, rejects duplicate names, invalid columns and repeated factors', () => {
  assert.deepEqual(parseAssignments('Ａ = ３、D=９, D × A = 10', 15), [{ name:'A', column:3 },{ name:'D', column:9 },{ name:'AD', column:10 }]);
  assert.throws(() => parseAssignments('AD=3, DA=10', 15), /重複/);
  assert.throws(() => parseAssignments('D=16', 15), /列1〜15/);
  assert.throws(() => parseAssignments('AA=10', 15), /異なる2因子/);
  assert.throws(() => parseAssignments('A^D=10', 15), /形で入力/);
});
