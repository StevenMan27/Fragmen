export type LayerId = 'troposfer' | 'stratosfer' | 'mesosfer' | 'termosfer' | 'sabuk';

export interface Layer {
  id: LayerId;
  name: string;
  short: string;
  start: number;
  end: number;
  fact: string;
  color: string;
}

export interface State {
  altitudeKm: number;
  velocityKmh: number;
  layer: LayerId;
  held: -1 | 0 | 1;
}

export interface SpaceElevatorSave {
  altitudeKm: number;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  phase: number;
  speed: number;
}

export interface Cloud {
  x: number;
  t: number;
  w: number;
  a: number;
}

export interface Streak {
  x: number;
  y: number;
  len: number;
  speed: number;
  a: number;
}

export interface Meteor {
  x: number;
  t: number;
  len: number;
  phase: number;
}

export interface Scene {
  width: number;
  height: number;
  dpr: number;
  altView: number;
  color: [number, number, number];
  colorCss: string;
  stars: Star[];
  clouds: Cloud[];
  streaks: Streak[];
  meteors: Meteor[];
  lowPower: boolean;
}
