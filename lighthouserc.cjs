// Lighthouse CI on the built app, at 1440 (desktop) or with LH_DEVICE=mobile at 390 wide.
const mobile = process.env.LH_DEVICE === 'mobile'

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run preview -- --port 4173 --strictPort',
      startServerReadyPattern: '4173',
      url: ['http://localhost:4173/'],
      numberOfRuns: 3,
      settings: mobile
        ? {
            screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2 },
            onlyCategories: ['performance'],
          }
        : {
            preset: 'desktop',
            screenEmulation: { mobile: false, width: 1440, height: 900 },
            onlyCategories: ['performance'],
          },
    },
    assert: { assertions: { 'categories:performance': ['error', { minScore: 0.9 }] } },
    upload: { target: 'filesystem', outputDir: '.lighthouseci/report' },
  },
}
