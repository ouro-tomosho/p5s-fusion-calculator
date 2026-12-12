import data from '../data/skills-cn.json';

export interface Skill {
  readonly name: string;
  readonly element: string;
  readonly desc: string;
  readonly owners: readonly string[];
}

const RAW = data as { elements: readonly string[]; skills: readonly Skill[] };

export const SKILLS: readonly Skill[] = RAW.skills;

/** 属性筛选项，顺序与图鉴一致。 */
export const ELEMENT_ORDER: readonly string[] = RAW.elements;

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
      skill.desc.toLocaleLowerCase().includes(term) ||
      skill.owners.some((owner) => owner.toLocaleLowerCase().includes(term))
    );
  });
}
