import { CAMPUS } from './campus-data.js';
export { CAMPUS };

export function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], [bx, by] = points[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
export function segmentDistance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy || 1)));
  return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
export function nearBuilding(x, y, padding = 0) {
  return CAMPUS.buildings.some(b => {
    if (x < b.x-padding || x > b.x+b.w+padding || y < b.y-padding || y > b.y+b.d+padding) return false;
    return insidePolygon(x,y,b.points) || b.points.some((p,i) => segmentDistance(x,y,p,b.points[(i+1)%b.points.length]) <= padding);
  });
}
export function nearCampusPath(x, y, padding) {
  return CAMPUS.paths.some(path => path.points.some((p,i) => i>0 && segmentDistance(x,y,path.points[i-1],p)<padding));
}
