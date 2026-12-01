import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      'out/**',
      'node_modules/**',
      'contracts/**',
      '.firecrawl/**',
      'next-env.d.ts',
    ],
  },
  ...nextCoreWebVitals,
  {
    // These rules ship as errors in eslint-config-next 16 and flag existing
    // effects, ref mirrors, and Math.random animation seeds. Keep the current
    // behavior; do not rewrite those call sites in this upgrade.
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/purity': 'off',
    },
  },
]

export default eslintConfig
