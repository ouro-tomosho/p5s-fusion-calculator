import compConfig from '../data/comp-config.json';
import { findPath, MAX_WAYPOINTS, type FusionGraph } from '../domain/search';
import { arcanaName, personaName } from '../domain/names';
import { ELEMENT_ORDER, filterSkills, SKILLS, type Skill } from '../domain/skills';
import type { Persona, PathResult, Step } from '../domain/types';

const RULE_LABELS: Readonly<Record<string, string>> = {
  'same-arcana': '同族融合',
  pair: 'pair 配方',
  down: 'down 配方',
  special: '特殊配方',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const yen = (value: number): string => value.toLocaleString('zh-CN');

function orderedPool(graph: FusionGraph): Persona[] {
  const order = compConfig.races as string[];
  const rank = new Map(order.map((race, index) => [race, index]));
  return [...graph.compendium.pool].sort((a, b) => {
    const byArcana = (rank.get(a.arcana) ?? 999) - (rank.get(b.arcana) ?? 999);
    if (byArcana !== 0) return byArcana;
    return a.level - b.level;
  });
}

function buildPersonaSelect(personas: readonly Persona[]): HTMLSelectElement {
  const select = el('select', 'persona-select');
  select.append(new Option('— 请选择 —', ''));

  const groups = new Map<string, Persona[]>();
  for (const persona of personas) {
    const list = groups.get(persona.arcana);
    if (list) {
      list.push(persona);
    } else {
      groups.set(persona.arcana, [persona]);
    }
  }

  for (const [arcana, members] of groups) {
    const group = document.createElement('optgroup');
    group.label = arcanaName(arcana);
    for (const member of members) {
      const option = new Option(`${personaName(member.name)} · Lv${member.level}`, member.name);
      option.title = member.name;
      group.append(option);
    }
    select.append(group);
  }
  return select;
}

function renderSteps(steps: readonly Step[]): HTMLElement {
  const list = el('ol', 'steps');
  steps.forEach((step, index) => {
    const item = el('li', 'step');

    const head = el('div', 'step-head');
    head.append(el('span', 'step-index', `第 ${index + 1} 步`));
    head.append(el('span', 'rule', RULE_LABELS[step.rule] ?? step.rule));
    head.append(el('span', 'step-cost', `花费 ${yen(step.cost)}`));
    item.append(head);

    const line = el('div', 'step-line');
    step.ingredients.forEach((ingredient, position) => {
      if (position > 0) line.append(el('span', 'plus', ' + '));
      const chip = el('span', 'ingredient');
      chip.append(el('span', 'name', personaName(ingredient)));
      if (ingredient === step.carried) {
        chip.append(el('span', 'tag carried', '上一步产物'));
      } else {
        chip.append(el('span', 'tag', '购买'));
      }
      const minLevel = step.minLevels?.[ingredient];
      if (minLevel !== undefined) {
        chip.append(el('span', 'tag level', `需 Lv≥${minLevel}`));
      }
      line.append(chip);
    });
    line.append(el('span', 'arrow', ' → '));
    line.append(el('span', 'product', personaName(step.product)));
    item.append(line);

    list.append(item);
  });
  return list;
}

function renderResult(
  container: HTMLElement,
  result: PathResult,
  onUseRelaxation: (waypoint: string) => void,
): void {
  container.textContent = '';

  if (result.kind === 'invalid') {
    const box = el('div', 'card warning');
    box.append(el('p', undefined, result.message));
    container.append(box);
    return;
  }

  if (result.kind === 'no-solution') {
    const box = el('div', 'card warning');
    box.append(el('h2', undefined, '无解'));
    box.append(el('p', undefined, result.message));

    if (result.relaxations.length > 0) {
      box.append(el('p', 'hint', '以下做法可以走通：'));
      const list = el('ul', 'relaxations');
      for (const relaxation of result.relaxations) {
        const item = el('li');
        const text = el(
          'span',
          undefined,
          `去掉途径点「${personaName(relaxation.waypoint)}」后可行 —— ${relaxation.steps.length} 步，总花费 ${yen(relaxation.totalCost)}`,
        );
        const button = el('button', 'link', '改用这个方案');
        button.addEventListener('click', () => onUseRelaxation(relaxation.waypoint));
        item.append(text, button);
        list.append(item);
      }
      box.append(list);
    }
    container.append(box);
    return;
  }

  const box = el('div', 'card');
  const summary = el('div', 'summary');
  summary.append(el('span', 'total', `总花费 ${yen(result.totalCost)}`));
  summary.append(el('span', 'steps-count', `${result.steps.length} 步`));
  box.append(summary);
  box.append(renderSteps(result.steps));
  container.append(box);
}

function renderSkillTable(container: HTMLElement, skills: readonly Skill[]): void {
  container.textContent = '';
  const table = el('table', 'skill-table');

  const head = el('thead');
  const headRow = el('tr');
  for (const label of ['技能名', '属性', '介绍', '隶属']) {
    headRow.append(el('th', undefined, label));
  }
  head.append(headRow);
  table.append(head);

  const body = el('tbody');
  for (const skill of skills) {
    const row = el('tr');
    row.append(el('td', 'skill-name', skill.name));
    row.append(el('td', 'skill-element', skill.element));
    row.append(el('td', 'skill-desc', skill.desc));
    row.append(el('td', 'skill-owners', skill.owners.length > 0 ? skill.owners.join('、') : '—'));
    body.append(row);
  }
  table.append(body);

  if (skills.length === 0) {
    container.append(el('p', 'hint', '没有匹配的技能。'));
    return;
  }
  container.append(table);
}

export function mountApp(root: HTMLElement, graph: FusionGraph): void {
  const personas = orderedPool(graph);

  root.textContent = '';
  const header = el('header', 'app-header');
  header.append(el('h1', undefined, 'P5S 融合路径计算器'));
  header.append(
    el(
      'p',
      'subtitle',
      '选择起点、终点与最多 8 个途径点，算出最省钱的一条融合路径。融合数据来自 megaten-fusion-tool（Unlicense），面具与技能中文名来自 bilibili 女神转生 WIKI。',
    ),
  );
  root.append(header);

  const tabs = el('nav', 'tabs');
  const pathTab = el('button', 'tab active', '路径计算');
  const skillsTab = el('button', 'tab', '技能表');
  tabs.append(pathTab, skillsTab);
  root.append(tabs);

  // ---------- 路径计算 ----------
  const pathPanel = el('section', 'panel');

  const form = el('div', 'card form');
  const startSelect = buildPersonaSelect(personas);
  const targetSelect = buildPersonaSelect(personas);
  const waypointSelect = buildPersonaSelect(personas);

  const chips = el('div', 'chips');
  const waypointHint = el('p', 'hint', `最多 ${MAX_WAYPOINTS} 个途径点，顺序不限。`);

  const field = (labelText: string, control: HTMLElement): HTMLElement => {
    const wrapper = el('label', 'field');
    wrapper.append(el('span', 'field-label', labelText), control);
    return wrapper;
  };

  form.append(field('起点', startSelect), field('终点', targetSelect));
  form.append(field('添加途径点', waypointSelect));

  const actions = el('div', 'actions');
  const addButton = el('button', 'secondary', '添加途径点');
  const computeButton = el('button', 'primary', '计算路径');
  const clearButton = el('button', 'secondary', '清空');
  actions.append(addButton, computeButton, clearButton);
  form.append(actions, chips, waypointHint);

  const resultContainer = el('div', 'result');
  pathPanel.append(form, resultContainer);

  // ---------- 技能表 ----------
  const skillsPanel = el('section', 'panel hidden');
  const skillControls = el('div', 'card form');
  const searchInput = el('input', 'search');
  searchInput.type = 'search';
  searchInput.placeholder = '搜索技能名、介绍或隶属';

  const elementSelect = el('select');
  elementSelect.append(new Option('全部属性', 'all'));
  for (const element of ELEMENT_ORDER) {
    elementSelect.append(new Option(element, element));
  }

  const sortSelect = el('select');
  sortSelect.append(new Option('按技能名排序', 'name'));
  sortSelect.append(new Option('按属性排序', 'element'));

  skillControls.append(field('搜索', searchInput), field('元素', elementSelect), field('排序', sortSelect));
  const skillTableContainer = el('div', 'card');
  skillsPanel.append(skillControls, skillTableContainer);

  root.append(pathPanel, skillsPanel);

  const state = { waypoints: [] as string[] };

  const renderChips = (): void => {
    chips.textContent = '';
    if (state.waypoints.length === 0) {
      chips.append(el('span', 'hint', '尚未添加途径点。'));
      return;
    }
    for (const waypoint of state.waypoints) {
      const chip = el('span', 'chip');
      chip.append(el('span', undefined, personaName(waypoint)));
      const remove = el('button', 'chip-remove', '×');
      remove.addEventListener('click', () => {
        state.waypoints = state.waypoints.filter((name) => name !== waypoint);
        renderChips();
      });
      chip.append(remove);
      chips.append(chip);
    }
  };

  const renderSkills = (): void => {
    const filtered = filterSkills(SKILLS, {
      term: searchInput.value,
      element: elementSelect.value,
    });
    const sorted = [...filtered];
    const mode = sortSelect.value;
    if (mode === 'element') {
      sorted.sort(
        (a, b) =>
          ELEMENT_ORDER.indexOf(a.element) - ELEMENT_ORDER.indexOf(b.element) ||
          a.name.localeCompare(b.name, 'zh-Hans-CN'),
      );
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    }
    renderSkillTable(skillTableContainer, sorted);
  };

  const compute = (): void => {
    const start = startSelect.value;
    const target = targetSelect.value;
    if (!start || !target) {
      renderResult(resultContainer, { kind: 'invalid', message: '请先选择起点与终点。' }, () => {});
      return;
    }
    const result = findPath({ start, target, waypoints: state.waypoints }, graph);
    renderResult(resultContainer, result, (waypoint) => {
      state.waypoints = state.waypoints.filter((name) => name !== waypoint);
      renderChips();
      compute();
    });
  };

  addButton.addEventListener('click', () => {
    const value = waypointSelect.value;
    if (!value) return;
    if (state.waypoints.includes(value)) {
      waypointSelect.value = '';
      return;
    }
    if (state.waypoints.length >= MAX_WAYPOINTS) {
      waypointHint.textContent = `途径点最多 ${MAX_WAYPOINTS} 个。`;
      return;
    }
    state.waypoints = [...state.waypoints, value];
    waypointSelect.value = '';
    waypointHint.textContent = `最多 ${MAX_WAYPOINTS} 个途径点，顺序不限。`;
    renderChips();
  });

  computeButton.addEventListener('click', compute);

  clearButton.addEventListener('click', () => {
    state.waypoints = [];
    startSelect.value = '';
    targetSelect.value = '';
    waypointSelect.value = '';
    resultContainer.textContent = '';
    renderChips();
  });

  searchInput.addEventListener('input', renderSkills);
  elementSelect.addEventListener('change', renderSkills);
  sortSelect.addEventListener('change', renderSkills);

  const switchTab = (which: 'path' | 'skills'): void => {
    const showingPath = which === 'path';
    pathPanel.classList.toggle('hidden', !showingPath);
    skillsPanel.classList.toggle('hidden', showingPath);
    pathTab.classList.toggle('active', showingPath);
    skillsTab.classList.toggle('active', !showingPath);
  };
  pathTab.addEventListener('click', () => switchTab('path'));
  skillsTab.addEventListener('click', () => switchTab('skills'));

  renderChips();
  renderSkills();
}
