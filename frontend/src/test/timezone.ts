// Fixes the zone for every test worker. New York still changes clocks in current time zone data,
// so date tests cover daylight saving on every machine.
export default function setup() {
  process.env.TZ = "America/New_York";
}
