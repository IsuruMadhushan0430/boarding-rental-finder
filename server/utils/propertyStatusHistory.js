const MAX_PROPERTY_STATUS_HISTORY = 100;

const appendPropertyStatusHistory = (property, entry) => {
  const history = property.statusHistory || [];
  history.push(entry);
  property.statusHistory = history.slice(-MAX_PROPERTY_STATUS_HISTORY);
};

module.exports = {
  MAX_PROPERTY_STATUS_HISTORY,
  appendPropertyStatusHistory,
};
