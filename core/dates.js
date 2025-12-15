export function addDays(base, n) {
  const d = new Date(base);
  d.setDate(d.getDate() + Number(n || 0));
  return d;
}
