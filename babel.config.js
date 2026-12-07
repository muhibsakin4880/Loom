module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Must be the last plugin in the list.
    plugins: ['react-native-reanimated/plugin'],
  };
};
