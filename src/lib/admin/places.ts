// Every app and website shown under "Apps & Sites". To add one, add a line here.
// live: the app's own server on this machine, which knows which phones are using it now: its port, and the number to read there.
// Without it, "Live now" is who Google saw in the last 5 minutes. That is right for a website, but phones tell Google up to an hour late.
// property: the number of its Google Analytics (Firebase) property. console: the Play Console account that publishes the app.
export type Place = { key: string; kind: 'app' | 'site'; name: string; address: string; colour: string; property?: string; console?: string; todo?: string; live?: { port: number; count: 'users' | 'partners' } };

const SBT_CONSOLE = '8007124884726532427', TEER_CONSOLE = '5062563577306006378';
export const PLACES: Place[] = [
  { key: 'crushcall', kind: 'app', name: 'Crush Call', address: 'com.crushcall.realvideo.com', colour: '#D6336C', property: '570911264', console: SBT_CONSOLE, live: { port: 5100, count: 'users' } },
  { key: 'crushcall-partner', kind: 'app', name: 'Crush Call Partner', address: 'com.crushcall.partner.com', colour: '#7C3AED', property: '570865568', console: SBT_CONSOLE, live: { port: 5100, count: 'partners' } },
  { key: 'teer-app', kind: 'app', name: 'Shillong Teer Ultra', address: 'com.shillongteer.ultra', colour: '#B7791F', property: '551456601', console: TEER_CONSOLE, live: { port: 5000, count: 'users' } },
  { key: 'sbt', kind: 'site', name: 'SparkBeta Tech', address: 'sparkbetatech.com', colour: '#2F86F6', property: '570935833' },
  { key: 'videos', kind: 'site', name: 'SparkBeta Videos', address: 'videos.sparkbetatech.com', colour: '#4F45DB', property: '570952981' },
  { key: 'jewellery', kind: 'site', name: 'Jewellery', address: 'jewellery.sparkbetatech.com', colour: '#D4761C', property: '570932929' },
  { key: 'ai', kind: 'site', name: 'SparkBeta AI', address: 'ai.sparkbetatech.com', colour: '#16A34A', property: '571323939' },
  { key: 'tharkoo', kind: 'site', name: 'Tharkoo', address: 'tharkoo.com', colour: '#0E9AA7', property: '565148017' },
  { key: 'teer-site', kind: 'site', name: 'Shillong Teer website', address: 'shillong-teer.143-244-141-17.sslip.io', colour: '#92400E', property: '571447666' },
  { key: 'playzoni', kind: 'site', name: 'Playzoni', address: 'playzoni.com', colour: '#C026D3', property: '571443697' }
];
export const placeOf = (key: string) => PLACES.find((p) => p.key === key);
