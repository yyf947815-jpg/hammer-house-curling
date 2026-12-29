// Sheet geometry, teams and tuning for Hammer & House.
// The sheet is drawn left-to-right: hack on the left, house on the right,
// so the whole end fits one landscape screen.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 84,          // back line at the hack end
  right: 1196,       // back line behind the house
  top: 118,          // side line
  bottom: 602,       // side line
  centerY: 360,      // centre line
  hackX: 176,        // delivery hack
  nearHogX: 336,     // hog line the stone must cross early
  farHogX: 836,      // hog line the stone must cross to stay in play
  houseX: 1002,      // tee / button centre
  houseY: 360,
  houseRadius: 146,  // outer (12-foot) ring
  ringRadii: [146, 98, 50, 17], // 12ft, 8ft, 4ft, button
};

export const STONE_RADIUS = 17;
export const STONES_PER_TEAM = 8;   // a full end: eight stones a side
export const ENDS_PER_MATCH = 4;

export const TEAMS = {
  red: {
    id: 'red', name: 'RED', label: 'You',
    handle: '#d7263d', handleDark: '#8f1428', glow: 'rgba(215,38,61,0.55)',
  },
  gold: {
    id: 'gold', name: 'GOLD', label: 'Aurora AI',
    handle: '#f2a007', handleDark: '#9a6400', glow: 'rgba(242,160,7,0.55)',
  },
};

export const PHYSICS = {
  iceFriction: 54,        // px/s^2 of deceleration on clean ice
  brushedFriction: 0.80,  // sweeping multiplies friction by this (~25% more run)
  brushedCurl: 0.50,      // sweeping straightens the curl by this factor
  curlStrength: 1050,     // lateral accel = spin * curlStrength / speed
  restitution: 0.92,      // stone-on-stone bounciness
  stopSpeed: 4,           // below this a stone is at rest
  minDeliverySpeed: 175,  // softest legal delivery (a guard)
  maxDeliverySpeed: 445,  // heaviest takeout weight
};

export const otherTeam = (team) => (team === 'red' ? 'gold' : 'red');
