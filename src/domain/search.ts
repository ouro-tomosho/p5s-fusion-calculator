import type { Compendium } from './compendium';
import type { PathQuery, PathResult, Recipe, Relaxation, Step } from './types';

export const MAX_WAYPOINTS = 8;

export interface FusionGraph {
  readonly compendium: Compendium;
  readonly recipes: readonly Recipe[];
  readonly byIngredient: ReadonlyMap<string, readonly Recipe[]>;
}

export function buildGraph(compendium: Compendium, recipes: readonly Recipe[]): FusionGraph {
  const byIngredient = new Map<string, Recipe[]>();
  for (const recipe of recipes) {
    for (const ingredient of new Set(recipe.ingredients)) {
      const list = byIngredient.get(ingredient);
      if (list) {
        list.push(recipe);
      } else {
        byIngredient.set(ingredient, [recipe]);
      }
    }
  }
  return { compendium, recipes, byIngredient };
}

class MinHeap {
  private readonly items: { cost: number; value: string }[] = [];

  get size(): number {
    return this.items.length;
  }

  push(cost: number, value: string): void {
    const items = this.items;
    items.push({ cost, value });
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent]!.cost <= items[index]!.cost) break;
      [items[parent], items[index]] = [items[index]!, items[parent]!];
      index = parent;
    }
  }

  pop(): { cost: number; value: string } {
    const items = this.items;
    const top = items[0]!;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < items.length && items[left]!.cost < items[smallest]!.cost) smallest = left;
        if (right < items.length && items[right]!.cost < items[smallest]!.cost) smallest = right;
        if (smallest === index) break;
        [items[index], items[smallest]] = [items[smallest]!, items[index]!];
        index = smallest;
      }
    }
    return top;
  }
}

interface Solution {
  readonly steps: Step[];
  readonly totalCost: number;
}

interface ParentEntry {
  readonly previous: string | null;
  readonly recipe: Recipe;
  readonly carried: string | null;
}

const SEPARATOR = '\u0000';

function priceOf(compendium: Compendium, name: string): number {
  return compendium.personas.get(name)?.price ?? 0;
}

function search(
  start: string,
  target: string,
  waypoints: readonly string[],
  graph: FusionGraph,
  twoBodyOnly: boolean,
): Solution | null {
  const { compendium, byIngredient } = graph;
  const allowed = (recipe: Recipe): boolean => !twoBodyOnly || recipe.ingredients.length <= 2;

  const bits = new Map<string, number>();
  waypoints.forEach((name, index) => bits.set(name, 1 << index));
  const fullMask = (1 << waypoints.length) - 1;

  const maskOf = (ingredients: readonly string[], base = 0): number => {
    let mask = base;
    for (const ingredient of ingredients) mask |= bits.get(ingredient) ?? 0;
    return mask;
  };
  const keyOf = (product: string, mask: number): string => `${product}${SEPARATOR}${mask}`;

  const dist = new Map<string, number>();
  const parents = new Map<string, ParentEntry>();
  const heap = new MinHeap();

  const costOf = (ingredients: readonly string[]): number =>
    ingredients.reduce((sum, ingredient) => sum + priceOf(compendium, ingredient), 0);

  // 第一步必须消耗起点；此时没有任何沿链传递的产物，所有素材都计价。
  for (const recipe of byIngredient.get(start) ?? []) {
    if (!allowed(recipe)) continue;
    const cost = costOf(recipe.ingredients);
    const key = keyOf(recipe.result, maskOf(recipe.ingredients));
    if (cost < (dist.get(key) ?? Number.POSITIVE_INFINITY)) {
      dist.set(key, cost);
      parents.set(key, { previous: null, recipe, carried: null });
      heap.push(cost, key);
    }
  }

  while (heap.size > 0) {
    const { cost, value: key } = heap.pop();
    if (cost > (dist.get(key) ?? Number.POSITIVE_INFINITY)) continue;

    const separatorAt = key.lastIndexOf(SEPARATOR);
    const product = key.slice(0, separatorAt);
    const mask = Number(key.slice(separatorAt + 1));

    if (product === target && mask === fullMask) {
      return reconstruct(key, parents, compendium);
    }

    for (const recipe of byIngredient.get(product) ?? []) {
      if (!allowed(recipe)) continue;
      const nextCost = cost + costOf(recipe.ingredients) - priceOf(compendium, product);
      const nextKey = keyOf(recipe.result, maskOf(recipe.ingredients, mask));
      if (nextCost < (dist.get(nextKey) ?? Number.POSITIVE_INFINITY)) {
        dist.set(nextKey, nextCost);
        parents.set(nextKey, { previous: key, recipe, carried: product });
        heap.push(nextCost, nextKey);
      }
    }
  }

  return null;
}

function reconstruct(
  goalKey: string,
  parents: ReadonlyMap<string, ParentEntry>,
  compendium: Compendium,
): Solution {
  const chain: ParentEntry[] = [];
  let key: string | null = goalKey;
  while (key !== null) {
    const entry = parents.get(key);
    if (!entry) break;
    chain.push(entry);
    key = entry.previous;
  }
  chain.reverse();

  const steps: Step[] = [];
  let totalCost = 0;
  for (const entry of chain) {
    const cost =
      entry.recipe.ingredients.reduce((sum, ingredient) => sum + priceOf(compendium, ingredient), 0) -
      (entry.carried === null ? 0 : priceOf(compendium, entry.carried));
    totalCost += cost;
    steps.push({
      ingredients: entry.recipe.ingredients,
      carried: entry.carried,
      product: entry.recipe.result,
      rule: entry.recipe.rule,
      cost,
      ...(entry.recipe.minLevels ? { minLevels: entry.recipe.minLevels } : {}),
    });
  }
  return { steps, totalCost };
}

export function findPath(query: PathQuery, graph: FusionGraph): PathResult {
  const { compendium } = graph;
  const waypoints = [...new Set(query.waypoints ?? [])];

  if (waypoints.length > MAX_WAYPOINTS) {
    return { kind: 'invalid', message: `途径点最多 ${MAX_WAYPOINTS} 个` };
  }

  for (const name of [query.start, query.target, ...waypoints]) {
    const persona = compendium.personas.get(name);
    if (!persona) return { kind: 'invalid', message: `未知面具：${name}` };
    if (persona.kind === 'treasure' || persona.kind === 'party') {
      return { kind: 'invalid', message: `${name} 是不可参与的面具（宝魔或同伴面具）` };
    }
  }

  // 终点本身就是路径的最后产物，因此把终点列为途径点时视为已经满足。
  const required = waypoints.filter((name) => name !== query.target);

  const twoBodyOnly = query.twoBodyOnly ?? false;
  const solution = search(query.start, query.target, required, graph, twoBodyOnly);
  if (solution) {
    return { kind: 'path', steps: solution.steps, totalCost: solution.totalCost };
  }

  const relaxations: Relaxation[] = [];
  for (const waypoint of required) {
    const relaxed = search(
      query.start,
      query.target,
      required.filter((name) => name !== waypoint),
      graph,
      twoBodyOnly,
    );
    if (relaxed) {
      relaxations.push({ waypoint, steps: relaxed.steps, totalCost: relaxed.totalCost });
    }
  }
  relaxations.sort((a, b) => a.totalCost - b.totalCost);

  return {
    kind: 'no-solution',
    message:
      required.length === 0
        ? '无解：从该起点出发无法合出该终点。'
        : '无解：无法在满足全部途径点的前提下合出终点。',
    relaxations,
  };
}
