'use strict';
/* Emberwing Courier — content tables.
   4 regions, 12 mail routes, 6 aircraft, 36 route stamps, 24 achievements,
   8 cargo kinds, 5 weather moods and a date-seeded daily challenge. */

const REGIONS = [
  { name: 'Cinder Canyon', short: 'CANYON', biome: 'canyon',
    skyTop: '#7a2e5e', skyMid: '#e2603f', skyLow: '#ffb35c', sun: '#ffe3a3',
    fog: '#f2905a', low: '#8a4a2b', mid: '#c96f3b', high: '#e8a05c', peak: '#f7cf8f',
    water: '#2e7f86', accent: '#ffd166', tree: '#5d7a35' },
  { name: 'Saltwind Coast', short: 'COAST', biome: 'coast',
    skyTop: '#2e6f8e', skyMid: '#7fc4b5', skyLow: '#ffe3ae', sun: '#fff3c4',
    fog: '#cfe8d8', low: '#e8d29a', mid: '#8fbf6f', high: '#4e8f5a', peak: '#d9e8c9',
    water: '#1f7a8c', accent: '#ff8c5a', tree: '#2f6b3a' },
  { name: 'Juniper Highlands', short: 'HIGHLAND', biome: 'highland',
    skyTop: '#3c4a8a', skyMid: '#c96f8a', skyLow: '#ffc98a', sun: '#ffe9b8',
    fog: '#e8b48a', low: '#4a6b3a', mid: '#6f9a4a', high: '#a8b86a', peak: '#f2ead8',
    water: '#3a7a9a', accent: '#ffb35c', tree: '#2e5230' },
  { name: 'Violet Dusk Peaks', short: 'DUSK PEAKS', biome: 'peaks',
    skyTop: '#241a4e', skyMid: '#7a3a7a', skyLow: '#ff8c5a', sun: '#ffd9a0',
    fog: '#b86a8a', low: '#3a2e5e', mid: '#5e4a7a', high: '#8a6a9a', peak: '#f7e8f2',
    water: '#2e4a7a', accent: '#ffd166', tree: '#2e3a4e' },
];

const CARGO = ['love letters', 'seed packets', 'birthday cake', 'violin strings',
  'maple syrup', 'wedding rings', 'rare orchids', 'grandma’s jam'];

const WEATHER = [
  { name: 'Golden calm', wind: 0.0, gust: 0.0 },
  { name: 'Salt breeze', wind: 2.2, gust: 0.6 },
  { name: 'Canyon updrafts', wind: 1.2, gust: 1.4 },
  { name: 'Dusk crosswind', wind: 3.4, gust: 1.0 },
  { name: 'Thermal day', wind: 0.8, gust: 0.4 },
];

/* rings: target rings to thread; par: seconds for the time bonus;
   stamps: 3 collectible route stamps hidden near the line on every route. */
const ROUTES = [
  { name: 'First Light Post', region: 0, rings: 8,  par: 95,  seed: 1103, weather: 0, cargo: 0, reward: 120 },
  { name: 'Copper Bend Run', region: 0, rings: 10, par: 110, seed: 2207, weather: 2, cargo: 4, reward: 160 },
  { name: 'Ember Gorge Sprint', region: 0, rings: 12, par: 120, seed: 3313, weather: 2, cargo: 2, reward: 220 },
  { name: 'Lighthouse Letters', region: 1, rings: 9,  par: 100, seed: 4417, weather: 1, cargo: 0, reward: 150 },
  { name: 'Harbour Hopping', region: 1, rings: 11, par: 115, seed: 5521, weather: 1, cargo: 7, reward: 200 },
  { name: 'Saltwind Regatta', region: 1, rings: 13, par: 125, seed: 6637, weather: 3, cargo: 5, reward: 260 },
  { name: 'Juniper Switchbacks', region: 2, rings: 11, par: 120, seed: 7741, weather: 4, cargo: 1, reward: 220 },
  { name: 'Cloud Shepherd', region: 2, rings: 13, par: 135, seed: 8849, weather: 4, cargo: 6, reward: 300 },
  { name: 'Highland Grand Tour', region: 2, rings: 16, par: 160, seed: 9953, weather: 3, cargo: 3, reward: 400 },
  { name: 'Violet Hour Delivery', region: 3, rings: 12, par: 130, seed: 10657, weather: 3, cargo: 5, reward: 320 },
  { name: 'Starlight Post Road', region: 3, rings: 15, par: 155, seed: 11761, weather: 0, cargo: 6, reward: 440 },
  { name: 'The Emberwing Finale', region: 3, rings: 18, par: 185, seed: 12869, weather: 2, cargo: 2, reward: 600 },
];

const AIRCRAFT = [
  { name: 'Emberwing Mk I', paint: '#e2603f', trim: '#ffd166', speed: 1.00, turn: 1.00, unlock: 0 },
  { name: 'Saltwind Gull', paint: '#f2ead8', trim: '#1f7a8c', speed: 1.04, turn: 1.06, unlock: 2 },
  { name: 'Juniper Cub', paint: '#6f9a4a', trim: '#ffe3ae', speed: 0.97, turn: 1.14, unlock: 4 },
  { name: 'Copper Kestrel', paint: '#b85c2e', trim: '#2b1608', speed: 1.10, turn: 1.02, unlock: 6 },
  { name: 'Violet Comet', paint: '#7a3a7a', trim: '#ffd166', speed: 1.14, turn: 1.10, unlock: 9 },
  { name: 'Golden Postmaster', paint: '#ffb35c', trim: '#7a2e5e', speed: 1.18, turn: 1.16, unlock: 12 },
];

const STAMP_NAMES = [];
for (const r of ROUTES) for (const s of ['Dawn', 'Noon', 'Dusk'])
  STAMP_NAMES.push(r.name.split(' ')[0] + ' ' + s + ' stamp');

const ACHIEVEMENTS = [
  ['First Delivery', 'Land any route'], ['Ring Threader', 'Thread 10 rings'],
  ['Golden Thread', 'Thread 50 rings'], ['Dead Centre', '10 centre hits'],
  ['Sharpshooter', '25 centre hits'], ['Combo ×5', 'Reach a ×5 combo'],
  ['Combo ×10', 'Reach a ×10 combo'], ['Canyon Runner', 'Clear all canyon routes'],
  ['Coast Guard', 'Clear all coast routes'], ['Highland Shepherd', 'Clear all highland routes'],
  ['Dusk Courier', 'Clear all dusk routes'], ['Stamp Collector', 'Collect 12 stamps'],
  ['Philatelist', 'Collect all 36 stamps'], ['Thermal Rider', 'Ride 5 thermals'],
  ['Low & Fast', 'Skim terrain at speed'], ['Night Post', 'Finish a dusk route'],
  ['Perfect Route', 'No missed rings'], ['Three-Star Pilot', 'Earn 3 stars on a route'],
  ['Star Farmer', 'Earn 24 stars'], ['Full Atlas', 'Clear all 12 routes'],
  ['Daily Devotion', 'Fly the daily challenge'], ['Boost Junkie', 'Boost for 30 s total'],
  ['Feather Landing', 'Land under 55 kt'], ['Emberwing Legend', 'Score 25,000 total'],
];

function dailyRoute(date) {
  const d = date || new Date();
  const key = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
  let h = key * 2654435761 % 4294967296;
  const route = h % ROUTES.length;
  const weather = Math.floor(h / 256) % WEATHER.length;
  const cargo = Math.floor(h / 65536) % CARGO.length;
  return { route, weather, cargo, key };
}
