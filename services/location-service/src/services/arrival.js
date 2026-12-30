const rad = Math.PI / 180;

function distance(a, b) {
  const [lon1, lat1] = a.coordinates;
  const [lon2, lat2] = b.coordinates;
  const h = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function arrived(previous, current, place) {
  if (!previous || previous.observedAt < place.revisedAt) return false;
  const gap = current.observedAt - previous.observedAt;
  return gap >= 5000 && gap <= 30000 && [previous, current].every(fix =>
    fix.accuracyM <= place.radiusM / 2 &&
    distance(fix.point, place.point) + fix.accuracyM <= place.radiusM
  );
}
