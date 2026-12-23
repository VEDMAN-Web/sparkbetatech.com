// Every app and website shown under "Apps & Sites". To add one, add a line here.
// property: the number of its Google Analytics (Firebase) property. console: the Play Console account that publishes the app.
export type Place = { key: string; kind: 'app' | 'site'; name: string; address: string; colour: string; property?: string; console?: string; todo?: string };

const SBT_CONSOLE = '8007124884726532427', TEER_CONSOLE = '5062563577306006378';
export const PLACES: Place[] = [
  { key: 'crushcall', kind: 'app', name: 'Crush Call', address: 'com.crushcall.realvideo.com', colour: '#D6336C', property: '570911264', console: SBT_CONSOLE },
  { key: 'crushcall-partner', kind: 'app', name: 'Crush Call Partner', address: 'com.crushcall.partner.com', colour: '#7C3AED', property: '570865568', console: SBT_CONSOLE },
  { key: 'teer-app', kind: 'app', name: 'Shillong Teer Ultra', address: 'com.shillongteer.ultra', colour: '#B7791F', console: TEER_CONSOLE, todo: 'Users and new users will show here once the app’s Firebase (login sbt.pm02) lets this panel read it.' },
  { key: 'sbt', kind: 'site', name: 'SparkBeta Tech', address: 'sparkbetatech.com', colour: '#2F86F6', property: '570935833' },
  { key: 'videos', kind: 'site', name: 'SparkBeta Videos', address: 'videos.sparkbetatech.com', colour: '#4F45DB', property: '570952981' },
  { key: 'jewellery', kind: 'site', name: 'Jewellery', address: 'jewellery.sparkbetatech.com', colour: '#D4761C', property: '570932929' },
  { key: 'ai', kind: 'site', name: 'SparkBeta AI', address: 'ai.sparkbetatech.com', colour: '#16A34A', property: '571323939' },
  { key: 'tharkoo', kind: 'site', name: 'Tharkoo', address: 'tharkoo.com', colour: '#0E9AA7', property: '565148017' },
  { key: 'teer-site', kind: 'site', name: 'Shillong Teer website', address: 'Web address to be added', colour: '#8A6D3B', todo: 'The website needs its own web address first. Then its Google Analytics tag goes on and the visitors show here.' },
  { key: 'playzoni', kind: 'site', name: 'Playzoni', address: 'playzoni.com', colour: '#0369A1', todo: 'Playzoni has no Google Analytics tag yet. Visitors are counted from the day the tag goes on the website.' }
];
export const placeOf = (key: string) => PLACES.find((p) => p.key === key);
