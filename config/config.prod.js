// `npm run serve` / `npm start` runs with _ENV=production; Elpis loads this file instead of
// config.local.js. Re-export local secrets so one config.local.js works for dev and start.

let userConfig = {};

try {
  userConfig = require('./config.local.js');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || !String(error.message).includes('config.local.js')) {
    throw error;
  }
}

module.exports = userConfig;