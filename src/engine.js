// Rules that read only data/runtime/tables.js. Screen scripts call these; nothing here touches the DOM.
const DB = globalThis.FAITH_TABLES;
const config = DB.FaithConfigTable[0];
const KOR = Object.fromEntries([...DB.StringTable, ...DB.MockStringTable].map(r => [r.ID, r.KOR]));
const enumValues = name => DB.EnumTable.filter(r => r.Enum === name).sort((a, b) => a.Order - b.Order).map(r => r.Value);
const enumName = (name, value) => KOR[DB.EnumTable.find(r => r.Enum === name && r.Value === value).NameStringID];
const godTypes = enumValues('GodType');
const gradeTypes = enumValues('Rarity').filter(g => DB.FaithGradeTable.some(r => r.Grade === g));
const gradeRows = gradeTypes.map(g => DB.FaithGradeTable.find(r => r.Grade === g));
const resource = id => DB.ResourceTable.find(r => r.ResourceID === id).Path;
const faithRow = id => DB.FaithTable.find(r => r.FaithID === id);
const currencyOf = kind => DB.CurrencyTable.find(r => r.Kind === kind).CurrencyID;
const seedCurrency = config.UseCurrencyID, gemCurrency = currencyOf('Diamond'), goldCurrency = currencyOf('Gold');

// Cell numbers follow the deck: inner ring first, each ring from the cell up-left of the centre, clockwise.
const cellOrder = [];
for (let k = 1; k <= 3; k++) {
  let q = 0, r = -k;
  for (const [dq, dr] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]])
    for (let i = 0; i < k; i++) { cellOrder.push(q + ',' + r); q += dq; r += dr; }
}
const cellId = index => cellOrder[index - 1];

function sanctuaryOf(faithId) {
  const group = faithRow(faithId).FaithSanctuaryGroupID;
  return new Set(DB.FaithSanctuaryTable.filter(r => r.FaithSanctuaryGroupID === group)
    .map(r => cellId(r.FaithSanctuaryCellIndex)));
}
function stepsOf(faithId, faithType) {
  const group = faithRow(faithId).FaithStatGroupID;
  return DB.FaithStatGroupTable.filter(r => r.FaithStatGroupID === group && r.FaithType === faithType)
    .sort((a, b) => a.StepLevel - b.StepLevel);
}

// Board state per map: id -> [god index, grade index]. Starts from BoardSeedTable.
const boardState = new Map();
function resetLands(faithId) {
  const lands = {};
  for (const r of DB.BoardSeedTable.filter(r => r.FaithID === faithId))
    lands[cellId(r.FaithCellIndex)] = [godTypes.indexOf(r.GodType), gradeTypes.indexOf(r.Grade)];
  boardState.set(faithId, lands);
  return lands;
}
const landsOf = faithId => boardState.get(faithId) || resetLands(faithId);

// One weighted draw over every GodType × Grade row (parts per million).
const drawRows = DB.FaithProbabilityTable.map(r =>
  ({god: godTypes.indexOf(r.GodType), grade: gradeTypes.indexOf(r.Grade), weight: r.Probability}));
function drawLand(random = Math.random) {
  let n = Math.floor(random() * 1e6);
  for (const row of drawRows) if ((n -= row.weight) < 0) return row;
  return drawRows.at(-1);
}

// The n-th fixed cell costs FixCost × n, so k fixed cells cost FixCost × (1 + … + k).
function spreadQuote(area, fixedCount) {
  return {seed: area ? config.BundleSpinCost : config.AllSpinCost,
    gem: area ? config.FixCost * fixedCount * (fixedCount + 1) / 2 : 0};
}

const wallet = new Map();
function loadWallet(set = 'Default') {
  for (const r of DB.WalletSeedTable.filter(r => r.WalletSet === set)) wallet.set(r.CurrencyID, r.Amount);
}
const short = quote => ({seed: wallet.get(seedCurrency) < quote.seed, gem: wallet.get(gemCurrency) < quote.gem});
function pay(quote) {
  const lack = short(quote);
  if (lack.seed || lack.gem) return false;
  wallet.set(seedCurrency, wallet.get(seedCurrency) - quote.seed);
  wallet.set(gemCurrency, wallet.get(gemCurrency) - quote.gem);
  return true;
}
loadWallet();
