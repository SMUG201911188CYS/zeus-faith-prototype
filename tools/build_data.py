"""Validate data/tables/**/*.json and write data/runtime/tables.js. Run after editing a table."""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
catalog = json.loads((ROOT / 'data/catalog.json').read_text(encoding='utf-8'))
T, errors = {}, []
for t in catalog['tables']:
    T[t['name']] = json.loads((ROOT / 'data/tables' / t['group'] / (t['name'] + '.json')).read_text(encoding='utf-8'))
    if t['key']:
        keys = [tuple(r[k] for k in t['key']) for r in T[t['name']]]
        if len(keys) != len(set(keys)): errors.append(f"{t['name']}: 키 {t['key']} 중복")

def need(table, col, values, target):
    for r in T[table]:
        if r[col] is not None and r[col] not in values: errors.append(f'{table}.{col}={r[col]!r}: {target}에 없음')

enum = lambda name: {r['Value'] for r in T['EnumTable'] if r['Enum'] == name}
strings = {r['ID'] for r in T['StringTable']} | {r['ID'] for r in T['MockStringTable']}
resources = {r['ResourceID'] for r in T['ResourceTable']}
cfg = T['FaithConfigTable']
if len(cfg) != 1: errors.append('FaithConfigTable: 행은 하나')
need('FaithTable', 'FaithStatGroupID', {r['FaithStatGroupID'] for r in T['FaithStatGroupTable']}, 'FaithStatGroupTable')
need('FaithTable', 'FaithSanctuaryGroupID', {r['FaithSanctuaryGroupID'] for r in T['FaithSanctuaryTable']}, 'FaithSanctuaryTable')
need('FaithTable', 'NameStringID', strings, 'StringTable')
need('FaithTable', 'CardImageResource', resources, 'ResourceTable')
need('FaithTable', 'BoardImageResource', resources, 'ResourceTable')
need('FaithStatGroupTable', 'FaithType', enum('FaithType'), 'FaithType Enum')
need('FaithStatGroupTable', 'StatType', enum('StatType'), 'StatType Enum')
need('FaithGradeTable', 'Grade', enum('Rarity'), 'Rarity Enum')
need('FaithProbabilityTable', 'GodType', enum('GodType'), 'GodType Enum')
need('FaithProbabilityTable', 'Grade', {r['Grade'] for r in T['FaithGradeTable']}, 'FaithGradeTable')
need('BoardSeedTable', 'GodType', enum('GodType'), 'GodType Enum')
need('BoardSeedTable', 'Grade', {r['Grade'] for r in T['FaithGradeTable']}, 'FaithGradeTable')
need('BoardSeedTable', 'FaithID', {r['FaithID'] for r in T['FaithTable']}, 'FaithTable')
need('WalletSeedTable', 'CurrencyID', {r['CurrencyID'] for r in T['CurrencyTable']}, 'CurrencyTable')
need('CurrencyTable', 'NameStringID', strings, 'StringTable')
need('EnumTable', 'NameStringID', strings, 'StringTable')
if cfg and cfg[0]['UseCurrencyID'] not in {r['CurrencyID'] for r in T['CurrencyTable']}: errors.append('FaithConfigTable.UseCurrencyID: CurrencyTable에 없음')
total = sum(r['Probability'] for r in T['FaithProbabilityTable'])
if total != 1_000_000: errors.append(f'FaithProbabilityTable: Probability 합 {total:,} (1,000,000이어야 함)')
for g in {r['FaithSanctuaryGroupID'] for r in T['FaithSanctuaryTable']}:
    cells = [r['FaithSanctuaryCellIndex'] for r in T['FaithSanctuaryTable'] if r['FaithSanctuaryGroupID'] == g]
    if len(cells) != len(set(cells)) or not all(1 <= c <= 36 for c in cells): errors.append(f'FaithSanctuaryTable 그룹 {g}: 칸 번호는 1 ~ 36, 겹치지 않게')
for f in {r['FaithID'] for r in T['FaithTable']}:
    cells = sorted(r['FaithCellIndex'] for r in T['BoardSeedTable'] if r['FaithID'] == f)
    if cells != list(range(1, 37)): errors.append(f'BoardSeedTable FaithID {f}: 칸 1 ~ 36이 한 번씩 있어야 함')
steps = {}
for r in T['FaithStatGroupTable']: steps.setdefault((r['FaithStatGroupID'], r['FaithType']), []).append(r)
for (g, ft), rows in steps.items():
    rows.sort(key=lambda r: r['StepLevel'])
    if [r['StepLevel'] for r in rows] != list(range(1, len(rows) + 1)): errors.append(f'FaithStatGroupTable {g}/{ft}: StepLevel은 1부터 차례로')
    if any(a['StepValue'] >= b['StepValue'] for a, b in zip(rows, rows[1:])): errors.append(f'FaithStatGroupTable {g}/{ft}: StepValue는 단계마다 커져야 함')
if errors:
    print('\n'.join(errors)); sys.exit(1)
out = ROOT / 'data/runtime/tables.js'
out.write_text('// tools/build_data.py가 만든 파일. 직접 고치지 말고 data/tables의 JSON을 고친 뒤 다시 실행하세요.\n'
               'globalThis.FAITH_TABLES = ' + json.dumps(T, ensure_ascii=False) + ';\n'
               'globalThis.FAITH_CATALOG = ' + json.dumps(catalog, ensure_ascii=False) + ';\n', encoding='utf-8')
print(f'ok: 테이블 {len(T)}개, {sum(map(len, T.values()))}행 → {out.relative_to(ROOT)}')
