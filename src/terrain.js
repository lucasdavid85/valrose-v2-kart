import { CAMPUS } from './campus-data.js';
import { ELEVATION } from './elevation-data.js';
export { ELEVATION };

/** North-up grid, using the same two triangles per cell as the rendered ground. */
export function elevationMeters(x,y) {
  const gx=Math.max(0,Math.min(ELEVATION.cols-1,x/ELEVATION.width*(ELEVATION.cols-1)));
  const gy=Math.max(0,Math.min(ELEVATION.rows-1,y/ELEVATION.height*(ELEVATION.rows-1)));
  const col=Math.min(ELEVATION.cols-2,Math.floor(gx)),row=Math.min(ELEVATION.rows-2,Math.floor(gy));
  const u=gx-col,v=gy-row,i=row*ELEVATION.cols+col;
  const a=ELEVATION.heights[i],b=ELEVATION.heights[i+1],c=ELEVATION.heights[i+ELEVATION.cols],d=ELEVATION.heights[i+ELEVATION.cols+1];
  return u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function terrainHeight(x,y) {
  return (elevationMeters(x,y)-ELEVATION.referenceMeters)*CAMPUS.source.unitsPerMeter;
}
export function terrainGradient(x,y) {
  return {x:(terrainHeight(x+3,y)-terrainHeight(x-3,y))/6,y:(terrainHeight(x,y+3)-terrainHeight(x,y-3))/6};
}
// Foundations stay level and extend into the slope beneath each mapped footprint.
export function buildingGround(building) {
  const heights=[];
  building.points.forEach((a,i)=>{
    const b=building.points[(i+1)%building.points.length];
    const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/10));
    for(let j=0;j<=steps;j++) heights.push(terrainHeight(a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps));
  });
  return {base:Math.max(...heights),bottom:Math.min(...heights)-2};
}
