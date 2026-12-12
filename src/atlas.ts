import { readFileSync } from 'node:fs'
import { geoGraticule, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import type { City } from './schema.ts'
import { h } from './html.ts'

// A contemporary locator, never a reconstruction of historic borders.
const topology = JSON.parse(readFileSync('node_modules/world-atlas/land-110m.json', 'utf8')) as Topology
const land = feature(topology, topology.objects.land)
const grid = geoGraticule().step([15, 15])()
export function atlas(c: City) {
  const projection = geoOrthographic()
    .rotate([-c.lon, -c.lat])
    .precision(0.55)
    .translate([800, 540])
    .scale(447)
  const draw = geoPath(projection).digits(1)
  const ticks = Array.from(
    { length: 120 },
    (_, i) => h`<path transform="rotate(${i * 3} 800 540)" d="M800 76v${i % 5 ? 6 : 14}"/>`,
  )
  const label = `${Math.abs(c.lat).toFixed(2)}° ${c.lat < 0 ? 'S' : 'N'}   /   ${Math.abs(c.lon).toFixed(2)}° ${c.lon < 0 ? 'W' : 'E'}`
  return h`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1100" width="1600" height="1100">
    <defs><radialGradient id="sea"><stop stop-color="#37494a"/><stop offset="1" stop-color="#15201e"/></radialGradient>
    <pattern width="6" height="6" id="etch" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><path stroke="#fff3c2" stroke-width="2.6" d="M0 0v6"/></pattern></defs>
    <rect width="1600" height="1100" fill="#14201e"/>
    <circle cx="800" cy="540" r="447" fill="url(#sea)"/>
    <path d="${draw(land)}" fill="url(#etch)" stroke="#e6c99b" stroke-width="1.65" opacity=".87"/>
    <path d="${draw(grid)}" stroke="#ffe8bd" stroke-opacity=".44" stroke-width="1" fill="none"/>
    <g stroke="#ecd7ad" fill="none"><circle cx="800" cy="540" r="447"/><circle cx="800" cy="540" r="470"/><g opacity=".69">${ticks}</g>
    <g opacity=".45"><path d="M80 540h635m170 0h635M800 30v436m0 148v402" stroke-dasharray="4 7"/><circle cx="800" cy="540" r="59"/></g></g>
    <circle cx="800" cy="540" r="28" fill="#111a18" stroke="#edd19d" stroke-width="1.8"/>
    <path d="M800 519l5 16 16 5-16 5-5 16-5-16-16-5 16-5Z" fill="#ffe1aa"/>
    <text x="800" y="1065" text-anchor="middle" fill="#e3c89e" font-size="24" letter-spacing="5" font-family="monospace">${label}</text>
  </svg>`
}
