import compConfig from '../data/comp-config.json';
import skillData from '../data/skill-data.json';

export interface Skill {
  readonly name: string;
  readonly element: string;
  readonly rank: number;
  readonly effect: string;
}

const RAW = skillData as unknown as Record<
  string,
  { element?: string; rank?: number; effect?: string }
>;

export const SKILLS: readonly Skill[] = Object.entries(RAW)
  .map(([name, raw]) => ({
    name,
    element: raw.element ?? 'pas',
    rank: raw.rank ?? 99,
    effect: raw.effect ?? '',
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const ELEMENT_ORDER: readonly string[] = [
  ...(compConfig.resistElems as string[]),
  ...(compConfig.skillElems as string[]),
];

export const ELEMENT_LABELS: Readonly<Record<string, string>> = {
  phy: '物理',
  gun: '铳击',
  fir: '火炎',
  ice: '冰冻',
  ele: '电击',
  win: '疾风',
  psy: '念动',
  nuk: '核热',
  lig: '祝福',
  dar: '咒怨',
  alm: '万能',
  ail: '异常',
  rec: '治疗',
  sup: '辅助',
  pas: '被动',
};

const SKILL_CARD_LOCATIONS = compConfig.skillCardRanks as string[];

export function skillCardLocation(rank: number): string {
  const location = SKILL_CARD_LOCATIONS[rank - 1];
  return location ? `技能卡：${location}` : '无技能卡';
}

export function elementLabel(element: string): string {
  return ELEMENT_LABELS[element] ?? element;
}

export interface SkillFilter {
  readonly term?: string;
  readonly element?: string;
}

export function filterSkills(skills: readonly Skill[], filter: SkillFilter): Skill[] {
  const term = filter.term?.trim().toLocaleLowerCase() ?? '';
  return skills.filter((skill) => {
    if (filter.element && filter.element !== 'all' && skill.element !== filter.element) return false;
    if (!term) return true;
    return (
      skill.name.toLocaleLowerCase().includes(term) ||
      skill.effect.toLocaleLowerCase().includes(term)
    );
  });
}
