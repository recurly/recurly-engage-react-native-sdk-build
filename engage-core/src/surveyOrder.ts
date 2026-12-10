// Survey option-order randomization (AIENG-30): per-user Fisher-Yates order,
// cached in memory for the session (process lifetime on mobile). Positions are
// 1-based authored positions; the rendered order is reported back as
// survey_option_order ("5,3,2,4,1"). Only display order changes — the value
// reported on accept stays the authored option's.

export const SURVEY_RANDOMIZE_FLAG =
  'rf_retention_survey_randomize_option_order';

export const isSurveyRandomized = (
  actions?: Record<string, string | undefined> | null
): boolean => actions?.[SURVEY_RANDOMIZE_FLAG] === 'true';

export const shuffledPositions = (
  total: number,
  random: () => number = Math.random
): number[] => {
  const order = Array.from({ length: total }, (_, i) => i + 1);
  for (let i = total - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const current = order[i] as number;
    const target = order[j] as number;
    order[i] = target;
    order[j] = current;
  }
  return order;
};

export const buildOrderString = (order: number[]): string => order.join(',');

// The in-memory cache only ever holds permutations produced by
// shuffledPositions, so a length check is all the validation a read-back
// needs (unlike brig/Roku, where storage is external and corrupt data is
// reachable).
const parseOrder = (
  value: number[] | undefined,
  total: number
): number[] | null => (value && value.length === total ? value : null);

export interface SurveyOrderInput {
  pathId: string;
  userId?: string;
  optionsTotal: number;
}

export interface SurveyOrderTracker {
  /** Null when there is nothing meaningful to order (fewer than two options). */
  getRenderedOrder: (input: SurveyOrderInput) => number[] | null;
}

export const createSurveyOrderTracker = ({
  random = Math.random,
}: { random?: () => number } = {}): SurveyOrderTracker => {
  const cache = new Map<string, number[]>();

  return {
    getRenderedOrder: ({ pathId, userId, optionsTotal }) => {
      if (!(optionsTotal >= 2)) return null;
      const key = `survey_order_${pathId}_${userId || 'anon'}`;
      const cached = parseOrder(cache.get(key), optionsTotal);
      if (cached) return cached;
      const order = shuffledPositions(optionsTotal, random);
      cache.set(key, order);
      return order;
    },
  };
};
