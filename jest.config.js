module.exports = {
  setupFilesAfterEnv: ['jest-extended/all'],
  transform: {
    '^.+\\.jsx?$': '@swc/jest',
  },
  testEnvironment: 'node',
  // Middy publishes import-only exports; resolve its entry points for SWC's CommonJS tests.
  moduleNameMapper: {
    '^(@middy/[^/]+)$': '<rootDir>/node_modules/$1/index.js',
  },
  transformIgnorePatterns: ['node_modules/(?!@faker-js/faker|@middy/)'],
};
