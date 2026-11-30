module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // react-native-reanimated's plugin must be listed last — see its docs.
    plugins: ['react-native-reanimated/plugin'],
  };
};
