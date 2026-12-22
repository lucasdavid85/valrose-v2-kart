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

// Decorative vegetation shared by the map and 3D view, not surveyed tree locations.
// Keep the full canopy inside the site and away from mapped paths and footprints.
export function createParkTrees() {
  let seed = 42;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const trees = [];
  for (let i = 0; i < 1500; i++) {
    const x = random() * CAMPUS.world.width, y = random() * CAMPUS.world.height;
    const radius = 10 + random() * 13;
    if (!insidePolygon(x, y, CAMPUS.boundary) ||
        CAMPUS.boundary.some((p, j) => segmentDistance(x, y, p, CAMPUS.boundary[(j + 1) % CAMPUS.boundary.length]) < radius) ||
        nearCampusPath(x, y, radius + 16) || nearBuilding(x, y, radius + 10) ||
        CAMPUS.water.some(pond => insidePolygon(x, y, pond.points) || pond.points.some((p, j) => segmentDistance(x, y, p, pond.points[(j + 1) % pond.points.length]) < radius)) ||
        trees.some(t => Math.hypot(t.x - x, t.y - y) < (t.radius + radius) * .85)) continue;
    trees.push({ x, y, radius });
  }
  return trees;
}
export const PARK_TREES = createParkTrees();
