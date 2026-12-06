'use strict';

module.exports = {
  ...require('./storage'),
  ...require('./pricing'),
  ...require('./scanner'),
  ...require('./quota'),
  ...require('./optimizer'),
  ...require('./pet')
};
