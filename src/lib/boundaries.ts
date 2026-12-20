import { readFile } from "node:fs/promises";
import path from "node:path";

type Ring = Array<[number, number]>;
type Polygon = Ring[];
type Area = { id: number | null; name_en: string; name_bn: string | null; bbox: [number, number, number, number]; polygons: Polygon[] };
type BoundaryIndex = {
  source: Record<string, string>;
  districts: Array<Area & { division_id: number | null }>;
  upazilas: Array<Area & { district_id: number | null }>;
};

let index: Promise<BoundaryIndex> | null = null;

/** Loaded once per warm instance from data/geo/boundary-index.json (about 2 MB). */
export function loadBoundaryIndex() {
  index ??= readFile(path.join(process.cwd(), "data", "geo", "boundary-index.json"), "utf8").then((text) => JSON.parse(text) as BoundaryIndex);
  return index;
}

function inRing(lng: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function contains(area: Area, lng: number, lat: number) {
  const [minX, minY, maxX, maxY] = area.bbox;
  if (lng < minX || lng > maxX || lat < minY || lat > maxY) return false;
  return area.polygons.some(([outer, ...holes]) => inRing(lng, lat, outer) && !holes.some((hole) => inRing(lng, lat, hole)));
}

/** Point-in-polygon lookup of the upazila (or city thana) and district containing a point. */
export async function reverseGeocode(lat: number, lng: number) {
  const data = await loadBoundaryIndex();
  const district = data.districts.find((area) => contains(area, lng, lat)) ?? null;
  const upazila = data.upazilas.find((area) => contains(area, lng, lat)) ?? null;
  const strip = <T extends Area>(area: T | null) => {
    if (!area) return null;
    const { polygons: _polygons, bbox: _bbox, ...rest } = area;
    void _polygons;
    void _bbox;
    return rest;
  };
  return { district: strip(district), upazila: strip(upazila), source: data.source };
}
