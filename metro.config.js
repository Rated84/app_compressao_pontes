const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const defaultConfig = getDefaultConfig(__dirname);

// Aplica nativewind no defaultConfig
module.exports = withNativeWind(defaultConfig, { input: './app/global.css' });
