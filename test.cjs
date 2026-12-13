// Run with node test.cjs. Use the site's inline script and a minimal DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync(__dirname + '/index.html', 'utf8').split('<script>')[1].split('</script>')[0];
const fields = {};
const document = {
  getElementById(id) {
    return fields[id] ??= {value: '', setAttribute() {}, addEventListener() {}, classList: {toggle() {}}};
  }
};
const { cocktails, materials, render, setMode, toggleIngredient, setUnit, recipeParts, baseSpirits } =
  vm.runInNewContext(script + '\n({ cocktails, materials, render, setMode, toggleIngredient, setUnit, recipeParts, baseSpirits })', {document});
const rows = Array.from(cocktails);
assert.equal(rows.length, 116);
for (const key of ['name', 'jp']) assert.equal(new Set(rows.map(c => c[key])).size, rows.length);
function results(field, text) {
  fields[field].value = text;
  render();
  const names = Array.from(fields.results.innerHTML.matchAll(/<h2>(.*?)<\/h2>/g), m => m[1]);
  assert.equal(fields.count.textContent, names.length + ' COCKTAILS');
  return names;
}
const hira = s => s.replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96));
for (const c of rows) {
  assert(c.method && c.garnish && c.glass && c.recipe.length >= 2);
  for (const [key, amount] of c.recipe) assert(materials[key] && amount, c.name);
  const parts = recipeParts(c.recipe);
  const amounts = c.recipe.map(([,v]) => v.endsWith(' ml') ? parseFloat(v) : 0);
  if (amounts.filter(Boolean).length >= 2) {
    const i = amounts.findIndex(Boolean);
    assert.equal(parts.length, amounts.length);
    assert(parts[i] > 0);
    parts.forEach((n,j) => {
      assert(Number.isInteger(n));
      assert.equal(n * amounts[i], amounts[j] * parts[i], c.name);
    });
  } else assert.equal(parts.length, 0);
  for (const q of [c.name, c.jp, hira(c.jp)]) assert(results('search', q).includes(c.name), q);
}
for (const q of ['Singapore Sling', 'シンガポールスリング', 'しんがぽーるすりんぐ']) {
  assert.deepEqual(results('search', q), ['Singapore Sling', 'Singapore Sling (Lemon & Soda)']);
}
assert.deepEqual(results("search", "ぶるどっぐ"), ["Bulldog"]);
assert.deepEqual(results("search", "きーる"), ["Kir", "Kir Royal"]);
assert.deepEqual(results("search", "れげえぱんち"), ["Peach Oolong"]);
results('search', 'White Lady');
const original = fields.results.innerHTML;
assert.match(original, /40 ml[\s\S]*30 ml[\s\S]*20 ml/);
setUnit('ratio');
assert.match(fields.results.innerHTML, /4 : 3 : 2/);
for (const part of [4, 3, 2]) assert(fields.results.innerHTML.includes(`<span>${part}</span>`));
results('search', 'Vesper');
assert.match(fields.results.innerHTML, /6 : 2 : 1/);
results('search', 'Porn Star Martini');
assert.match(fields.results.innerHTML, /5 : 2 : 5[\s\S]*50 ml（別添え）/);
results('search', 'Martinez');
assert.match(fields.results.innerHTML, /1 : 1[\s\S]*1 バースプーン[\s\S]*2 dash/);
results('search', 'White Lady');
setUnit('ml');
assert.equal(fields.results.innerHTML, original);
setMode('ingredient');
assert.equal(fields.ingredients.innerHTML.match(/<button/g).length, 6);
for (const term of ['スイート', 'スウィート', 'すうぃーと']) {
  assert.deepEqual(results('ingredientSearch', 'ジン' + term + 'ベルモットオレンジビターズマラスキーノ'), ['Martinez'], term);
}
for (const [key, names] of Object.entries(materials)) {
  const expected = rows.filter(c => c.recipe.some(([k]) => k === key));
  assert(expected.length, key);
  for (const q of [...names, hira(names[1])]) {
    const actual = results('ingredientSearch', q);
    for (const c of expected) assert(actual.includes(c.name), q + ' ' + c.name);
  }
}
for (const [q, keys] of [
  ['じんちぇりーれもんそーだ', ['gin', 'cherryBrandy', 'lemon', 'soda']],
  ['ジンチェリーパイナップル', ['gin', 'cherry', 'pineapple']],
  ['しろわいんじんじゃーえーる', ['white','ale']],
  ['かしすうーろんちゃ', ['cassis','oolong']],
  ['カルーア牛乳', ['coffee','milk']],
  ['ウォッカグレフル', ['vodka','grape']],
  ['じんれもんしろっぷ', ['gin','lemon','sugar']],
  ['じん カンパリ', ['gin','campari']],
  ['Vodkaピーチ', ['vodka','peach']],
  ['テキーラおれんじぐれなでん', ['tequila','orange','grenadine']],
  ['じんうぉっか', ['gin','vodka']],
  ['該当なし', ['unknown']]
]) {
  const expected = rows.filter(c => keys.every(key => c.recipe.some(([k]) => k === key)));
  assert.deepEqual(results('ingredientSearch', q), expected.map(c => c.name), q);
}
results('ingredientSearch', '');
for (const [id, {keys}] of Object.entries(baseSpirits)) {
  toggleIngredient(id);
  const expected = rows.filter(c => c.recipe.some(([k]) => keys.includes(k)));
  assert.deepEqual(results('ingredientSearch', '').sort(), expected.map(c => c.name).sort());
  toggleIngredient(id);
}
console.log(rows.length, 'cocktails,', Object.keys(materials).length, 'ingredients passed');

for (const [keys, terms, buttons] of [
  [['brandy','cognac','calvados','pisco'], ['ブランデー','コニャック','こにゃっく','Brandy','Cognac'], ['brandy','cognac','brandyBase']],
  [['cointreau','triple'], ['コアントロー','トリプルセック','とりぷるせっく','Cointreau','Triple Sec'], ['triple','cointreau']]
]) {
  const expected = rows.filter(c => c.recipe.some(([key]) => keys.includes(key))).map(c => c.name);
  for (const q of terms) assert.deepEqual(results('ingredientSearch', q), expected, q);
  for (const key of buttons) {
    toggleIngredient(key);
    assert.deepEqual(results('ingredientSearch', '').sort(), [...expected].sort());
    toggleIngredient(key);
  }
  console.log(terms[0], expected.length);
}
for (const q of ['コニャックコアントローレモン', 'ぶらんでーとりぷるせっくれもん', 'Cognac Triple Sec Lemon']) {
  assert.deepEqual(results('ingredientSearch', q), ['Sidecar', 'Between the Sheets']);
}
