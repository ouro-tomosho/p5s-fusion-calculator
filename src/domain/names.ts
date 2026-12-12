import data from '../data/personas-cn.json';

interface PersonaCn {
  readonly name: string;
}

const PERSONAS = (data as { personas: Record<string, PersonaCn> }).personas;
const ARCANAS = (data as { arcanas: Record<string, string> }).arcanas;

/** 面具的界面显示名。数据键仍是英文，界面统一显示图鉴里的中文名。 */
export function personaName(english: string): string {
  return PERSONAS[english]?.name ?? english;
}

/** 阿尔卡纳的界面显示名。 */
export function arcanaName(english: string): string {
  return ARCANAS[english] ?? english;
}
