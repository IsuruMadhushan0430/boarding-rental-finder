const isTokenVersionCurrent = (decoded, user) =>
  (decoded.tokenVersion ?? 0) === user.authTokenVersion;

module.exports = { isTokenVersionCurrent };
