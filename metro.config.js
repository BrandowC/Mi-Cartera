// Configuración para probar la app en el navegador (expo-sqlite usa WebAssembly en web).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');

// El servidor es un proyecto aparte: la app no debe empaquetarlo.
config.resolver.blockList = [].concat(config.resolver.blockList ?? [], /[\\/]servidor[\\/].*/);

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
