/** Tutor modes (SPEC §4). Client-safe. */
export const TUTOR_MODES = ['ask', 'explain-differently', 'explain-my-mistake', 'quiz-me', 'eli5'] as const
export type TutorMode = (typeof TUTOR_MODES)[number]
