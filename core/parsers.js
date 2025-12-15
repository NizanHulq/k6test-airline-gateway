export function safeJson(res) {
  try { return res.json(); } catch (e) { return null; }
}

export function getGoList(availJson) {
  return availJson?.listItemGo || availJson?.go || [];
}

export function getBackList(availJson) {
  return availJson?.listItemBack || availJson?.back || [];
}

export function isEmptyGo(list) {
  return !Array.isArray(list) || list.length === 0;
}

export function isEmptyBack(list) {
  return !Array.isArray(list) || list.length === 0;
}
