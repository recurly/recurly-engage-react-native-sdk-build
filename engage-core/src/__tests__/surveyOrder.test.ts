import {
  SURVEY_RANDOMIZE_FLAG,
  buildOrderString,
  createSurveyOrderTracker,
  isSurveyRandomized,
  shuffledPositions,
} from '../surveyOrder';

describe('isSurveyRandomized', () => {
  it('is true only for the exact "true" flag value', () => {
    expect(isSurveyRandomized({ [SURVEY_RANDOMIZE_FLAG]: 'true' })).toBe(true);
    expect(isSurveyRandomized({ [SURVEY_RANDOMIZE_FLAG]: 'false' })).toBe(
      false
    );
    expect(isSurveyRandomized({ [SURVEY_RANDOMIZE_FLAG]: 'TRUE' })).toBe(false);
    expect(isSurveyRandomized({})).toBe(false);
    expect(isSurveyRandomized(undefined)).toBe(false);
  });
});

describe('shuffledPositions', () => {
  it('returns a permutation of 1..total', () => {
    const order = shuffledPositions(5);
    expect(order).toHaveLength(5);
    expect([...order].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it('produces every arrangement for the 2-position case', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      seen.add(shuffledPositions(2, Math.random).join(','));
    }
    expect([...seen].sort()).toEqual(['1,2', '2,1']);
  });
});

describe('buildOrderString', () => {
  it('joins authored positions with commas', () => {
    expect(buildOrderString([5, 3, 2, 4, 1])).toBe('5,3,2,4,1');
  });
});

describe('createSurveyOrderTracker', () => {
  const input = { pathId: 'p1', userId: 'u1', optionsTotal: 5 };

  it('returns null when there is nothing meaningful to order', () => {
    const tracker = createSurveyOrderTracker();
    expect(tracker.getRenderedOrder({ ...input, optionsTotal: 0 })).toBeNull();
    expect(tracker.getRenderedOrder({ ...input, optionsTotal: 1 })).toBeNull();
    expect(tracker.getRenderedOrder({ ...input, optionsTotal: -3 })).toBeNull();
  });

  it('uses the injected random and keeps the order for the session', () => {
    const tracker = createSurveyOrderTracker({ random: () => 0.999 }); // deterministic: identity order
    expect(tracker.getRenderedOrder(input)).toEqual([1, 2, 3, 4, 5]);
    expect(tracker.getRenderedOrder(input)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keys the order by user and path', () => {
    const tracker = createSurveyOrderTracker({ random: () => 0.999 });
    expect(tracker.getRenderedOrder(input)).toEqual([1, 2, 3, 4, 5]);
    // different user -> fresh shuffle, same RNG would yield the same array
    expect(tracker.getRenderedOrder({ ...input, userId: 'u2' })).toEqual([
      1, 2, 3, 4, 5,
    ]);
    // missing user falls back to the anon key
    expect(tracker.getRenderedOrder({ ...input, userId: undefined })).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it('regenerates when the cached order no longer matches optionsTotal', () => {
    const tracker = createSurveyOrderTracker({ random: () => 0.999 });
    tracker.getRenderedOrder(input);
    // merchant changed the survey from 5 to 3 options mid-session
    expect(tracker.getRenderedOrder({ ...input, optionsTotal: 3 })).toEqual([
      1, 2, 3,
    ]);
  });

  it('does not share state across tracker instances', () => {
    const first = createSurveyOrderTracker({ random: () => 0.999 });
    const second = createSurveyOrderTracker({ random: () => 0 }); // would yield [2,3,4,5,1]
    expect(first.getRenderedOrder(input)).toEqual([1, 2, 3, 4, 5]);
    expect(second.getRenderedOrder(input)).toEqual([2, 3, 4, 5, 1]);
  });
});
