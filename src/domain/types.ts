export type PersonaKind = 'normal' | 'special' | 'treasure' | 'party';

export type RuleKind = 'same-arcana' | 'pair' | 'down' | 'special';

export interface Persona {
  readonly name: string;
  readonly arcana: string;
  readonly level: number;
  readonly price: number;
  readonly kind: PersonaKind;
}

export interface Recipe {
  readonly result: string;
  readonly ingredients: readonly string[];
  readonly rule: RuleKind;
  readonly minLevels?: Readonly<Record<string, number>>;
}

export interface Step {
  readonly ingredients: readonly string[];
  readonly carried: string | null;
  readonly product: string;
  readonly rule: RuleKind;
  readonly cost: number;
  readonly minLevels?: Readonly<Record<string, number>>;
}

export interface PathQuery {
  readonly start: string;
  readonly target: string;
  readonly waypoints?: readonly string[];
  /** 只允许使用恰好两个素材的配方，排除三体及以上的 pair / 特殊配方。 */
  readonly twoBodyOnly?: boolean;
}

export interface Relaxation {
  readonly waypoint: string;
  readonly steps: readonly Step[];
  readonly totalCost: number;
}

export type PathResult =
  | { readonly kind: 'path'; readonly steps: readonly Step[]; readonly totalCost: number }
  | {
      readonly kind: 'no-solution';
      readonly message: string;
      readonly relaxations: readonly Relaxation[];
    }
  | { readonly kind: 'invalid'; readonly message: string };
