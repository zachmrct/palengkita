/** Stored as the profile's max_minutes; larger than any recipe, so nothing is filtered out by time. */
export const ANY_TIME = 999;

export const TIME_OPTIONS = [
  { label: '20 minutes', value: 20 },
  { label: '30 minutes', value: 30 },
  { label: 'Up to 1 hour', value: 60 },
  { label: 'Up to 2 hours', value: 120 },
  { label: 'Any time', value: ANY_TIME },
];
