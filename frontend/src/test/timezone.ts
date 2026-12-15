// Runs before the test workers start, so they inherit the zone; setting TZ inside a worker is too late.
// A zone with daylight saving makes date tests cover clock changes on every machine.
export default function setup() {
  process.env.TZ = "America/New_York";
}
