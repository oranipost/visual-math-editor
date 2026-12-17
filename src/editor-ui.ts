import { convertLatexToMarkup, validateLatex, type MathfieldElement } from 'mathlive';
import { analyzeFormulaImport, formulaVisualBudgetIssue } from './formula-import';
import { mountFormulaImport } from './formula-import-ui';
import { hasIncompleteSlots } from './validation';
import { validateLatexSource } from './source-validation';
import { mountScienceTools, type ScienceDraft, type Subject } from './science-ui';
import { localizeEditor, type Language } from './i18n';
import { mountPlotTools, type PlotDraft } from './plot-ui';
import { graphFromLatex } from './plot-latex';
import type { PlotSpec } from './plot-engine';
import { createHtml, createSvgElement } from './dom';
import { configureMathField } from './math-runtime';
import { computeSourceDelimiterEdit } from './source-editing';
import { mountMatrixTools, type MatrixDraft } from './matrix-ui';
import { mountAdvancedMathTools } from './advanced-math-ui';
import { EDITOR_INLINE_SHORTCUTS, mountGreekTools } from './greek-tools';
import { mountMathSymbolTools } from './math-symbols-ui';
import { mountEquationSystemTools, type SystemDraft } from './equation-system-ui';
import { mountSetSequenceTools } from './set-sequence-ui';
import {
  isLanguage,
  isModeDisplay,
  resolveInitialEditorMode,
  shouldHideModeChrome,
  type EditorMode,
  type ModeDisplay,
} from './settings';

export type { EditorMode, ModeDisplay } from './settings';

export interface FormulaImportDraft { original: string; open: boolean }

export interface EditorDraft {
  latex: string;
  display: boolean;
  mode: EditorMode;
  temporarySourceFallback?: boolean;
  formulaImport?: FormulaImportDraft;
  matrix?: MatrixDraft;
  system?: SystemDraft;
  science?: ScienceDraft;
  plot?: PlotDraft;
}

export interface EditorOptions {
  latex?: string;
  display?: boolean;
  editing?: boolean;
  initialMode?: EditorMode;
  modeDisplay?: ModeDisplay;
  preferredMode?: EditorMode;
  temporarySourceFallback?: boolean;
  compact?: boolean;
  language?: Language;
  systemLanguage?: string;
  formulaImportDraft?: FormulaImportDraft;
  matrixDraft?: MatrixDraft;
  systemDraft?: SystemDraft;
  scienceDraft?: ScienceDraft;
  plotDraft?: PlotDraft;
  alsoInsertGraphEquation?: boolean;
  onAlsoInsertGraphEquationChange?: (enabled: boolean) => void | Promise<void>;
  graphOnly?: boolean;
  onSaveGraph?: (spec: PlotSpec, latex: string, display: boolean) => void | Promise<void>;
  onLanguageChange?: (language: Language) => void | Promise<void>;
  onModeDisplayChange?: (modeDisplay: ModeDisplay) => void | Promise<void>;
  onPreferredModeChange?: (preferredMode: EditorMode) => void | Promise<void>;
  onSave: (latex: string, display: boolean) => void | Promise<void>;
  onCancel: () => void;
}

export interface MountedEditor {
  destroy: () => void;
  field: MathfieldElement;
  getImportOriginal: () => string;
  getDraft: () => EditorDraft;
  setLanguage: (language: Language) => void;
  setModeDisplay: (modeDisplay: ModeDisplay) => void;
  setPreferredMode: (preferredMode: EditorMode) => void;
}

type Structure = {
  id: string;
  label: string;
  symbol: string;
  template: (selected: boolean, hasPrevious: boolean) => string;
};

const structures: Structure[] = [
  { id: 'fraction', label: '分数', symbol: 'a⁄b', template: (selected) => `\\frac{${selected ? '#0' : '#?'}}{#?}` },
  { id: 'sqrt', label: '平方根', symbol: '√x', template: (selected) => `\\sqrt{${selected ? '#0' : '#?'}}` },
  { id: 'nth-root', label: 'n 次根', symbol: 'ⁿ√x', template: (selected) => `\\sqrt[#?]{${selected ? '#0' : '#?'}}` },
  { id: 'superscript', label: '上标', symbol: 'xⁿ', template: (selected, hasPrevious) => `${selected ? '#0' : hasPrevious ? '' : '#?'}^{#?}` },
  { id: 'subscript', label: '下标', symbol: 'xₙ', template: (selected, hasPrevious) => `${selected ? '#0' : hasPrevious ? '' : '#?'}_{#?}` },
  { id: 'integral', label: '积分', symbol: '∫', template: (selected) => `\\int_{#?}^{#?}${selected ? '#0' : '#?'}\\,\\mathrm{d}#?` },
  { id: 'sum', label: '求和', symbol: '∑', template: (selected) => `\\sum_{#?}^{#?}${selected ? '#0' : '#?'}` },
  { id: 'parentheses', label: '括号', symbol: '(x)', template: (selected) => `\\left(${selected ? '#0' : '#?'}\\right)` },
];

const symbols = [
  ['alpha', 'α', '阿尔法', '\\alpha'],
  ['beta', 'β', '贝塔', '\\beta'],
  ['theta', 'θ', '西塔', '\\theta'],
  ['pi', 'π', '圆周率', '\\pi'],
  ['rho', 'ρ', '柔', '\\rho'],
  ['delta', 'Δ', '德尔塔', '\\Delta'],
  ['infinity', '∞', '无穷大', '\\infty'],
  ['plus-minus', '±', '正负号', '\\pm'],
  ['times', '×', '乘号', '\\times'],
  ['divide', '÷', '除号', '\\div'],
  ['less-equal', '≤', '小于或等于', '\\le'],
  ['greater-equal', '≥', '大于或等于', '\\ge'],
] as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = createHtml(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function button(label: string, className: string, testId: string, action: () => void): HTMLButtonElement {
  const element = el('button', className, label);
  element.type = 'button';
  element.dataset.action = testId;
  element.addEventListener('click', action);
  return element;
}

/** Small fixed-layout icons: ordinary Unicode fractions overlap in some host fonts. */
function structureGlyph(id: string): HTMLElement {
  const glyph = el('span', `vme-structure-glyph vme-glyph-${id}`);
  glyph.setAttribute('aria-hidden', 'true');
  const variable = (text: string) => el('span', 'vme-glyph-variable', text);
  if (id === 'fraction') {
    glyph.append(variable('a'), el('span', 'vme-glyph-fraction-bar'), variable('b'));
  } else if (id === 'sqrt' || id === 'nth-root') {
    // Draw the radical and its overbar as one path. A font √ beside a CSS
    // border creates a broken or doubled bar in some Obsidian themes/fonts.
    const radical = createSvgElement('svg');
    radical.setAttribute('viewBox', '0 0 38 29');
    radical.setAttribute('class', 'vme-glyph-radical');
    radical.setAttribute('focusable', 'false');
    const path = createSvgElement('path');
    path.setAttribute('d', 'M 2 16 L 6 14 L 12 25 L 18 4 H 36');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linejoin', 'miter');
    path.setAttribute('stroke-linecap', 'square');
    radical.append(path);
    glyph.append(radical, el('span', 'vme-glyph-radicand', 'x'));
    if (id === 'nth-root') glyph.append(el('span', 'vme-glyph-root-index', 'n'));
  } else if (id === 'superscript' || id === 'subscript') {
    glyph.append(variable('x'), el('span', 'vme-glyph-script', 'n'));
  } else if (id === 'integral' || id === 'sum') {
    const limits = el('span', 'vme-glyph-limits');
    limits.append(el('span', '', 'n'), el('span', '', '1'));
    glyph.append(el('span', 'vme-glyph-large', id === 'integral' ? '∫' : '∑'), limits);
  } else glyph.append(el('span', '', '('), variable('x'), el('span', '', ')'));
  return glyph;
}

/** The caller owns the host dialog/inline panel, local assets, and the commit transaction. */
export function mountEditor(container: HTMLElement, options: EditorOptions): MountedEditor {
  const root = el('div', options.compact ? 'vme-editor vme-compact' : 'vme-editor');
  root.dataset.testid = 'visual-math-editor';
  const instanceId = `vme-${Math.random().toString(36).slice(2)}`;
  let display = options.display ?? true;
  let modeDisplay: ModeDisplay = options.modeDisplay ?? 'all';
  let preferredMode: EditorMode = options.preferredMode ?? options.initialMode ?? 'visual';
  let temporarySourceFallback = Boolean(options.temporarySourceFallback && modeDisplay === 'visual');
  let mode: EditorMode = resolveInitialEditorMode({ modeDisplay, preferredMode }, options.initialMode, temporarySourceFallback);
  let rawSource = options.latex ?? '';
  let syncing = false;
  let destroyed = false;
  let saving = false;
  let saveIssue: string | null = null;
  let visualBlocked = false;
  let sourceIssue: string | null = null;
  let unsupported = false;
  let incomplete = false;
  let parserIssue: string | null = null;
  let markupUnsupported = false;
  // Source snapshots keep import/source replacement undo independent of MathLive's
  // normalization and first-setValue history reset. They never write the note.
  const draftHistory: { latex: string; display: boolean }[] = [{ latex: rawSource, display }];
  let historyPosition = 0;
  let restoringHistory = false;
  const initialMatrixDraft = options.systemDraft?.open && options.matrixDraft?.open ? { ...options.matrixDraft, open: false } : options.matrixDraft;
  let matrixEditing = initialMatrixDraft?.open ?? false;
  let systemEditing = options.systemDraft?.open ?? false;
  const structureEditing = (): boolean => matrixEditing || systemEditing;
  let activeSubject: Subject = options.graphOnly ? 'graph' : (options.scienceDraft?.subject ?? 'math');
  let graphSelected = activeSubject === 'graph';
  const shouldHideEquationGraph = (): boolean =>
    graphSelected || activeSubject === 'chemistry' || activeSubject === 'elements' || activeSubject === 'units';
  let equationGraphOpen = Boolean(!options.graphOnly && !shouldHideEquationGraph() && options.plotDraft?.equationLinked);

  const heading = el('div', 'vme-heading');
  const headingCopy = el('div', 'vme-heading-copy');
  const eyebrow = el('div', 'vme-eyebrow', options.editing ? '编辑公式' : '插入公式');
  const title = el('h2', 'vme-title', 'Visual Math');
  title.id = `${instanceId}-title`;
  const subtitle = el('p', 'vme-subtitle', '选择熟悉的方式，写下你的公式。');
  headingCopy.append(eyebrow, title, subtitle);
  const language = el('select', 'vme-language-select');
  language.dataset.testid = 'interface-language';
  language.setAttribute('aria-label', '界面语言');
  for (const [value, label] of [
    ['system', '跟随 Obsidian'],
    ['zh', '中文'],
    ['en', 'English'],
    ['es', 'Español'],
    ['ja', '日本語'],
    ['de', 'Deutsch'],
    ['fr', 'Français'],
  ] as const) {
    const option = el('option', '', label);
    option.value = value;
    language.append(option);
  }
  language.value = options.language ?? 'system';

  const modeDisplaySelect = el('select', 'vme-mode-display-select');
  modeDisplaySelect.dataset.testid = 'mode-display-select';
  modeDisplaySelect.setAttribute('aria-label', '编辑模式显示');
  modeDisplaySelect.title = '编辑模式显示';
  for (const [value, label] of [
    ['all', '全部模式'],
    ['visual', '只显示 Visual'],
    ['hybrid', '只显示 Hybrid'],
    ['latex', '只显示 LaTeX'],
  ] as const) {
    const option = el('option', '', label);
    option.value = value;
    modeDisplaySelect.append(option);
  }
  modeDisplaySelect.value = modeDisplay;

  function selectUserMode(target: EditorMode, focusField: boolean): void {
    setMode(target, focusField);
    if (modeDisplay === 'all') {
      preferredMode = target;
      void options.onPreferredModeChange?.(target);
    }
  }

  const modeTabs = el('div', 'vme-mode-tabs');
  modeTabs.setAttribute('role', 'tablist');
  modeTabs.setAttribute('aria-label', '公式编辑模式');
  const modeButtons = new Map<EditorMode, HTMLButtonElement>();
  for (const [value, label, description] of [
    ['visual', 'Visual', '直接编辑排版后的公式'],
    ['latex', 'LaTeX', '编辑公式源码'],
    ['hybrid', 'Hybrid', '源码与可视化双向同步'],
  ] as const) {
    const tab = button(label, 'vme-mode-tab', `mode-${value}`, () => selectUserMode(value, true));
    tab.id = `${instanceId}-tab-${value}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', `${instanceId}-workspace`);
    tab.title = description;
    tab.addEventListener('keydown', (event) => {
      const ordered: EditorMode[] = ['visual', 'latex', 'hybrid'];
      const position = ordered.indexOf(value);
      let target: EditorMode | undefined;
      if (event.key === 'ArrowRight') target = ordered[(position + 1) % ordered.length];
      if (event.key === 'ArrowLeft') target = ordered[(position + ordered.length - 1) % ordered.length];
      if (event.key === 'Home') target = ordered[0];
      if (event.key === 'End') target = ordered[ordered.length - 1];
      if (target) {
        event.preventDefault();
        selectUserMode(target, false);
        modeButtons.get(target)?.focus();
      }
    });
    modeButtons.set(value, tab);
    modeTabs.append(tab);
  }
  const modeDescription = el('p', 'vme-mode-description');

  function syncModeChrome(): void {
    const hideChrome = shouldHideModeChrome({ modeDisplay, graphSelected, temporarySourceFallback });
    modeTabs.hidden = hideChrome;
    modeDescription.hidden = hideChrome;
    modeDisplaySelect.hidden = graphSelected;
    root.dataset.modeDisplay = modeDisplay;
  }

  const toolbar = el('div', 'vme-toolbar');
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', '公式结构');
  const toolbarLabel = el('div', 'vme-section-label', '选择结构');
  const structureGrid = el('div', 'vme-structure-grid');

  // Use the registered element so this plugin can coexist with another MathLive user.
  const field = createHtml('math-field', container.ownerDocument);
  field.className = 'vme-mathfield';
  field.id = `${instanceId}-field`;
  field.dataset.testid = 'equation-field';
  field.setAttribute('aria-label', '可视化数学公式编辑区');
  field.setAttribute('aria-describedby', `${instanceId}-hint ${instanceId}-error`);
  field.setAttribute('math-virtual-keyboard-policy', 'manual');
  field.setAttribute('default-mode', 'math');
  field.setAttribute('smart-mode', 'false');
  field.setAttribute('popover-policy', 'off');
  field.tabIndex = 0;
  const fieldBox = el('div', 'vme-field-box');
  const blockedContainer = el('div', 'vme-blocked-state');
  blockedContainer.hidden = true;
  const blockedMessage = el('p', 'vme-unsupported-message');
  blockedMessage.hidden = true;
  const fallbackButton = button('临时用源码模式查看', 'vme-text-button vme-temporary-fallback-button', 'temporary-source-fallback', () => {
    if (saving) return;
    temporarySourceFallback = true;
    syncModeChrome();
    setMode('hybrid', true, false);
  });
  fallbackButton.dataset.testid = 'temporary-source-fallback';
  fallbackButton.title = '仅在本次编辑中打开源码模式，不更改“只显示 Visual”设置';
  fallbackButton.setAttribute('aria-label', '仅在本次编辑中打开源码模式，不更改“只显示 Visual”设置');
  fallbackButton.hidden = true;
  blockedContainer.append(blockedMessage, fallbackButton);
  fieldBox.append(field, blockedContainer);

  const status = el('p', 'vme-error');
  status.id = `${instanceId}-error`;
  status.dataset.testid = 'validation-message';
  status.setAttribute('role', 'alert');
  status.hidden = true;

  const sourcePane = el('div', 'vme-source-pane');
  const sourceTop = el('div', 'vme-canvas-top');
  const sourceLabel = el('label', 'vme-section-label', 'LaTeX 源码');
  const source = el('textarea', 'vme-source');
  source.id = `${instanceId}-source`;
  source.dataset.testid = 'latex-source';
  source.setAttribute('aria-label', 'LaTeX 公式源码');
  source.setAttribute('aria-describedby', `${instanceId}-source-hint ${instanceId}-error`);
  source.setAttribute('autocapitalize', 'off');
  source.setAttribute('autocomplete', 'off');
  source.setAttribute('autocorrect', 'off');
  source.spellcheck = false;
  source.wrap = 'off';
  source.rows = options.compact ? 4 : 6;
  source.value = rawSource;
  sourceLabel.htmlFor = source.id;
  sourceTop.append(sourceLabel);
  const sourceHint = el('p', 'vme-hint vme-source-hint', '只输入公式内容；带外包装的整式请用“导入单条公式”。');
  sourceHint.id = `${instanceId}-source-hint`;
  sourcePane.append(sourceTop, source, sourceHint);

  function showError(message: string, warning = false): void {
    status.textContent = message;
    status.hidden = !message;
    status.dataset.severity = warning ? 'warning' : 'error';
    const invalid = message && !warning ? 'true' : 'false';
    source.setAttribute('aria-invalid', invalid);
    field.setAttribute('aria-invalid', invalid);
  }

  function insert(template: string, insertOptions?: { focus?: boolean }): void {
    if (saving || visualBlocked) return;
    syncFromVisual();
    if (visualBlocked) return;
    try {
      validateLatex(template.replace(/#\?/g, '\\placeholder{}').replace(/#0/g, 'x'));
      field.insert(template, { format: 'latex', mode: 'math', selectionMode: 'placeholder', focus: insertOptions?.focus ?? true, feedback: false });
      parserIssue = null;
      syncFromVisual();
    } catch {
      showError('这段内容暂时无法插入，请检查化学式、单位或公式写法。原公式已保留。');
    }
  }

  function hasPreviousInGroup(): boolean {
    if (!field.selectionIsCollapsed) return true;
    const current = field.position;
    if (current <= 0) return false;
    field.executeCommand('moveToGroupStart');
    const groupStart = field.position;
    field.position = current;
    return current > groupStart;
  }

  function insertNewline(): void {
    if (saving || visualBlocked || importTools.isOpen() || structureEditing()) return;
    syncFromVisual();
    if (visualBlocked) return;
    const current = field.getValue('latex-expanded').trim();
    if (!current) {
      field.setValue(String.raw`\displaylines{\\ }`, { silenceNotifications: true });
      field.executeCommand('moveToMathfieldEnd');
    } else {
      const isEnvMultiline = /^\\begin\s*\{\s*(?:gathered|aligned|align\*?|cases|[pbBvV]?matrix)\s*\}[\s\S]*\\end\s*\{/.test(current);
      const isDisplaylines = /^\\displaylines\s*\{/.test(current);
      if (!isEnvMultiline && !isDisplaylines) {
        field.executeCommand('moveToMathfieldEnd');
        field.executeCommand('addRowAfter');
      } else {
        if (isEnvMultiline) {
          if (field.position === 0 && field.lastOffset > 0) field.position = 1;
          else if (field.position === field.lastOffset && field.lastOffset > 0) field.position = field.lastOffset - 1;
        }
        for (let step = 0; step < 12; step++) {
          field.executeCommand('moveToGroupEnd');
          const before = field.getValue('latex-expanded');
          field.executeCommand('addRowAfter');
          const after = field.getValue('latex-expanded');
          if (after !== before) break;
          const previousPosition = field.position;
          field.executeCommand('moveAfterParent');
          if (field.position === previousPosition) {
            field.executeCommand('moveToMathfieldEnd');
          }
        }
      }
    }
    parserIssue = null;
    markupUnsupported = false;
    initialSourceUntouched = false;
    syncFromVisual();
    field.focus();
  }

  for (const structure of structures) {
    const tool = button('', 'vme-structure-button', structure.id, () => {
      insert(structure.template(!field.selectionIsCollapsed, hasPreviousInGroup()));
    });
    tool.setAttribute('aria-label', `插入${structure.label}`);
    tool.title = `插入${structure.label}；选中内容后可套用结构`;
    const glyph = structureGlyph(structure.id);
    tool.append(glyph, el('span', 'vme-structure-name', structure.label));
    tool.addEventListener('pointerdown', (event) => event.preventDefault());
    structureGrid.append(tool);
  }
  toolbar.append(toolbarLabel, structureGrid);

  const symbolBar = el('div', 'vme-symbol-bar');
  symbolBar.append(el('span', 'vme-symbol-label', '常用符号'));
  const symbolGroup = el('div', 'vme-symbol-group');
  symbolGroup.setAttribute('role', 'group');
  symbolGroup.setAttribute('aria-label', '希腊字母和运算符');
  for (const [id, symbol, label, latex] of symbols) {
    const tool = button(symbol, 'vme-symbol-button', id, () => insert(`${latex} `));
    tool.title = label;
    tool.setAttribute('aria-label', `插入${label} ${symbol}`);
    tool.addEventListener('pointerdown', (event) => event.preventDefault());
    symbolGroup.append(tool);
  }
  const greekHint = el('p', 'vme-greek-hint', '提示：空格或运算符后输入 rho、lambda、omega 等英文名可直接变希腊字母');
  greekHint.dataset.testid = 'greek-typing-hint';
  symbolBar.append(symbolGroup, greekHint);

  const canvasTop = el('div', 'vme-canvas-top');
  const canvasLabel = el('label', 'vme-section-label', '你的公式');
  canvasLabel.htmlFor = field.id;
  const history = el('div', 'vme-history');
  history.setAttribute('role', 'group');
  history.setAttribute('aria-label', '编辑历史');
  const undo = button('↶', 'vme-icon-button', 'undo', () => {
    restoreHistory(-1);
  });
  undo.setAttribute('aria-label', '撤销');
  undo.title = '撤销（Ctrl/Cmd+Z）';
  const redo = button('↷', 'vme-icon-button', 'redo', () => {
    restoreHistory(1);
  });
  redo.setAttribute('aria-label', '重做');
  redo.title = '重做（Ctrl+Y / Cmd+Shift+Z）';
  const clear = button('清空', 'vme-clear-button', 'clear', () => {
    if (saving || visualBlocked) return;
    syncFromVisual();
    if (visualBlocked) return;
    // Replacing a selection records the empty result as well as the prior value;
    // MathLive's deleteAll command only snapshots before deletion (no Redo).
    field.executeCommand('selectAll');
    field.insert('', { format: 'latex', mode: 'math', selectionMode: 'after', feedback: false });
    parserIssue = null;
    visualBlocked = false;
    source.value = '';
    rawSource = '';
    markupUnsupported = false;
    recordDraft();
    lastVisualSerialized = field.getValue('latex');
    initialSourceUntouched = false;
    renderSourceState();
    if (mode === 'latex') source.focus();
    else field.focus();
  });
  clear.title = '清空当前公式；可用撤销恢复';
  clear.setAttribute('aria-label', '清空当前公式');
  undo.addEventListener('pointerdown', (event) => event.preventDefault());
  redo.addEventListener('pointerdown', (event) => event.preventDefault());
  clear.addEventListener('pointerdown', (event) => event.preventDefault());
  history.append(undo, redo, clear);
  canvasTop.append(canvasLabel, history);

  const quickOperators = el('div', 'vme-quick-operators');
  quickOperators.dataset.testid = 'math-quick-operators';
  quickOperators.setAttribute('role', 'group');
  quickOperators.setAttribute('aria-label', '常用运算与间距');
  const operatorButtons: HTMLButtonElement[] = [];
  for (const [id, glyph, label, latex] of [
    ['operator-plus', '+', '加号', '+'], ['operator-minus', '−', '减号', '-'],
    ['operator-equals', '=', '等号', '='], ['operator-space', '间距', '薄空格', '\\,'],
  ]) {
    const tool = button(glyph, 'vme-operator-button', id, () => insert(latex));
    tool.title = `插入${label}`;
    tool.setAttribute('aria-label', `插入${label}`);
    tool.addEventListener('pointerdown', (event) => event.preventDefault());
    operatorButtons.push(tool);
    quickOperators.append(tool);
  }
  const newlineButton = button('↵ 换行', 'vme-operator-button vme-newline-button', 'operator-newline', insertNewline);
  newlineButton.dataset.testid = 'operator-newline';
  newlineButton.title = '换行继续输入（Shift+Enter）';
  newlineButton.setAttribute('aria-label', '换行继续输入');
  newlineButton.addEventListener('pointerdown', (event) => event.preventDefault());
  operatorButtons.push(newlineButton);
  quickOperators.append(newlineButton);

  const chemOperators = el('div', 'vme-quick-operators vme-chem-operators');
  chemOperators.dataset.testid = 'chem-quick-operators';
  chemOperators.setAttribute('role', 'group');
  chemOperators.setAttribute('aria-label', '化学方程式符号');
  const chemOperatorDefs: readonly [string, string, string, () => string, boolean][] = [
    ['chem-op-plus', '+', '反应加号', () => '+', true],
    ['chem-op-yields', '→', '生成箭头', () => '\\longrightarrow ', true],
    ['chem-op-reversible', '⇌', '可逆反应箭头', () => '\\rightleftharpoons ', true],
    ['chem-op-heat', 'Δ 加热', '加热反应箭头', () => '\\xrightarrow{\\Delta}', false],
    ['chem-op-gas', '↑', '气体生成符号', () => '\\uparrow ', true],
    ['chem-op-precipitate', '↓', '沉淀生成符号', () => '\\downarrow ', true],
    ['chem-op-subscript', '下标 ₂', '化学计量下标', () => `${!field.selectionIsCollapsed ? '#0' : hasPreviousInGroup() ? '' : '#?'}_{#?}`, false],
    ['chem-op-charge-plus', '电荷 ⁺', '正电荷上标', () => `${hasPreviousInGroup() ? '' : '#?'}^{+}`, false],
    ['chem-op-charge-minus', '电荷 ⁻', '负电荷上标', () => `${hasPreviousInGroup() ? '' : '#?'}^{-}`, false],
    ['chem-op-valence', '价态 n±', '离子价态上标', () => `${!field.selectionIsCollapsed ? '#0' : hasPreviousInGroup() ? '' : '#?'}^{#?}`, false],
    ['chem-op-state-s', '(s)', '固态标记', () => '\\mathrm{(s)}', true],
    ['chem-op-state-l', '(l)', '液态标记', () => '\\mathrm{(l)}', true],
    ['chem-op-state-g', '(g)', '气态标记', () => '\\mathrm{(g)}', true],
    ['chem-op-state-aq', '(aq)', '水溶液标记', () => '\\mathrm{(aq)}', true],
  ];
  for (const [id, glyphText, label, getTemplate, invariantGlyph] of chemOperatorDefs) {
    const tool = button('', 'vme-operator-button vme-chem-operator-button', id, () => insert(getTemplate()));
    const caption = el('span', '', glyphText);
    if (invariantGlyph) caption.dataset.i18nIgnore = '';
    tool.append(caption);
    tool.title = `插入${label}`;
    tool.setAttribute('aria-label', `插入${label}`);
    tool.addEventListener('pointerdown', (event) => event.preventDefault());
    operatorButtons.push(tool);
    chemOperators.append(tool);
  }
  quickOperators.hidden = activeSubject === 'elements';
  chemOperators.hidden = activeSubject !== 'elements';
  canvasTop.insertBefore(quickOperators, history);
  canvasTop.insertBefore(chemOperators, history);

  const navigation = el('div', 'vme-navigation');
  const hint = el('p', 'vme-hint', '点击方框填写；用 Tab 或方向键移动。');
  hint.id = `${instanceId}-hint`;
  const holeNavigation = el('div', 'vme-hole-navigation');
  const previous = button('← 上一空格', 'vme-text-button', 'previous-placeholder', () => {
    field.executeCommand('moveToPreviousPlaceholder');
    field.focus();
  });
  const next = button('下一空格 →', 'vme-text-button', 'next-placeholder', () => {
    field.executeCommand('moveToNextPlaceholder');
    field.focus();
  });
  const jumpEnd = button('公式末尾 →', 'vme-text-button', 'jump-end', () => {
    field.executeCommand('moveToMathfieldEnd');
    field.focus();
  });
  jumpEnd.title = '跳到整条公式的末尾，继续输入';
  previous.setAttribute('aria-label', '跳到上一个待填写的方框');
  next.setAttribute('aria-label', '跳到下一个待填写的方框');
  previous.addEventListener('pointerdown', (event) => event.preventDefault());
  next.addEventListener('pointerdown', (event) => event.preventDefault());
  jumpEnd.addEventListener('pointerdown', (event) => event.preventDefault());
  holeNavigation.append(previous, next, jumpEnd);
  navigation.append(hint, holeNavigation);
  const visualPane = el('div', 'vme-visual-pane');
  visualPane.append(canvasTop, fieldBox, navigation);
  const workspace = el('div', 'vme-workspace');
  workspace.id = `${instanceId}-workspace`;
  workspace.setAttribute('role', 'tabpanel');
  workspace.append(sourcePane, visualPane);

  const equationGraph = el('section', 'vme-equation-graph');
  equationGraph.dataset.testid = 'equation-graph';
  const equationGraphToggle = button('', 'vme-science-button vme-equation-graph-toggle', 'graph-equation', () => {
    if (saving || options.graphOnly) return;
    equationGraphOpen = !equationGraphOpen;
    equationGraphHost.hidden = !equationGraphOpen;
    if (equationGraphOpen && plotHost.parentElement !== equationGraphHost) equationGraphHost.append(plotHost);
    plotTools.setEquationLinked(equationGraphOpen);
    updateEquationGraphToggle();
  });
  const equationGraphCaption = el('span');
  equationGraphToggle.append(equationGraphCaption);
  const equationGraphHost = el('div', 'vme-equation-graph-content');
  equationGraphHost.id = `${instanceId}-equation-graph`;
  equationGraphHost.hidden = !equationGraphOpen;
  equationGraphToggle.setAttribute('aria-controls', equationGraphHost.id);
  equationGraph.append(equationGraphToggle, equationGraphHost);
  equationGraph.hidden = Boolean(options.graphOnly);

  function updateEquationGraphToggle(): void {
    equationGraphCaption.textContent = equationGraphOpen ? '隐藏图像' : '绘制此公式';
    equationGraphCaption.dataset.i18nEn = equationGraphOpen ? 'Hide graph' : 'Graph this equation';
    equationGraphToggle.setAttribute('aria-expanded', String(equationGraphOpen));
  }
  updateEquationGraphToggle();

  const layout = el('div', 'vme-layout-row');
  const layoutLabel = el('span', 'vme-section-label', '在笔记中的显示方式');
  const layoutOptions = el('div', 'vme-layout-options');
  layoutOptions.setAttribute('role', 'group');
  layoutOptions.setAttribute('aria-label', '公式显示方式');
  const inlineButton = button('行内公式', 'vme-layout-button', 'inline', () => setDisplay(false));
  const displayButton = button('独立一行', 'vme-layout-button', 'display', () => setDisplay(true));
  layoutOptions.append(inlineButton, displayButton);
  layout.append(layoutLabel, layoutOptions);
  navigation.append(layout);

  function setDisplay(value: boolean, render = true): void {
    display = value;
    recordDraft();
    inlineButton.setAttribute('aria-pressed', String(!display));
    displayButton.setAttribute('aria-pressed', String(display));
    fieldBox.dataset.display = String(display);
    if (render) renderSourceState();
  }

  const footer = el('div', 'vme-footer');
  const footerNote = el('p', 'vme-footer-note', '点击保存后，才会更新笔记。');
  const actions = el('div', 'vme-actions');
  const cancel = button('取消', 'vme-cancel-button', 'cancel', () => { if (!saving) options.onCancel(); });
  cancel.title = '取消编辑（Esc）';
  const save = button('', 'vme-save-button', 'save', () => void saveEquation());
  save.title = options.editing ? '保存修改（Ctrl/Cmd+Enter）' : '插入公式（Ctrl/Cmd+Enter）';
  actions.append(cancel, save);
  footer.append(footerNote, actions);
  const subjectTools = el('div', 'vme-subject-tools');
  const importHost = el('div', 'vme-import-host');
  const importOpen = button('导入公式', 'vme-import-open', 'import-open', () => {
    if (saving) return;
    if (importTools.isOpen()) {
      importTools.close();
      return;
    }
    if (mode !== 'latex' && !visualBlocked) syncFromVisual();
    closeDetailsDrawers();
    matrixTools.close();
    systemTools.close();
    importTools.open();
  });
  importOpen.title = '粘贴带 $、$$ 或环境的单条公式';
  importOpen.setAttribute('aria-expanded', 'false');
  const secondaryTools = el('div', 'vme-secondary-tools');
  secondaryTools.setAttribute('role', 'group');
  secondaryTools.setAttribute('aria-label', '扩展数学工具');
  heading.append(headingCopy, modeTabs, modeDisplaySelect, language);
  root.append(heading, modeDescription, subjectTools, importHost, workspace, equationGraph, status);
  if (options.compact) heading.append(footer);
  else root.append(footer);
  container.append(root);

  const plotHost = el('div');
  const advancedPlotHost = el('div');
  advancedPlotHost.append(plotHost);
  const plotTools = mountPlotTools(plotHost, {
    initialDraft: options.plotDraft,
    editing: options.graphOnly,
    alsoInsertEquation: options.alsoInsertGraphEquation,
    onAlsoInsertEquationChange: options.onAlsoInsertGraphEquationChange,
    getCurrentGraph: options.graphOnly ? undefined : () => graphFromLatex(rawSource),
    onInsertGraph: options.onSaveGraph ? async (spec, _svg, generatedEquationLatex) => {
      if (saving || destroyed) return;
      if (!options.graphOnly && mode !== 'latex' && !visualBlocked) syncFromVisual();
      if (!options.graphOnly && rawSource.trim() && (sourceIssue || incomplete || unsupported)) {
        throw new Error('Finish or clear the current equation before inserting a graph.');
      }
      const linkedGraph = equationGraphOpen ? graphFromLatex(rawSource) : undefined;
      if (linkedGraph && (linkedGraph.expression !== spec.expression || (linkedGraph.mode ?? 'function') !== (spec.mode ?? 'function'))) {
        throw new Error('The equation changed. Preview the graph again.');
      }
      const effectiveLatex = !options.graphOnly && !rawSource.trim() && generatedEquationLatex ? generatedEquationLatex : rawSource;
      const effectiveDisplay = !options.graphOnly && !rawSource.trim() && generatedEquationLatex ? true : display;
      saving = true;
      root.setAttribute('aria-busy', 'true');
      updateControls();
      try { await options.onSaveGraph!(spec, effectiveLatex, effectiveDisplay); }
      finally {
        saving = false;
        if (!destroyed) { root.removeAttribute('aria-busy'); updateControls(); }
      }
    } : undefined,
  });
  const combinedSaveNote = el('p', 'vme-plot-note', options.graphOnly ? '修改只在保存图像后写入笔记。' : '插入图像时，也会保存当前已完成的公式草稿。');
  combinedSaveNote.dataset.i18nEn = options.graphOnly ? 'Changes reach the note only when you save the graph.' : 'Inserting a graph also saves your current completed equation draft.';
  plotHost.querySelector('.vme-plot-actions')?.before(combinedSaveNote);
  const scienceTools = mountScienceTools(subjectTools, {
    initialDraft: options.scienceDraft,
    plotTools: [advancedPlotHost],
    graphOnly: options.graphOnly,
    onSubjectChange: subject => {
      activeSubject = subject;
      graphSelected = subject === 'graph';
      root.dataset.subject = subject;
      quickOperators.hidden = subject === 'elements';
      chemOperators.hidden = subject !== 'elements';
      workspace.hidden = layout.hidden = save.hidden = graphSelected;
      subjectTools.hidden = mode === 'latex' && !graphSelected;
      syncModeChrome();
      importOpen.hidden = graphSelected || Boolean(options.graphOnly);
      importHost.hidden = graphSelected || Boolean(options.graphOnly);
      const hideGraph = shouldHideEquationGraph() || Boolean(options.graphOnly);
      equationGraph.hidden = hideGraph;
      if (shouldHideEquationGraph()) {
        if (equationGraphOpen) {
          equationGraphOpen = false;
          equationGraphHost.hidden = true;
          plotTools.setEquationLinked(false);
          updateEquationGraphToggle();
        }
        if (plotHost.parentElement !== advancedPlotHost) advancedPlotHost.append(plotHost);
      }
      status.hidden = graphSelected || !status.textContent;
    },
    mathTools: [toolbar, symbolBar, secondaryTools],
    initialLatex: rawSource,
    getCurrentLatex: () => rawSource,
    onInsertLatex: insert,
    onReplaceLatex: (latex) => {
      if (saving) return;
      try {
        validateLatex(latex);
        field.readOnly = false;
        field.executeCommand('selectAll');
        field.insert(latex, { format: 'latex', mode: 'math', selectionMode: 'after', focus: true, feedback: false });
        parserIssue = null;
        visualBlocked = false;
        initialSourceUntouched = false;
        syncFromVisual();
      } catch { showError('这段内容暂时无法更新，请检查写法。原公式已保留。'); }
    },
  });
  if (equationGraphOpen) {
    if (plotHost.parentElement !== equationGraphHost) equationGraphHost.append(plotHost);
    plotTools.setEquationLinked(true);
  }

  const configureMainField = (): void => {
    const mountedReady = configureMathField(field, { inlineShortcuts: EDITOR_INLINE_SHORTCUTS });
    if (!mountedReady || field.isConnected === false) return;
    try {
      if (Array.isArray(field.keybindings)) {
        field.keybindings = field.keybindings.filter((binding) => {
          const command = Array.isArray(binding.command) ? binding.command[0] : binding.command;
          if (command === 'switchMode' || command === 'switch-mode') return false;
          return !/^(?:ctrl|cmd)\+\[(?:Enter|Return)\]$/i.test(binding.key);
        });
      }
    } catch {
      // MathLive throws if keybindings are accessed before custom-element mount completes.
    }
  };
  configureMainField();
  loadVisualSource();
  const initialSerialized = field.getValue('latex');
  let lastVisualSerialized = initialSerialized;
  let initialSourceUntouched = true;
  const importTools = mountFormulaImport(importHost, {
    initialDraft: options.formulaImportDraft,
    getDisplay: () => display,
    getLatex: () => rawSource,
    onOpenChange: open => {
      importOpen.setAttribute('aria-expanded', String(open));
      if (open) {
        closeDetailsDrawers();
        matrixTools?.close();
        systemTools?.close();
      }
      updateControls();
      if (!open && !destroyed) {
        if (mode === 'latex' || visualBlocked) source.focus();
        else field.focus();
      }
    },
    onApply: (latex, nextDisplay, sourceOnly) => {
      // The staging panel has validated this exact string; still use the same
      // source loading guard as direct source input and reopening.
      const previous = { latex: rawSource, display };
      restoringHistory = true;
      try {
        rawSource = latex; source.value = latex;
        loadVisualSource();
        if (parserIssue || sourceGuard()) throw new Error('Invalid import');
        // Apply the reviewed layout now, but derive and render the new source
        // state only once below. MathLive.errors reparses on every read.
        setDisplay(nextDisplay, false);
        lastVisualSerialized = field.getValue('latex');
        initialSourceUntouched = false;
        // The new source has already been loaded and checked. In particular,
        // do not serialize an unsupported candidate through the previous Visual
        // state before its final source-only state has been rendered.
        if (sourceOnly && mode === 'visual') {
          if (modeDisplay === 'visual') {
            temporarySourceFallback = true;
            syncModeChrome();
          }
          setMode('hybrid', false, false);
        } else renderSourceState();
        restoringHistory = false; recordDraft(); updateHistory();
      } catch (error) {
        rawSource = previous.latex; source.value = rawSource; display = previous.display;
        loadVisualSource(); lastVisualSerialized = field.getValue('latex'); setDisplay(display, false);
        renderSourceState(); throw error;
      } finally { restoringHistory = false; }
    },
  });

  const detailsDrawers: HTMLDetailsElement[] = [];
  function closeDetailsDrawers(except?: HTMLDetailsElement): void {
    for (const drawer of detailsDrawers) {
      if (drawer !== except && drawer.open) drawer.open = false;
    }
  }
  const mathSymbolTools = mountMathSymbolTools(secondaryTools, { hasSelection: () => !field.selectionIsCollapsed, onInsert: insert });
  const setSequenceTools = mountSetSequenceTools(secondaryTools, { hasSelection: () => !field.selectionIsCollapsed, onInsert: insert });
  const matrixTools = mountMatrixTools(secondaryTools, {
    initialDraft: initialMatrixDraft,
    getLatex: () => rawSource,
    onOpenChange: open => {
      if (open) {
        closeDetailsDrawers();
        systemTools?.close();
        if (importTools.isOpen()) importTools.close();
      }
      matrixEditing = open;
      updateControls();
    },
    onApply: applyStructuredDraft,
  });
  const systemTools = mountEquationSystemTools(secondaryTools, {
    initialDraft: options.systemDraft,
    getLatex: () => rawSource,
    onOpenChange: open => {
      if (open) {
        closeDetailsDrawers();
        matrixTools.close();
        if (importTools.isOpen()) importTools.close();
      }
      systemEditing = open;
      updateControls();
    },
    onApply: applyStructuredDraft,
  });
  const advancedMathTools = mountAdvancedMathTools(secondaryTools, { onInsert: insert });
  const greekTools = mountGreekTools(secondaryTools, { onInsert: insert });
  secondaryTools.append(importOpen);
  detailsDrawers.push(...Array.from(secondaryTools.querySelectorAll('details')));
  for (const drawer of detailsDrawers) {
    drawer.addEventListener('toggle', () => {
      if (drawer.open) {
        closeDetailsDrawers(drawer);
        matrixTools.close();
        systemTools.close();
        if (importTools.isOpen()) importTools.close();
      }
    });
  }

  function applyStructuredDraft(latex: string, replaceSource?: string): void {
    if (saving || importTools.isOpen() || visualBlocked) throw new Error('Equation is locked');
    const previous = rawSource;
    if (replaceSource !== undefined && replaceSource !== previous) throw new Error('Equation changed');
    syncing = true;
    try {
      field.readOnly = false;
      if (replaceSource !== undefined) field.setValue(latex, { silenceNotifications: true });
      else field.insert(latex, { format: 'latex', mode: 'math', selectionMode: 'after', silenceNotifications: true, feedback: false });
      const next = replaceSource === undefined ? field.getValue('latex-expanded') : latex;
      // The structure panel validates its rows or cells; the complete equation must fit too.
      if (analyzeFormulaImport(next).issue || validateLatex(next).length || convertLatexToMarkup(next).includes('ML__error')) throw new Error('Unsupported equation');
      rawSource = next; source.value = next; parserIssue = null; markupUnsupported = false;
      lastVisualSerialized = field.getValue('latex'); initialSourceUntouched = false;
      recordDraft(); renderSourceState();
    } catch (error) {
      rawSource = previous; source.value = previous; loadVisualSource();
      lastVisualSerialized = field.getValue('latex'); renderSourceState(); throw error;
    } finally { syncing = false; updateControls(); }
  }

  function sourceGuard(): string | null {
    if (!rawSource.trim()) return null;
    return analyzeFormulaImport(rawSource).issue ?? validateLatexSource(rawSource);
  }

  function loadVisualSource(): void {
    parserIssue = null; markupUnsupported = false;
    if (sourceGuard()) return;
    try {
      const errors = validateLatex(rawSource);
      if (errors.some(error => error.code !== 'unknown-command' && error.code !== 'unknown-environment')) {
        parserIssue = '源码尚未完整或存在语法问题，请检查后保存。';
        return;
      }
      // Input/source capacity and visual rendering are separate. Syntax has
      // still been checked; leave a large formula exclusively in rawSource.
      // Never load it into MathLive or serialize the previous visible value.
      if (formulaVisualBudgetIssue(rawSource)) { markupUnsupported = errors.length > 0; return; }
      markupUnsupported = errors.length > 0 || convertLatexToMarkup(rawSource).includes('ML__error');
      field.setValue(rawSource, { silenceNotifications: true });
    } catch { parserIssue = '化学式、单位或公式暂时无法解析，请检查写法；输入内容已保留。'; }
  }

  function recordDraft(): void {
    if (restoringHistory) return;
    const previous = draftHistory[historyPosition];
    if (previous.latex === rawSource && previous.display === display) return;
    saveIssue = null;
    draftHistory.splice(historyPosition + 1);
    draftHistory.push({ latex: rawSource, display });
    if (draftHistory.length > 100) draftHistory.shift();
    historyPosition = draftHistory.length - 1;
  }

  function restoreHistory(direction: -1 | 1): void {
    if (saving || importTools.isOpen() || structureEditing()) return;
    if (mode !== 'latex' && !visualBlocked) syncFromVisual();
    const position = historyPosition + direction;
    if (position < 0 || position >= draftHistory.length) return;
    historyPosition = position;
    const snapshot = draftHistory[position];
    restoringHistory = true;
    try {
      rawSource = snapshot.latex; source.value = rawSource;
      loadVisualSource(); lastVisualSerialized = field.getValue('latex');
      initialSourceUntouched = false; setDisplay(snapshot.display);
      renderSourceState();
      if (mode === 'latex' || visualBlocked) source.focus();
      else { field.position = -1; field.focus(); }
    } finally { restoringHistory = false; }
  }

  function updateHistory(): void {
    const locked = saving || importTools.isOpen() || structureEditing();
    undo.disabled = historyPosition === 0 || locked;
    redo.disabled = historyPosition >= draftHistory.length - 1 || locked;
  }

  function updateControls(): void {
    const locked = saving || importTools.isOpen();
    const subpanelOpen = importTools.isOpen() || structureEditing();
    importTools.setDisabled(saving);
    importOpen.disabled = saving;
    matrixTools.setDisabled(saving || (visualBlocked && !matrixEditing));
    systemTools.setDisabled(saving || (visualBlocked && !systemEditing));
    const equationLocked = locked || structureEditing();
    advancedMathTools.setDisabled(equationLocked || visualBlocked);
    greekTools.setDisabled(equationLocked || visualBlocked);
    mathSymbolTools.setDisabled(equationLocked || visualBlocked);
    setSequenceTools.setDisabled(equationLocked || visualBlocked);
    quickOperators.hidden = activeSubject === 'elements';
    chemOperators.hidden = activeSubject !== 'elements';
    workspace.hidden = graphSelected || subpanelOpen;
    equationGraph.hidden = shouldHideEquationGraph() || Boolean(options.graphOnly) || (subpanelOpen && !equationGraphOpen);
    previous.hidden = next.hidden = !incomplete;
    inlineButton.disabled = displayButton.disabled = equationLocked;
    for (const control of [...structureGrid.querySelectorAll('button'), ...symbolGroup.querySelectorAll('button'), ...operatorButtons, previous, next, jumpEnd]) {
      control.disabled = equationLocked || visualBlocked;
    }
    source.readOnly = equationLocked;
    clear.disabled = equationLocked || visualBlocked;
    scienceTools.setDisabled(equationLocked, visualBlocked);
    plotTools.setDisabled(equationLocked);
    equationGraphToggle.disabled = equationLocked;
    cancel.disabled = language.disabled = saving;
    modeDisplaySelect.disabled = equationLocked;
    for (const tab of modeButtons.values()) tab.disabled = equationLocked;
    field.readOnly = equationLocked || visualBlocked;
    field.hidden = visualBlocked;
    const showFallbackAction = visualBlocked && mode === 'visual' && modeDisplay === 'visual' && !temporarySourceFallback;
    blockedContainer.hidden = !visualBlocked;
    blockedMessage.hidden = !visualBlocked;
    fallbackButton.hidden = !showFallbackAction;
    fallbackButton.disabled = equationLocked;
    fieldBox.dataset.blocked = String(visualBlocked);
    save.disabled = equationLocked || Boolean(sourceIssue) || (mode === 'visual' && unsupported) || (mode !== 'visual' && incomplete);
    save.textContent = saving ? '正在保存…' : unsupported && mode !== 'visual' ? '按源码保存' : options.editing ? '保存修改' : '插入公式';
    updateHistory();
  }

  function renderSourceState(): void {
    // Complex/long formulas need the full note width. A viewport media query
    // misses narrow inline panels beside the vault sidebar.
    const wideEquation = rawSource.length > 240 || /\\displaylines\s*\{|\\begin\s*\{\s*(?:gathered|aligned|align\*?|cases|[pbBvV]?matrix)\s*\}/.test(rawSource);
    root.dataset.wideEquation = String(wideEquation);
    sourceIssue = sourceGuard() ?? parserIssue;
    const visualIssue = sourceIssue ? null : formulaVisualBudgetIssue(rawSource);
    if (mode === 'hybrid') modeDescription.textContent = visualIssue
      ? '编辑 LaTeX 源码，保留你习惯的写法。'
      : wideEquation ? '较长或多行公式使用上下布局：上方源码与下方公式双向同步。'
        : '左侧源码与右侧公式双向同步，两侧都可以编辑。';
    // A large source was intentionally not loaded; errors on the previous
    // field value must never classify or overwrite that source.
    const errors = sourceIssue || visualIssue ? [] : field.errors;
    const syntaxErrors = errors.filter((error) => error.code !== 'unknown-command' && error.code !== 'unknown-environment');
    if (!sourceIssue && syntaxErrors.length > 0) sourceIssue = '源码尚未完整或存在语法问题，请检查后保存。';
    unsupported = !sourceIssue && (Boolean(visualIssue) || errors.length > 0 || markupUnsupported);
    incomplete = hasIncompleteSlots(rawSource);
    visualBlocked = Boolean(sourceIssue) || unsupported;
    const lockedVisualOnly = mode === 'visual' && modeDisplay === 'visual' && !temporarySourceFallback;
    if (sourceIssue) {
      blockedMessage.textContent = lockedVisualOnly
        ? '公式源码尚未完整，可临时用源码模式查看并修复。'
        : mode === 'visual' ? '公式源码尚未完整。请切换 LaTeX 或 Hybrid 模式继续编辑。' : '完成源码后，公式会自动显示在这里。';
    } else if (visualIssue) {
      blockedMessage.textContent = lockedVisualOnly
        ? '公式超过 4096 字符，可视化预览已暂停，可临时用源码模式查看。'
        : '可视化预览已暂停，可继续编辑并保存源码。';
    } else if (unsupported) {
      blockedMessage.textContent = lockedVisualOnly
        ? '当前可视化暂不支持此公式，源码完整保留，可临时用源码模式查看。'
        : '当前可视化引擎暂不支持这个公式。源码完整保留，可在 LaTeX 模式继续编辑。';
    }
    if (sourceIssue) showError(sourceIssue);
    else if (saveIssue) showError(saveIssue);
    else if (visualIssue) showError(lockedVisualOnly ? '公式超过 4096 字符；点击“临时用源码模式查看”可编辑或保存源码。' : visualIssue, true);
    else if (unsupported) showError(lockedVisualOnly
      ? '点击“临时用源码模式查看”可编辑或按源码保存。'
      : mode === 'visual' ? '请切换 LaTeX 或 Hybrid 模式查看源码。' : '仅源码保存不会修复未知命令。行内保存会把换行转换为空格；需要保留多行请选独立公式。', true);
    else if (incomplete && mode !== 'visual') showError('公式还有未填写的方框或参数，请补全后保存。');
    else if (!display && /[\r\n]/.test(rawSource)) showError('行内保存会把换行转换为空格；需要保留多行请选独立公式。', true);
    else showError('');
    updateControls();
    scienceTools.refreshCurrent();
    if (equationGraphOpen) plotTools.refreshCurrentEquation();
  }

  function syncFromSource(): void {
    rawSource = source.value;
    initialSourceUntouched = false;
    syncing = true;
    try { loadVisualSource(); lastVisualSerialized = field.getValue('latex'); }
    finally { syncing = false; }
    recordDraft();
    renderSourceState();
  }

  function syncFromVisual(): void {
    if (syncing || visualBlocked || destroyed) return;
    const serialized = field.getValue('latex');
    parserIssue = null;
    // Some focus/mode events do not change content. They must not normalize source.
    if (serialized !== lastVisualSerialized) {
      rawSource = initialSourceUntouched && serialized === initialSerialized && options.latex !== undefined
        ? options.latex : field.getValue('latex-expanded');
      source.value = rawSource;
      lastVisualSerialized = serialized;
      markupUnsupported = false;
      recordDraft();
    }
    renderSourceState();
  }

  function setMode(value: EditorMode, focus = false, synchronizeVisual = true): void {
    if (synchronizeVisual && mode !== 'latex' && !visualBlocked && !parserIssue) syncFromVisual();
    mode = value;
    root.dataset.mode = mode;
    sourcePane.hidden = mode === 'visual';
    visualPane.hidden = mode === 'latex';
    subjectTools.hidden = mode === 'latex' && !graphSelected;
    syncModeChrome();
    if (mode === 'latex') sourcePane.append(layout);
    else navigation.append(layout);
    workspace.setAttribute('aria-labelledby', `${instanceId}-tab-${mode}`);
    for (const [key, tab] of modeButtons) {
      tab.setAttribute('aria-selected', String(mode === key));
      tab.tabIndex = mode === key ? 0 : -1;
    }
    modeDescription.textContent = mode === 'visual' ? '直接编辑公式，用工具栏添加数学结构。' : mode === 'latex' ? '编辑 LaTeX 源码，保留你习惯的写法。' : '左侧源码与右侧公式双向同步，两侧都可以编辑。';
    canvasLabel.textContent = mode === 'hybrid' ? '可视化编辑' : '你的公式';
    renderSourceState();
    if (focus) {
      if (mode === 'latex' || (mode === 'hybrid' && visualBlocked)) source.focus();
      else if (visualBlocked) {
        if (!fallbackButton.hidden) fallbackButton.focus();
        else if (!modeTabs.hidden) modeButtons.get('latex')?.focus();
      } else field.focus();
    }
  }

  function applyModeDisplay(nextModeDisplay: ModeDisplay, focusAfterChange: boolean, notifyHost: boolean): void {
    if (destroyed) return;
    const changed = modeDisplay !== nextModeDisplay;
    modeDisplay = nextModeDisplay;
    if (modeDisplaySelect.value !== nextModeDisplay) modeDisplaySelect.value = nextModeDisplay;
    if (changed || notifyHost) temporarySourceFallback = false;
    const targetMode: EditorMode = nextModeDisplay === 'all'
      ? (preferredMode === 'visual' && visualBlocked && mode !== 'visual' ? mode : preferredMode)
      : (temporarySourceFallback ? mode : nextModeDisplay);
    syncModeChrome();
    if (mode !== targetMode) setMode(targetMode, focusAfterChange);
    else {
      renderSourceState();
      if (focusAfterChange && !graphSelected) {
        if (mode === 'latex' || (mode === 'hybrid' && visualBlocked)) source.focus();
        else if (visualBlocked && !fallbackButton.hidden) fallbackButton.focus();
        else if (!visualBlocked) field.focus();
      }
    }
    if (notifyHost) void options.onModeDisplayChange?.(nextModeDisplay);
  }

  async function saveEquation(): Promise<void> {
    if (saving || destroyed || importTools.isOpen() || structureEditing()) return;
    // Test callers may set the MathLive value directly, without its input event.
    if (mode === 'visual' && !visualBlocked) syncFromVisual();
    if (sourceIssue || (mode === 'visual' && unsupported)) {
      renderSourceState();
      return;
    }
    if (!rawSource.trim()) {
      const preparedScience = scienceTools.getPreparedLatex().trim();
      if (preparedScience) {
        rawSource = preparedScience;
        source.value = rawSource;
        loadVisualSource();
        lastVisualSerialized = field.getValue('latex');
        initialSourceUntouched = false;
        recordDraft();
        renderSourceState();
        if (sourceIssue || (mode === 'visual' && unsupported)) return;
      } else {
        showError('请先输入一个公式，或点击上方结构开始。');
        if (mode === 'latex') source.focus();
        else field.focus();
        return;
      }
    }
    if (hasIncompleteSlots(rawSource)) {
      showError('还有方框没有填写，请补全后再保存。');
      if (mode === 'latex') source.focus();
      else if (!visualBlocked) {
        if (rawSource.includes('\\placeholder')) {
          field.executeCommand('moveToMathfieldStart');
          field.executeCommand('moveToNextPlaceholder');
        }
        field.focus();
      }
      return;
    }
    saveIssue = null;
    saving = true;
    root.setAttribute('aria-busy', 'true');
    updateControls();
    try {
      await options.onSave(rawSource, display);
    } catch (error) {
      if (!destroyed) { saveIssue = error instanceof Error ? error.message : '保存失败，请重试。'; showError(saveIssue); }
    } finally {
      saving = false;
      if (!destroyed) {
        root.removeAttribute('aria-busy');
        updateControls();
      }
    }
  }

  const onInput = (): void => syncFromVisual();
  const onSourceInput = (): void => syncFromSource();
  const onSourceKeydown = (event: KeyboardEvent): void => {
    if (saving || source.readOnly || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const start = source.selectionStart ?? 0;
    const end = source.selectionEnd ?? start;
    const edit = computeSourceDelimiterEdit(source.value, start, end, event.key);
    if (!edit) return;
    event.preventDefault();
    source.value = edit.value;
    source.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    syncFromSource();
  };
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === '\\') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      insertNewline();
    }
  };
  const onRootKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (importTools.isOpen()) {
        event.preventDefault();
        event.stopPropagation();
        importTools.close();
        return;
      }
      if (matrixEditing) {
        event.preventDefault();
        event.stopPropagation();
        matrixTools.close();
        return;
      }
      if (systemEditing) {
        event.preventDefault();
        event.stopPropagation();
        systemTools.close();
        return;
      }
      const openDrawer = detailsDrawers.find(drawer => drawer.open);
      if (openDrawer) {
        event.preventDefault();
        event.stopPropagation();
        openDrawer.open = false;
        openDrawer.querySelector<HTMLElement>('summary')?.focus();
        return;
      }
      if (scienceTools.dismissElementDetails()) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!saving) {
        event.preventDefault();
        event.stopPropagation();
        options.onCancel();
      }
      return;
    }
    if (importTools.isOpen() || structureEditing()) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        if (importTools.isOpen()) importTools.tryApply();
        else if (matrixEditing) matrixTools.tryApply();
        else if (systemEditing) systemTools.tryApply();
      }
      return;
    }
    const equationTarget = event.target === source || event.composedPath().includes(field);
    if (equationTarget && event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'y') {
      event.preventDefault(); event.stopImmediatePropagation(); restoreHistory(1); return;
    }
    if (equationTarget && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault(); event.stopImmediatePropagation();
      restoreHistory(event.shiftKey ? 1 : -1); return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (graphSelected || equationGraphOpen) root.querySelector<HTMLButtonElement>('[data-action="plot-insert"]')?.click();
      else void saveEquation();
    }
  };
  const onContextmenu = (event: Event): void => event.preventDefault();
  const onBeforeInput = (event: Event): void => {
    const input = event as InputEvent;
    if (input.data === '\\' && (input.inputType === 'insertText' || input.inputType === 'insertCompositionText')) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const onPaste = (event: ClipboardEvent): void => {
    if (structureEditing()) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    const text = event.clipboardData?.getData('text/plain');
    if (text === undefined || text === '') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!saving) importTools.open(text);
  };
  const onSourcePaste = (event: ClipboardEvent): void => {
    if (structureEditing()) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    const text = event.clipboardData?.getData('text/plain');
    if (text === undefined || text === '' || saving) return;
    // A whole-source paste stages a single formula. Partial source edits keep the
    // normal textarea path and are validated without destructive serialization.
    if (!source.value || (source.selectionStart === 0 && source.selectionEnd === source.value.length)) {
      event.preventDefault(); event.stopImmediatePropagation(); importTools.open(text);
    }
  };
  const onMount = (): void => { configureMainField(); };
  const onModeChange = (): void => { if (field.mode === 'latex') field.mode = 'math'; };
  field.addEventListener('mount', onMount);
  field.addEventListener('input', onInput);
  field.addEventListener('undo-state-change', updateHistory);
  field.addEventListener('keydown', onKeydown, true);
  field.addEventListener('contextmenu', onContextmenu, true);
  field.addEventListener('beforeinput', onBeforeInput, true);
  field.addEventListener('paste', onPaste, true);
  field.addEventListener('mode-change', onModeChange);
  source.addEventListener('input', onSourceInput);
  source.addEventListener('keydown', onSourceKeydown);
  source.addEventListener('paste', onSourcePaste);
  root.addEventListener('keydown', onRootKeydown, true);
  setDisplay(display);
  setMode(mode);
  const localization = localizeEditor(root, options.language ?? 'system', options.systemLanguage);
  language.addEventListener('change', () => {
    if (!isLanguage(language.value)) return;
    const selected = language.value;
    localization.setLanguage(selected);
    void options.onLanguageChange?.(selected);
  });
  modeDisplaySelect.addEventListener('change', () => {
    if (!isModeDisplay(modeDisplaySelect.value)) return;
    applyModeDisplay(modeDisplaySelect.value, true, true);
  });
  if (options.formulaImportDraft?.open) importTools.open(options.formulaImportDraft.original);
  const focusTimer = window.setTimeout(() => {
    if (destroyed || options.compact || importTools.isOpen() || structureEditing()) return;
    if (graphSelected) {
      const kind = root.querySelector<HTMLSelectElement>('[data-testid="plot-kind"]')?.value;
      const focusId = kind === 'geometry' ? 'geometry-shape' : kind === 'complex' ? 'complex-points' : 'plot-mathfield';
      root.querySelector<HTMLElement>(`[data-testid="${focusId}"]`)?.focus(); return;
    }
    if (mode === 'latex' || (mode === 'hybrid' && visualBlocked)) source.focus();
    else if (visualBlocked) {
      if (!fallbackButton.hidden) fallbackButton.focus();
      else if (!modeTabs.hidden) modeButtons.get('latex')?.focus();
    } else field.focus();
  }, 30);

  return {
    field,
    getImportOriginal: () => importTools.getOriginal(),
    setLanguage: (nextLanguage: Language) => {
      if (destroyed) return;
      if (language.value !== nextLanguage) language.value = nextLanguage;
      localization.setLanguage(nextLanguage);
    },
    setModeDisplay: (nextModeDisplay: ModeDisplay) => {
      applyModeDisplay(nextModeDisplay, false, false);
    },
    setPreferredMode: (nextPreferredMode: EditorMode) => {
      if (destroyed) return;
      preferredMode = nextPreferredMode;
      if (modeDisplay === 'all' && mode !== nextPreferredMode && !(nextPreferredMode === 'visual' && visualBlocked)) {
        setMode(nextPreferredMode, false);
      }
    },
    getDraft: () => {
      // MathLive dispatches input on the next task. Flush before a viewport
      // unmount so the final physical keystroke is included in the draft.
      if (mode !== 'latex' && !visualBlocked) syncFromVisual();
      return {
        latex: rawSource,
        display,
        mode,
        ...(temporarySourceFallback ? { temporarySourceFallback: true } : {}),
        formulaImport: importTools.getDraft(),
        matrix: matrixTools.getDraft(),
        system: systemTools.getDraft(),
        science: scienceTools.getDraft(),
        plot: plotTools.getDraft(),
      };
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      importTools.destroy();
      matrixTools.destroy();
      systemTools.destroy();
      setSequenceTools.destroy();
      advancedMathTools.destroy();
      greekTools.destroy();
      mathSymbolTools.destroy();
      localization.destroy();
      scienceTools.destroy();
      plotTools.destroy();
      window.clearTimeout(focusTimer);
      field.removeEventListener('mount', onMount);
      field.removeEventListener('input', onInput);
      field.removeEventListener('undo-state-change', updateHistory);
      field.removeEventListener('keydown', onKeydown, true);
      field.removeEventListener('contextmenu', onContextmenu, true);
      field.removeEventListener('beforeinput', onBeforeInput, true);
      field.removeEventListener('paste', onPaste, true);
      field.removeEventListener('mode-change', onModeChange);
      source.removeEventListener('input', onSourceInput);
      source.removeEventListener('keydown', onSourceKeydown);
      source.removeEventListener('paste', onSourcePaste);
      root.removeEventListener('keydown', onRootKeydown, true);
      root.remove();
    },
  };
}
