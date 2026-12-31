// Plain JS so Jest can read it without ts-node on any supported Node version

/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: { jsx: 'react-jsx', module: 'commonjs', esModuleInterop: true } }],
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/types/**', '!src/__tests__/**'],
  // Paths start with "frontend/", so SonarQube doesn't mix them up with the backend's
  coverageReporters: ['text-summary', ['lcov', { projectRoot: '..' }]],
};

export default config;
