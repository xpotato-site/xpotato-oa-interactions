import { displayName, generate, InputError, inspect, parseAssignments, parseTable, pasteExample } from './model.mjs';

const $ = (id) => document.getElementById(id);
const sources = document.querySelectorAll('[name=source]');
const gridInput = $('grid-input');
const assigned = $('assigned');
const aSelect = $('factor1');
const bSelect = $('factor2');
let mode = 'generated';
let generatedSize = 16;
let pastedTable = null;
let table;
const saved = { generated: 'A=3, D=9', pasted: '' };
const defaults = (size) => size === 16 ? [3, 9] : [1, 2];

function create(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function issue(input, id, message) {
  const label = $(id);
  label.textContent = message;
  label.hidden = !message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function sign(n) { return n === 1 ? '+1' : '−1'; }
function col(c, long = false) {
  const head = table.headings[c - 1];
  return '列' + c + (long && head ? '（' + head + '）' : '');
}

function renderTable(id, columns, rows, marker = -1) {
  const target = $(id);
  const head = create('thead'), hrow = create('tr'), body = create('tbody');
  const axis = create('th', '行');
  axis.scope = 'col';
  hrow.append(axis);
  for (const [i, caption] of columns.entries()) {
    const cell = create('th', caption);
    cell.scope = 'col';
    if (i === marker) cell.className = 'sign-product';
    hrow.append(cell);
  }
  head.append(hrow);
  for (const [i, values] of rows.entries()) {
    const row = create('tr'), label = create('th', String(i + 1));
    label.scope = 'row';
    row.append(label);
    for (const [j, value] of values.entries()) {
      const cell = create('td', value);
      if (marker === j) cell.className = 'sign-product';
      row.append(cell);
    }
    body.append(row);
  }
  target.replaceChildren(head, body);
}

function install(newTable, first = 1, second = 2) {
  table = newTable;
  $('controls').hidden = !table;
  $('whole').hidden = !table;
  $('whole').open = false;
  $('table-size').hidden = !table;
  if (table) {
    $('table-size').textContent = table.rows.length + '行 / ' + table.headings.length + '列';
    for (const [control, initial] of [[aSelect, first], [bSelect, second]]) {
      control.replaceChildren(...table.headings.map((_, i) => {
        const option = create('option', col(i + 1, true));
        option.value = String(i + 1);
        return option;
      }));
      control.value = String(initial);
    }
    renderTable('whole-table', table.headings.map((_, i) => col(i + 1, true)),
      table.rows.map((row) => row.map((n) => table.encoding === 'levels' ? (n === 1 ? '1' : '2') : sign(n))));
  }
  calculate();
}

function calculate() {
  const outcome = $('outcome');
  $('comparison').hidden = true;
  if (!table) {
    outcome.textContent = '表を読み込んでください。';
    return;
  }

  const a = Number(aSelect.value), b = Number(bSelect.value);
  let assignments = [], badAssignment = false;
  try {
    assignments = parseAssignments(assigned.value, table.headings.length);
    issue(assigned, 'assigned-error', '');
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    issue(assigned, 'assigned-error', error.message);
    badAssignment = true;
  }
  let result;
  try {
    result = inspect(table, a, b, assignments);
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    outcome.textContent = error.message;
    return;
  }
  $('comparison').hidden = false;
  const { matches, regularProduct, product, effect, intended, wrongAssignment } = result;
  const main = matches[0];
  outcome.textContent = main
    ? col(main.column) + (main.relation === 'same' ? 'に一致' : 'と逆符号')
    : '一致する列なし';
  const effectName = effect ? '（' + displayName(effect) + '）' : '';
  $('calculation').textContent = col(a) + ' × ' + col(b) + effectName +
    (regularProduct === null ? '：全 ' + table.rows.length + ' 行で比較' : '：番号の XOR = ' + regularProduct);
  const warning = $('allocation');
  warning.hidden = !wrongAssignment && !badAssignment;
  warning.textContent = badAssignment ? '割付の衝突は未判定です。'
    : wrongAssignment ? displayName(effect) + ' は列' + intended.column + 'に登録されていますが、積と一致しません。' : '';

  $('match-list').replaceChildren(...matches.map((match) => {
    const item = create('li');
    item.append(create('strong', col(match.column, true)));
    const conflict = match.conflicts.length !== 0;
    const state = badAssignment ? '割付未判定' :
      conflict ? '割付が衝突：' + match.conflicts.map(({ name }) => displayName(name)).join('、') :
      match.intendedHere ? displayName(effect) + ' の登録どおり' : '未割付';
    const descr = create('span', ' ／ ' + state);
    if (conflict) descr.className = 'conflict';
    item.append(descr);
    return item;
  }));
  $('compare-hint').textContent = '行ごとの比較（全' + table.rows.length + '行・スクロール）';
  renderTable('compare', [col(a), col(b), '積', ...matches.map((m) => col(m.column))],
    table.rows.map((row, i) => [sign(row[a - 1]), sign(row[b - 1]), sign(product[i]), ...matches.map((m) => sign(row[m.column - 1]))]), 2);
}

function readPaste() {
  try {
    pastedTable = parseTable(gridInput.value, { header: $('has-header').checked, rowIds: $('has-run').checked });
    issue(gridInput, 'grid-error', '');
    install(pastedTable);
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    pastedTable = null;
    issue(gridInput, 'grid-error', error.message);
    install(null);
  }
}

function dirtyPaste() {
  pastedTable = null;
  issue(gridInput, 'grid-error', '');
  install(null);
}

for (const input of sources) {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    saved[mode] = assigned.value;
    mode = input.value;
    assigned.value = saved[mode];
    $('generated').hidden = mode !== 'generated';
    $('pasted').hidden = mode !== 'pasted';
    if (mode === 'generated') install(generate(generatedSize), ...defaults(generatedSize));
    else install(pastedTable);
  });
}
$('size').addEventListener('change', () => {
  const oldPlan = generatedSize === 16 ? 'A=3, D=9' : 'A=1, D=2';
  generatedSize = Number($('size').value);
  if (assigned.value === oldPlan) {
    const [a, b] = defaults(generatedSize);
    assigned.value = 'A=' + a + ', D=' + b;
  }
  install(generate(generatedSize), ...defaults(generatedSize));
});
$('apply').addEventListener('click', readPaste);
$('example').addEventListener('click', () => {
  gridInput.value = pasteExample;
  $('has-header').checked = true;
  $('has-run').checked = false;
  assigned.value = 'A=1, D=2';
  readPaste();
});
for (const input of [aSelect, bSelect]) input.addEventListener('change', calculate);
assigned.addEventListener('input', (event) => { if (!event.isComposing) calculate(); });
assigned.addEventListener('compositionend', calculate);
gridInput.addEventListener('input', dirtyPaste);
for (const id of ['has-header', 'has-run']) $(id).addEventListener('change', dirtyPaste);
assigned.value = saved.generated;
install(generate(generatedSize), ...defaults(generatedSize));
