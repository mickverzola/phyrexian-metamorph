export type Screen = 'search' | 'printing' | 'video' | 'progress' | 'save';

export interface Have {
  printings: boolean;
  scan: boolean;
  clip: boolean;
  result: boolean;
}

export function allowedScreen(s: Screen, have: Have): Screen {
  if (s === 'search') return s;
  if (s === 'printing') return have.printings ? s : 'search';
  if (s === 'video') return have.scan ? s : allowedScreen('printing', have);
  if (s === 'progress') return allowedScreen('video', have);
  return have.result ? s : allowedScreen('video', have);
}
