module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    ['@babel/plugin-proposal-decorators', { legacy: true }], // WatermelonDB goes first
    'react-native-reanimated/plugin', // 🚨 THIS MUST BE THE ABSOLUTE LAST LINE
  ],
};