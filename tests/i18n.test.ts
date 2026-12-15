import assert from 'node:assert/strict';
import test from 'node:test';
import { getElementSearchNames, resolveLanguage, translatePlotUiText, translateUiText, UI_TRANSLATIONS, type Language } from '../src/i18n';
import { SPANISH_ELEMENT_NAMES, SPANISH_TRANSLATIONS } from '../src/i18n-es';
import { JAPANESE_ELEMENT_NAMES, JAPANESE_TRANSLATIONS } from '../src/i18n-ja';
import { GERMAN_ELEMENT_NAMES, GERMAN_TRANSLATIONS } from '../src/i18n-de';
import { FRENCH_ELEMENT_NAMES, FRENCH_TRANSLATIONS } from '../src/i18n-fr';
import { CHEMISTRY_TEMPLATES, PHYSICS_TEMPLATES, UNIT_PRESETS, PERIODIC_ELEMENTS } from '../src/science-data';
import { UNIT_CATEGORIES } from '../src/unit-conversion';
import { createGraph } from '../src/graph-render';
import { DEFAULT_PLOT_SPEC, type PlotSpec } from '../src/plot-engine';

test('the host app language follows Chinese, Spanish, Japanese, German and French locales with an English fallback', () => {
  for (const locale of ['zh', 'zh-CN', 'zh-TW', 'zh-Hans', 'ZH_hant_HK', ' zh ']) assert.equal(resolveLanguage('system', locale), 'zh', locale);
  for (const locale of ['es', 'es-ES', 'es-MX', 'es_MX', 'ES_ar', ' es-419 ']) assert.equal(resolveLanguage('system', locale), 'es', locale);
  for (const locale of ['ja', 'ja-JP', 'ja_JP', 'JA-jp', ' ja ']) assert.equal(resolveLanguage('system', locale), 'ja', locale);
  for (const locale of ['de', 'de-DE', 'de-AT', 'de_CH', ' de ']) assert.equal(resolveLanguage('system', locale), 'de', locale);
  for (const locale of ['fr', 'fr-FR', 'fr-CA', 'fr_BE', ' fr ']) assert.equal(resolveLanguage('system', locale), 'fr', locale);
  for (const locale of ['en-US', 'en-GB', 'pt-BR', 'ko', 'ar', '', 'zhfake', 'esfake', 'jafake', 'defake', 'frfake']) assert.equal(resolveLanguage('system', locale), 'en', locale);
  assert.equal(resolveLanguage('zh', 'en-US'), 'zh');
  assert.equal(resolveLanguage('en', 'zh-CN'), 'en');
  assert.equal(resolveLanguage('es', 'zh-CN'), 'es');
  assert.equal(resolveLanguage('ja', 'en-US'), 'ja');
  assert.equal(resolveLanguage('de', 'en-US'), 'de');
  assert.equal(resolveLanguage('fr', 'en-US'), 'fr');
  assert.equal(resolveLanguage('en', 'es-ES'), 'en');
  assert.equal(resolveLanguage('outdated-preference' as Language, 'zh'), 'en');
});

test('mode names, arbitrary source and numeric content remain unchanged', () => {
  for (const text of ['Visual', 'LaTeX', 'Hybrid', String.raw`\ce{H2O}`, String.raw`\frac{1}{2}`, '273.15 K', 'English', '中文', 'F = ma', 'constructor', 'toString', '__proto__']) {
    assert.equal(translateUiText(text, 'en'), text);
    assert.equal(translateUiText(text, 'zh'), text);
    assert.equal(translateUiText(text, 'es'), text);
  }
});

test('Spanish covers every fixed English UI key, including action and error messages', () => {
  for (const key of Object.keys(UI_TRANSLATIONS)) {
    assert.ok(Object.hasOwn(SPANISH_TRANSLATIONS, key), key);
    const translated = translateUiText(key, 'es');
    assert.ok(translated.length > 0, key);
    assert.notEqual(translated, key, key);
    assert.doesNotMatch(translated, /[\p{Script=Han}]/u, key);
  }
  for (const key of Object.keys(SPANISH_TRANSLATIONS)) {
    assert.doesNotMatch(translateUiText(key, 'es'), /[\p{Script=Han}]/u, key);
    assert.equal(translateUiText(key, 'zh'), key, key);
  }
  assert.equal(translateUiText('保存修改', 'es'), 'Guardar cambios');
  assert.equal(translateUiText('绘制此公式', 'es'), 'Graficar esta ecuación');
});

test('Spanish science presets and conversion choices translate labels without changing symbols', () => {
  for (const item of [...CHEMISTRY_TEMPLATES, ...PHYSICS_TEMPLATES, ...UNIT_PRESETS]) {
    assert.notEqual(translateUiText(item.label, 'es'), item.label, item.label);
    assert.doesNotMatch(translateUiText(item.label, 'es'), /[\p{Script=Han}]/u, item.label);
  }
  for (const category of UNIT_CATEGORIES) {
    assert.doesNotMatch(translateUiText(category.label, 'es'), /[\p{Script=Han}]/u, category.id);
    for (const unit of category.units) {
      const text = translateUiText(`${unit.label} (${unit.symbol})`, 'es');
      assert.doesNotMatch(text, /[\p{Script=Han}]/u, unit.id);
      assert.ok(text.endsWith(`(${unit.symbol})`), unit.id);
    }
  }
  assert.equal(translateUiText('英寸 (in)', 'es'), 'Pulgada (in)');
  assert.equal(translateUiText('盎司（常衡） (oz)', 'es'), 'Onza (avoirdupois) (oz)');
  assert.equal(translateUiText('牛顿第二定律', 'es'), 'Segunda ley de Newton');
});

test('Spanish periodic names cover all elements and preserve identity and accentless search', () => {
  assert.equal(Object.keys(SPANISH_ELEMENT_NAMES).length, 118);
  for (const item of PERIODIC_ELEMENTS) {
    const name = SPANISH_ELEMENT_NAMES[item.name];
    assert.ok(name, item.name);
    assert.equal(translateUiText(item.name, 'es'), name);
    assert.equal(translateUiText(`${item.number} ${item.name} ${item.symbol}`, 'es'), `${item.number} ${name} ${item.symbol}`);
    assert.equal(translateUiText(`${item.number} · ${item.symbol} · ${item.name}`, 'es'), `${item.number} · ${item.symbol} · ${name}`);
    assert.equal(translateUiText(item.name, 'en'), item.name);
    assert.equal(translateUiText(item.name, 'zh'), item.name);
    assert.ok(getElementSearchNames(item.name).includes(item.name));
    assert.ok(getElementSearchNames(item.name).includes(name));
  }
  assert.match(getElementSearchNames('hydrogen'), /hidrógeno hidrogeno/);
  assert.equal(getElementSearchNames('constructor'), 'constructor');
  assert.equal(translateUiText('26 iron Fe', 'es'), '26 hierro Fe');
});

test('Spanish dynamic labels preserve counts, formulas, commands and axis identities', () => {
  for (const [source, expected] of [
    ['118 个元素', '118 elementos'],
    ['1 个元素', '1 elemento'],
    ['3 个匹配元素；点击元素可插入', '3 elementos coincidentes; haz clic en uno para insertarlo'],
    ['1 个匹配元素；点击元素可插入', '1 elemento coincidente; haz clic en uno para insertarlo'],
    ['编辑第 12 个公式', 'Editar ecuación 12'],
    ['第 21 行 · 行内公式', 'Línea 21 · Ecuación en línea'],
    ['插入分数；选中内容后可套用结构', 'Insertar fracción; selecciona contenido para aplicar la estructura'],
    ['插入阿尔法 α', 'Insertar alfa α'],
    ['添加三键', 'Añadir enlace triple'],
    ['左侧 / 右侧：H: 2 / 2 · 电荷: 1 / 0', 'Izquierda / derecha: H: 2 / 2 · carga: 1 / 0'],
    ['视图内 2 / 3 个点。点击保存才写入笔记。', '2 / 3 puntos visibles. Guarda para actualizar la nota.'],
    ['X 最小值', 'X mín.'], ['Im 最大值', 'Im máx.'],
    [String.raw`此输入框暂不支持命令 \custom，请使用常用化学符号或单位。`, String.raw`Esta entrada no admite \custom. Usa notación química o unidades comunes.`],
    ['第 4 行：请输入 3+2i、−i 或 4 这样的数值；暂不支持表达式或名称。', 'Línea 4: introduce un número como 3+2i, −i o 4; aún no se admiten expresiones ni nombres.'],
    ['第 2 行：实部和虚部须为 −1000000 至 1000000 之间的有效数值。', 'Línea 2: las partes real e imaginaria deben ser números válidos entre −1000000 y 1000000.'],
  ]) assert.equal(translateUiText(source, 'es'), expected, source);
  assert.equal(translateUiText('  保存修改\n', 'es'), '  Guardar cambios\n');
  assert.equal(translateUiText('私有笔记中的任意文本', 'es'), '私有笔记中的任意文本');
  assert.match(translateUiText(String.raw`化学键格式无效，请使用单键、双键、三键按钮，或 \bond{1}、\bond{2}、\bond{3}。`, 'es'), /\\bond\{1\}.*\\bond\{2\}.*\\bond\{3\}/);
});

test('generated graph descriptions translate prose while preserving mathematical payloads', () => {
  const expression = 'sqrt(x) + sin(x) / 1.25e-4';
  const aria = `Equation graph: y = ${expression}; horizontal axis X, vertical axis Y`;
  const title = `Equation graph: y = ${expression}`;
  assert.equal(translatePlotUiText(aria, 'es'), `Gráfica de ecuación: y = ${expression}; eje horizontal X, eje vertical Y`);
  assert.equal(translatePlotUiText(title, 'es'), `Gráfica de ecuación: y = ${expression}`);
  assert.equal(translatePlotUiText(aria, 'zh'), `函数图像：y = ${expression}；横轴 X，纵轴 Y`);
  assert.equal(translatePlotUiText(title, 'zh'), `函数图像：y = ${expression}`);
  assert.equal(translatePlotUiText(aria, 'en'), aria);
  const values = 'z1 = 3+2i; z2 = −4.5i';
  const complex = `Horizontal real axis Re; vertical imaginary axis Im. Equal unit lengths on both axes. 1 of 2 points visible. ${values}.`;
  assert.equal(translatePlotUiText(complex, 'es'), `Eje real horizontal Re; eje imaginario vertical Im. Ambos ejes tienen la misma escala. 1 de 2 puntos visibles. ${values}.`);
  assert.equal(translatePlotUiText(complex, 'zh'), `横向实轴 Re；纵向虚轴 Im。两轴每单位长度相同。当前显示 1 / 2 个点。${values}。`);
  assert.equal(translatePlotUiText('1/1 points · equal units', 'es'), '1/1 punto · misma escala');
  assert.equal(translatePlotUiText('Complex plane', 'es'), 'Plano complejo');
  assert.equal(translatePlotUiText('Complex plane', 'zh'), '复平面');
  for (const language of ['en', 'zh', 'es'] as const) {
    for (const payload of ['X', 'Y', 'Re', 'Im', '3.14159', expression, values, 'z1 = 3+2i', 'unrecognized user text']) {
      assert.equal(translatePlotUiText(payload, language), payload);
    }
  }
});

test('graph picker rows translate graph identity while preserving the complete formula suffix', () => {
  for (const suffix of ['y = x^2+1', 'z1 = 3 + 2i; z2 = -4.5i', String.raw`y = \frac{1}{x} · 1.25e-4`, '']) {
    assert.equal(translateUiText(`图像 1 · ${suffix}`, 'es'), `Gráfica 1 · ${suffix}`);
    assert.equal(translateUiText(`复平面 12 · ${suffix}`, 'es'), `Plano complejo 12 · ${suffix}`);
    assert.equal(translateUiText(`图像 1 · ${suffix}`, 'en'), `Graph 1 · ${suffix}`);
    assert.equal(translateUiText(`复平面 12 · ${suffix}`, 'en'), `Complex plane 12 · ${suffix}`);
    assert.equal(translateUiText(`图像 1 · ${suffix}`, 'zh'), `图像 1 · ${suffix}`);
  }
});

test('surface accessibility and new graph identities translate without changing formulas or coordinates', () => {
  const expression = 'sin(sqrt(x^2+y^2)) / 1.25e-4';
  const title = `3D surface: z = ${expression}; X, Y and Z axes`;
  assert.equal(translatePlotUiText(title, 'es'), `Superficie 3D: z = ${expression}; ejes X, Y y Z`);
  assert.equal(translatePlotUiText(title, 'zh'), `三维曲面：z = ${expression}；X、Y 和 Z 轴`);
  assert.equal(translatePlotUiText(title, 'en'), title);
  const description = 'Approximate numerical wireframe of z = f(x,y). Each axis is scaled independently to its displayed range. Trigonometric arguments use radians. Missing real values and unresolved discontinuities are omitted.';
  for (const language of ['es', 'zh'] as const) {
    const translated = translatePlotUiText(description, language);
    assert.notEqual(translated, description);
    assert.ok(translated.includes('z = f(x,y)'));
  }
  for (const [label, en, es] of [
    ['极坐标', 'Polar graph', 'Gráfica polar'],
    ['三维曲面', '3D surface', 'Superficie 3D'],
    ['微积分图像', 'Calculus graph', 'Gráfica de cálculo'],
  ]) {
    assert.equal(translateUiText(`${label} 2 · ${expression}`, 'en'), `${en} 2 · ${expression}`);
    assert.equal(translateUiText(`${label} 2 · ${expression}`, 'es'), `${es} 2 · ${expression}`);
  }
  assert.equal(translateUiText('Z 最小值', 'es'), 'Z mín.');
  assert.equal(translateUiText('θ 最大值', 'es'), 'θ máx.');
  for (const language of ['en', 'zh', 'es'] as const) {
    for (const payload of ['X', 'Y', 'Z', 'θ', expression, '≈ · rad · 45° / 30°']) {
      assert.equal(translatePlotUiText(payload, language), payload);
    }
  }
});

test('polar and calculus plot prose translates while expressions and numerical estimates remain exact', () => {
  const expression = 'sin(theta) / 1.25e-4';
  assert.equal(translatePlotUiText(`Polar graph: r = ${expression}`, 'es'), `Gráfica polar: r = ${expression}`);
  assert.equal(translatePlotUiText(`Polar graph: r = ${expression}`, 'zh'), `极坐标图：r = ${expression}`);
  for (const [prefix, zh, es] of [
    ['Derivative', '导数', 'Derivada'], ['Second derivative', '二阶导数', 'Segunda derivada'], ['Definite integral', '定积分', 'Integral definida'],
  ]) {
    const source = `${prefix}: sin(x) / 1.25e-4`;
    assert.equal(translatePlotUiText(source, 'es'), `${es}: sin(x) / 1.25e-4`);
    assert.equal(translatePlotUiText(source, 'zh'), `${zh}：sin(x) / 1.25e-4`);
    assert.equal(translatePlotUiText(`${source}; horizontal axis X, vertical axis Y`, 'es'), `${es}: sin(x) / 1.25e-4; eje horizontal X, eje vertical Y`);
    assert.equal(translatePlotUiText(`${source}; horizontal axis X, vertical axis Y`, 'zh'), `${zh}：sin(x) / 1.25e-4；横轴 X，纵轴 Y`);
  }
  assert.equal(translatePlotUiText('≈ · θ -1.25e-4 to 6.28319 rad · equal scale', 'es'), '≈ · θ -1.25e-4 a 6.28319 rad · misma escala');
  assert.equal(translatePlotUiText('≈ · θ -1.25e-4 to 6.28319 rad · equal scale', 'zh'), '≈ · θ -1.25e-4 至 6.28319 rad · 等比例坐标');
  assert.equal(translatePlotUiText('∫ [-1.25e-4, 2] ≈ -3.00000001e-7 · numerical estimate · rad', 'es'), '∫ [-1.25e-4, 2] ≈ -3.00000001e-7 · estimación numérica · rad');
  assert.equal(translatePlotUiText('∫ [-1.25e-4, 2] ≈ -3.00000001e-7 · numerical estimate · rad', 'zh'), '∫ [-1.25e-4, 2] ≈ -3.00000001e-7 · 数值估计 · rad');
  assert.equal(translatePlotUiText('≈ · finite differences · rad', 'es'), '≈ · diferencias finitas · rad');
  for (const payload of ['sin(theta)', 'sin(x)', '∫ [a, b] ≈ user text', 'Derivative of arbitrary user text', 'Polar graph source in a note']) {
    for (const language of ['en', 'es', 'zh'] as const) assert.equal(translatePlotUiText(payload, language), payload);
  }
});

test('all supported renderer accessibility descriptions have Chinese and Spanish translations', () => {
  const specs: PlotSpec[] = [
    { ...DEFAULT_PLOT_SPEC },
    { ...DEFAULT_PLOT_SPEC, mode: 'complex', expression: '3+2i' },
    { ...DEFAULT_PLOT_SPEC, mode: 'polar', expression: '2*sin(3*theta)', thetaMin: 0, thetaMax: 2 * Math.PI },
    { ...DEFAULT_PLOT_SPEC, mode: 'surface', expression: '(x^2+y^2)/10', zMin: -2, zMax: 2, azimuth: 45, elevation: 30 },
    { ...DEFAULT_PLOT_SPEC, expression: 'x^2', calculus: 'derivative' },
    { ...DEFAULT_PLOT_SPEC, expression: 'x^2', calculus: 'second-derivative' },
    { ...DEFAULT_PLOT_SPEC, expression: 'x', calculus: 'integral', integralMin: 0, integralMax: 1 },
  ];
  for (const spec of specs) {
    const result = createGraph(spec);
    assert.ok(result.ok, result.ok ? '' : result.error);
    const metadata = /^<svg\b[^>]*><title>([^<]*)<\/title><desc>([^<]*)<\/desc>/.exec(result.svg);
    assert.ok(metadata);
    const descriptions = [metadata[1], metadata[2]];
    const aria = /aria-label="([^"]*)"/.exec(result.svg)?.[1];
    assert.ok(aria);
    descriptions.push(aria);
    for (const description of descriptions) {
      for (const language of ['es', 'zh'] as const) assert.notEqual(translatePlotUiText(description, language), description, `${spec.mode ?? spec.calculus ?? 'function'} ${language}: ${description}`);
    }
  }
});

test('common labels and science presets have complete English translations', () => {
  assert.equal(translateUiText('保存修改', 'en'), 'Save changes');
  assert.equal(translateUiText('单位', 'en'), 'Units');
  assert.equal(translateUiText('撤销', 'en'), 'Undo');
  assert.equal(translateUiText('保存修改', 'zh'), '保存修改');
  for (const item of [...CHEMISTRY_TEMPLATES, ...PHYSICS_TEMPLATES, ...UNIT_PRESETS]) {
    const translated = translateUiText(item.label, 'en');
    assert.notEqual(translated, item.label, item.label);
    assert.doesNotMatch(translated, /[\p{Script=Han}]/u, item.label);
  }
});

test('dynamic labels translate counts and preserve command spellings', () => {
  assert.equal(translateUiText('118 个元素', 'en'), '118 elements');
  assert.equal(translateUiText('3 个匹配元素；点击元素可插入', 'en'), '3 matching elements; click an element to insert');
  assert.equal(translateUiText('编辑第 12 个公式', 'en'), 'Edit equation 12');
  assert.equal(translateUiText('第 21 行 · 行内公式', 'en'), 'Line 21 · Inline equation');
  assert.equal(translateUiText('插入分数；选中内容后可套用结构', 'en'), 'Insert fraction; select content to wrap it');
  assert.equal(translateUiText('插入阿尔法 α', 'en'), 'Insert alpha α');
  assert.equal(translateUiText('添加三键', 'en'), 'Add triple bond');
  assert.equal(translateUiText(String.raw`此输入框暂不支持命令 \custom，请使用常用化学符号或单位。`, 'en'), String.raw`This input does not support \custom. Use common chemical notation or units.`);
});

test('errors and converter instructions translate without corrupting formulas or whitespace', () => {
  assert.equal(translateUiText('花括号尚未配对，请补全后保存。', 'en'), 'Complete the unmatched braces before saving.');
  assert.equal(translateUiText('请选择相同类别的单位。', 'en'), 'Choose units from the same category.');
  assert.equal(translateUiText('上下标尚未填写完整，请补全后再插入。', 'en'), 'Complete the superscript or subscript before inserting.');
  assert.equal(translateUiText('  保存修改\n', 'en'), '  Save changes\n');
  assert.equal(translateUiText('私有笔记中的任意文本', 'en'), '私有笔记中的任意文本');
  const bond = translateUiText(String.raw`化学键格式无效，请使用单键、双键、三键按钮，或 \bond{1}、\bond{2}、\bond{3}。`, 'en');
  assert.match(bond, /\\bond\{1\}.*\\bond\{2\}.*\\bond\{3\}/);
});

test('graph controls, summaries and host language labels have English fallbacks', () => {
  for (const [zh, en] of [
    ['图像', 'Graph'], ['复平面', 'Complex plane'], ['函数图像', 'Function graph'],
    ['保存视图', 'Save view'], ['编辑图像', 'Edit graph'], ['重置视图', 'Reset view'],
    ['插入图像', 'Insert graph'], ['预览图像', 'Preview graph'], ['适应所有点', 'Fit all points'],
    ['界面语言', 'Interface language'], ['界面语言 / Interface language', 'Interface language'],
    ['示例：x^2, sin(x), 1/x', 'Examples: x^2, sin(x), 1/x'],
    ['跟随 Obsidian', 'Follow Obsidian'],
    ['跟随 Obsidian / Follow Obsidian', 'Follow Obsidian'],
    ['无法保存语言偏好 / Unable to save language preference', 'Unable to save language preference'],
  ]) {
    assert.equal(translateUiText(zh, 'en'), en);
    assert.equal(translateUiText(zh, 'zh'), zh);
  }
});

test('insertion failures give actionable English messages instead of untranslated notices', () => {
  for (const zh of [
    '公式位置无效，请重新打开编辑器。',
    '此位置位于表格、列表或引用块。第一版请使用行内公式，或到普通空白段落插入独立公式。',
    '表格内暂不支持含竖线的复杂环境，请在表格外编辑这个公式。',
    '插入图像时，也会保存当前已完成的公式草稿。',
    '请先完成或清空当前公式，再插入图像。绘图输入和预览仍保留。',
    '未能插入图像，输入和预览仍保留，请重试。',
  ]) {
    const translated = translateUiText(zh, 'en');
    assert.notEqual(translated, zh, zh);
    assert.doesNotMatch(translated, /[\p{Script=Han}]/u, zh);
  }
  for (const zh of [
    '点击插入结构并填方框（仅排版，不计算或求解）。',
    '点击插入结构并填写方框。',
    '公式超过 4096 字符，已切换为源码编辑（缩短后恢复可视化）。',
    '点击插入集合或数列记号，填完方框后保存。',
    '点击插入符号或函数；选中内容后点击可自动包裹。',
    '选择行列数并填写每一格。',
    '预览已就绪，可直接插入。',
    '预览已就绪，可直接应用。',
    '矩阵',
    '方程组',
    '逐行填写方程或不等式，自动加左大括号。',
    '粘贴带 $、$$ 或环境的公式，确认后替换当前公式。',
    '导入公式',
    '扩展数学工具',
    '↵ 换行',
    '换行',
    '换行继续输入',
    '换行继续输入（Shift+Enter）',
    '编辑模式显示',
    '控制公式编辑器顶部显示的模式切换范围。',
    '显示全部模式（记住上次选择）',
    '只显示 Visual（纯可视化）',
    '只显示 Hybrid（源码 + 可视化同步）',
    '只显示 LaTeX（纯源码）',
    '全部模式',
    '只显示 Visual',
    '只显示 Hybrid',
    '只显示 LaTeX',
    '默认编辑模式',
    '显示全部模式时，新打开公式编辑器默认进入的模式；在编辑器内切换模式也会自动更新此项。',
    '设置插件界面、提示与菜单的显示语言。',
    '临时用源码模式查看',
    '仅在本次编辑中打开源码模式，不更改“只显示 Visual”设置',
    '公式源码尚未完整，可临时用源码模式查看并修复。',
    '公式超过 4096 字符，可视化预览已暂停，可临时用源码模式查看。',
    '当前可视化暂不支持此公式，源码完整保留，可临时用源码模式查看。',
    '点击“临时用源码模式查看”可编辑或按源码保存。',
    '公式超过 4096 字符；点击“临时用源码模式查看”可编辑或保存源码。',
    '无法保存编辑器设置',
  ]) {
    for (const lang of ['en', 'es'] as const) {
      const translated = translateUiText(zh, lang);
      assert.notEqual(translated, zh, `${lang}: ${zh}`);
      assert.doesNotMatch(translated, /[\p{Script=Han}]/u, `${lang}: ${zh}`);
    }
  }
  assert.equal(translateUiText('↵ 换行', 'en'), '↵ New line');
  assert.equal(translateUiText('↵ 换行', 'es'), '↵ Nueva línea');
  assert.equal(translateUiText('换行继续输入（Shift+Enter）', 'en'), 'New line (Shift+Enter)');
  assert.equal(translateUiText('换行继续输入（Shift+Enter）', 'es'), 'Nueva línea (Shift+Enter)');
  assert.equal(translateUiText('临时用源码模式查看', 'en'), 'View in LaTeX source');
  assert.equal(translateUiText('临时用源码模式查看', 'es'), 'Ver en código LaTeX');
  assert.equal(translateUiText('编辑模式显示', 'en'), 'Editor mode display');
  assert.equal(translateUiText('编辑模式显示', 'es'), 'Visualización de modos del editor');
});

test('Japanese, German and French cover every fixed UI key, 118 elements, dynamic labels and plot accessibility', () => {
  const packs = [
    ['ja', JAPANESE_TRANSLATIONS, JAPANESE_ELEMENT_NAMES],
    ['de', GERMAN_TRANSLATIONS, GERMAN_ELEMENT_NAMES],
    ['fr', FRENCH_TRANSLATIONS, FRENCH_ELEMENT_NAMES],
  ] as const;

  for (const [lang, dict, elements] of packs) {
    for (const key of Object.keys(UI_TRANSLATIONS)) {
      assert.ok(Object.hasOwn(dict, key), `${lang} missing key: ${key}`);
      const translated = translateUiText(key, lang);
      assert.ok(translated.length > 0, `${lang} empty translation: ${key}`);
      if (lang !== 'ja') {
        assert.doesNotMatch(translated, /[\p{Script=Han}]/u, `${lang} contains Han: ${key} -> ${translated}`);
      }
    }
    assert.equal(Object.keys(elements).length, 118, `${lang} element count`);
    for (const item of PERIODIC_ELEMENTS) {
      const name = elements[item.name];
      assert.ok(name, `${lang} element ${item.name}`);
      assert.equal(translateUiText(item.name, lang), name);
      assert.equal(translateUiText(`${item.number} · ${item.symbol} · ${item.name}`, lang), `${item.number} · ${item.symbol} · ${name}`);
      assert.ok(getElementSearchNames(item.name).includes(name.toLowerCase()));
    }
  }

  assert.equal(translateUiText('保存修改', 'ja'), '変更を保存');
  assert.equal(translateUiText('保存修改', 'de'), 'Speichern');
  assert.equal(translateUiText('保存修改', 'fr'), 'Enregistrer');
  assert.equal(translateUiText('绘制此公式', 'ja'), 'この数式をグラフ化');
  assert.equal(translateUiText('绘制此公式', 'de'), 'Diese Formel zeichnen');
  assert.equal(translateUiText('绘制此公式', 'fr'), 'Tracer cette formule');

  // Dynamic patterns in ja, de, fr
  assert.equal(translateUiText('118 个元素', 'ja'), '118 元素');
  assert.equal(translateUiText('118 个元素', 'de'), '118 Elemente');
  assert.equal(translateUiText('118 个元素', 'fr'), '118 éléments');
  assert.equal(translateUiText('第 21 行 · 行内公式', 'ja'), '21 行目 · インライン数式');
  assert.equal(translateUiText('第 21 行 · 行内公式', 'de'), 'Zeile 21 · Inline-Formel');
  assert.equal(translateUiText('第 21 行 · 行内公式', 'fr'), 'Ligne 21 · En ligne');
  assert.equal(translateUiText('插入矩阵；选中内容后可套用结构', 'ja'), '行列を挿入（選択範囲がある場合は囲みます）');
  assert.equal(translateUiText('插入矩阵；选中内容后可套用结构', 'de'), 'Matrix einfügen; Auswahl wird umschlossen');
  assert.equal(translateUiText('插入矩阵；选中内容后可套用结构', 'fr'), 'Insérer Matrice ; entoure la sélection');

  // Plot accessibility descriptions in ja, de, fr
  const aria = 'Equation graph: y = sin(x); horizontal axis X, vertical axis Y';
  for (const lang of ['ja', 'de', 'fr'] as const) {
    const out = translatePlotUiText(aria, lang);
    assert.notEqual(out, aria, lang);
    assert.ok(out.includes('y = sin(x)'), lang);
  }

  // 3D Geometry picker rows, composite part labels, and SVG captions in all 6 languages
  for (const lang of ['en', 'es', 'ja', 'de', 'fr'] as const) {
    for (const sample of [
      '部件 1',
      '组合几何体（3 个部件）',
      '几何模型 1 · 球体',
      '几何模型 2 · 半球体',
      '几何模型 3 · 圆台 / 正棱台',
      '几何模型 4 · 组合几何体（2 个部件）',
    ]) {
      const out = translateUiText(sample, lang);
      assert.notEqual(out, sample, `${lang}: ${sample}`);
      if (lang !== 'ja') {
        assert.doesNotMatch(out, /[\p{Script=Han}]/u, `${lang} contains Han in ${sample} -> ${out}`);
      }
    }
    for (const plotText of [
      'Geometry: Hemisphere',
      'Geometry: Frustum',
      'Bottom radius = 1.4 · Top radius = 0.8 · Height = 2',
      'Geometry: Composite solid (2 parts)',
      'Cylinder + Cone',
    ]) {
      const out = translatePlotUiText(plotText, lang);
      if (lang !== 'en') assert.notEqual(out, plotText, `${lang}: ${plotText}`);
      if (lang !== 'ja') {
        assert.doesNotMatch(out, /[\p{Script=Han}]/u, `${lang} contains Han in ${plotText} -> ${out}`);
      }
    }
  }
  assert.equal(translateUiText('几何模型 1 · 球体', 'zh'), '几何模型 1 · 球体');
  assert.equal(translateUiText('几何模型 1 · 球体', 'en'), 'Geometry 1 · Sphere');
  assert.equal(translateUiText('几何模型 2 · 组合几何体（3 个部件）', 'en'), 'Geometry 2 · Composite solid (3 parts)');
  assert.equal(translatePlotUiText('Geometry: Composite solid (2 parts)', 'zh'), '几何模型：组合几何体（2 个部件）');
  assert.equal(translatePlotUiText('Cylinder + Cone', 'zh'), '圆柱体 + 圆锥体');

  // Expanded Greek symbol tooltips & eV / keV / MeV units across all 5 translated locales
  for (const lang of ['en', 'es', 'ja', 'de', 'fr'] as const) {
    for (const greekAndEv of [
      '插入伽马 γ',
      '插入拉姆达 λ',
      '插入缪 μ',
      '插入柔 ρ',
      '插入西格玛 σ',
      '插入斐 φ',
      '插入艾普西隆 ε',
      '插入欧米伽 ω',
      '提示：空格或运算符后输入 rho、lambda、omega 等英文名可直接变希腊字母',
      '电子伏特 (eV)',
      '千电子伏特 (keV)',
      '兆电子伏特 (MeV)',
      '电子伏特 eV',
      'αβ 希腊字母',
      '点击插入希腊字母；空格或运算符后输入英文名也可直接转换。',
      '小写字母（α–ω）',
      '常用变体',
      '大写字母',
      '插入德尔塔（小写） δ',
      '插入变体艾普西隆 ε',
      '插入词尾西格玛 ς',
      '插入大写欧米伽 Ω',
      '化学方程式符号',
      'Δ 加热',
      '下标 ₂',
      '电荷 ⁺',
      '电荷 ⁻',
      '价态 n±',
      '插入反应加号',
      '插入可逆反应箭头',
      '插入化学计量下标',
      '插入固态标记',
      '插入水溶液标记',
      '交互式图像视图',
      '重置视图（双击图像或按 0 / R）',
    ]) {
      const out = translateUiText(greekAndEv, lang);
      assert.notEqual(out, greekAndEv, `${lang}: ${greekAndEv}`);
      if (lang !== 'ja') {
        assert.doesNotMatch(out, /[\p{Script=Han}]/u, `${lang} contains Han in ${greekAndEv} -> ${out}`);
      }
    }
  }
});
