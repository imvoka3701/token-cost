'use strict';

module.exports = {
  ...require('./storage'),
  ...require('./pricing'),
  ...require('./scanner'),
  ...require('./quota'),
  ...require('./autopilot'),
  ...require('./optimizer'),
  ...require('./pet')
};
