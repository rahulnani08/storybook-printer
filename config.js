// How the family printer (HP Smart Tank 589) turns paper on the second pass.
// Every phone and laptop starts from this, so nobody has to redo the printer test.
// A device that runs the test itself keeps its own answers in localStorage instead.
// Update this after a test on the real printer (see README "Printer setup").
export const BAKED_PROFILE = Object.freeze({
  printer: 'HP Smart Tank 589',
  tested: true,
  testedOn: '2026-12-13', // Let's Count Legs, 2 sheets: backs on the right sheets, upright (code NSD)
  backsReversed: false,
  backsUpsideDown: false,
  backFace: 'down',
});
