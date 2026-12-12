import downRecipes from '../data/down-recipes.json';
import pairRecipes from '../data/pair-recipes.json';
import specialRecipes from '../data/special-recipes.json';
import { isEligible, isEligibleName, type Compendium } from './compendium';
import type { Recipe } from './types';

type RecipeMap = Record<string, string[]>;

function parseSpecialIngredient(entry: string): { name: string; minLevel: number } {
  const match = /^(.*\S)\s+(\d+)$/.exec(entry.trim());
  if (!match) throw new Error(`无法解析特殊配方素材：${entry}`);
  return { name: match[1]!.trim(), minLevel: Number(match[2]) };
}

export function buildRecipes(compendium: Compendium): Recipe[] {
  const recipes: Recipe[] = [];
  const seen = new Set<string>();

  const add = (recipe: Recipe): void => {
    const key = `${recipe.rule}|${recipe.result}|${[...recipe.ingredients].sort().join('+')}`;
    if (seen.has(key)) return;
    seen.add(key);
    recipes.push(recipe);
  };

  // 同族融合：结果为较低素材的下一档，素材是「结果之上一档」与「任意更高一档」。
  for (const members of compendium.byArcana.values()) {
    const eligible = members.filter(isEligible);
    for (let index = 0; index + 1 < eligible.length; index += 1) {
      const result = eligible[index]!;
      const next = eligible[index + 1]!;
      for (let upper = index + 2; upper < eligible.length; upper += 1) {
        add({
          result: result.name,
          ingredients: [next.name, eligible[upper]!.name],
          rule: 'same-arcana',
        });
      }
    }
  }

  // down 配方：一个指定的跨族素材，加一个由同族规则补位的素材。
  for (const [result, ingredients] of Object.entries(downRecipes as RecipeMap)) {
    const persona = compendium.personas.get(result);
    if (!persona) continue;
    const siblings = (compendium.byArcana.get(persona.arcana) ?? []).filter(isEligible);
    const index = siblings.findIndex((candidate) => candidate.name === result);
    if (index < 0 || index + 1 >= siblings.length) continue;
    add({ result, ingredients: [ingredients[0]!, siblings[index + 1]!.name], rule: 'down' });
  }

  // pair 配方：固定表中的 2 体与 3 体跨阿尔卡纳配方。
  for (const [result, list] of Object.entries(pairRecipes as RecipeMap)) {
    for (const raw of list) {
      add({ result, ingredients: raw.split(' x '), rule: 'pair' });
    }
  }

  // 特殊配方：固定 2~5 体，每个素材带最低等级。
  for (const [result, list] of Object.entries(specialRecipes as RecipeMap)) {
    const parsed = list.map(parseSpecialIngredient);
    add({
      result,
      ingredients: parsed.map((entry) => entry.name),
      rule: 'special',
      minLevels: Object.fromEntries(parsed.map((entry) => [entry.name, entry.minLevel])),
    });
  }

  return recipes.filter(
    (recipe) =>
      isEligibleName(compendium, recipe.result) &&
      recipe.ingredients.every((ingredient) => isEligibleName(compendium, ingredient)),
  );
}
