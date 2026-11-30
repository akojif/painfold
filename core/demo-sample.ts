// The two made-up sample files (data/sample/): the one people clean step by
// step, and the larger one behind the start page's demo report (v0.4, #205),
// so segments and trends have enough texts. Both come from
// scripts/generate-fake-data.ts with these row counts; a unit test checks the
// committed files against the generator, and that no evaluation script names
// the large one: it is never used to tune or evaluate anything.
export const SAMPLE_ROWS = 200
export const LARGE_SAMPLE_ROWS = 1000
