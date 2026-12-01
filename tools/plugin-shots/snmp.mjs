// SNMP Monitor previews: its connector reading the net-snmp walk its tests record
// (tests/snmp/recorded), and the UPS and printer its tests derive from it. Ten minutes of polls
// (one every ten seconds, as the plugin polls) step the traffic counters and core loads along
// smooth made-up curves, so the view's charts fill the way they do after ten minutes on the Edge.
// Device names are the connection names a user would type.
const without = (list, ...prefixes) => list.filter(v => !prefixes.some(p => v.oid === p || v.oid.startsWith(p + '.')));
const wander = (lo, hi, speed, phase) => t => {
  const x = t * speed + phase, v = (Math.sin(x) + Math.sin(x * 2.3 + 1.7) * 0.5 + Math.sin(x * 5.1 + 0.4) * 0.25) / 1.75;
  return lo + (hi - lo) * (v * 0.5 + 0.5);
};
const POLLS = 61;

export async function shots({loadConnector, sample}) {
  const base = sample('snmp', 'recorded/linux-host-1.json');
  const get = oid => base.find(v => v.oid === oid);
  const cores = base.filter(v => v.oid.startsWith('1.3.6.1.2.1.25.3.3.1.2.')).map((v, i) => ({oid: v.oid, load: wander(2, i % 3 ? 35 : 80, 0.12 + i * 0.02, i)}));
  // A device's walk on each poll k: eth0's counters advanced by k ten-second steps at rates
  // that wander between `low` and `high` bytes a second, uptime with them, core loads drifting.
  const series = (walk, [inLo, inHi], [outLo, outHi], phase) => Array.from({length: POLLS}, (_, k) => {
    const inRate = wander(inLo, inHi, 0.09, phase), outRate = wander(outLo, outHi, 0.07, phase + 2);
    let inBytes = 0, outBytes = 0;
    for (let i = 1; i <= k; i++) { inBytes += inRate(i) * 10; outBytes += outRate(i) * 10; }
    const set = {
      '1.3.6.1.2.1.31.1.1.1.6.2': {type: 'counter64', value: String(BigInt(get('1.3.6.1.2.1.31.1.1.1.6.2').value) + BigInt(Math.round(inBytes)))},
      '1.3.6.1.2.1.31.1.1.1.10.2': {type: 'counter64', value: String(BigInt(get('1.3.6.1.2.1.31.1.1.1.10.2').value) + BigInt(Math.round(outBytes)))},
      '1.3.6.1.2.1.2.2.1.10.2': {type: 'counter32', value: (get('1.3.6.1.2.1.2.2.1.10.2').value + Math.round(inBytes)) % 2 ** 32},
      '1.3.6.1.2.1.2.2.1.16.2': {type: 'counter32', value: (get('1.3.6.1.2.1.2.2.1.16.2').value + Math.round(outBytes)) % 2 ** 32},
      '1.3.6.1.2.1.1.3.0': {type: 'timeticks', value: get('1.3.6.1.2.1.1.3.0').value + k * 1000},
      ...Object.fromEntries(cores.map(c => [c.oid, {type: 'integer', value: Math.round(c.load(k))}])),
    };
    return walk.map(v => (set[v.oid] ? {...v, ...set[v.oid]} : v));
  });
  const hostPolls = series(base, [0.4e6, 6.5e6], [1.5e6, 14e6], 1);
  const bare = without(base, '1.3.6.1.2.1.25', '1.3.6.1.4.1.2021');
  const ups = [...bare,
    {oid: '1.3.6.1.2.1.33.1.2.1.0', type: 'integer', value: 2}, {oid: '1.3.6.1.2.1.33.1.2.2.0', type: 'integer', value: 0},
    {oid: '1.3.6.1.2.1.33.1.2.3.0', type: 'integer', value: 42}, {oid: '1.3.6.1.2.1.33.1.2.4.0', type: 'integer', value: 97},
    {oid: '1.3.6.1.2.1.33.1.4.4.1.5.1', type: 'integer', value: 31}];
  const printer = [...bare,
    ...[['Black Toner', 23], ['Cyan Toner', 61], ['Magenta Toner', 48], ['Yellow Toner', 72]].flatMap(([name, level], i) => [
      {oid: `1.3.6.1.2.1.43.11.1.1.6.1.${i + 1}`, type: 'string', value: name},
      {oid: `1.3.6.1.2.1.43.11.1.1.8.1.${i + 1}`, type: 'integer', value: 100},
      {oid: `1.3.6.1.2.1.43.11.1.1.9.1.${i + 1}`, type: 'integer', value: level}])];

  const upsPolls = series(ups, [600, 2400], [900, 3200], 5), printerPolls = series(printer, [1200, 52000], [800, 9000], 9);

  // Every reading the connector emits over the ten minutes, oldest first.
  async function read(devices, names) {
    let poll = 0;
    const c = loadConnector('snmp', {connections: devices.map((_, i) => ({address: `snmp://device-${i}.lan:161`, name: names[i], type: 'v2c'})),
      snmp: i => (Array.isArray(devices[i][0]) ? devices[i][Math.min(poll, devices[i].length - 1)] : devices[i])});
    const settle = async () => { for (let k = 0; k < 12; k++) await c.settle(); };
    await settle();
    const out = [c.last()];
    for (poll = 1; poll < POLLS; poll++) { await c.advance(10000); await settle(); out.push(c.last()); }
    return out;
  }
  const settings = {profile: 'auto', interfaces: ['*'], custom: ''};
  return [
    {name: '1-server', state: {displayName: 'Lab server', settings}, data: await read([hostPolls], ['Lab server'])},
    {name: '2-server-and-ups', state: {displayName: 'Lab server', settings}, data: await read([hostPolls, upsPolls], ['Lab server', 'Rack UPS'])},
    {name: '3-ups', state: {displayName: 'Rack UPS', settings}, data: await read([upsPolls], ['Rack UPS'])},
    {name: '4-printer', state: {displayName: 'Office printer', settings}, data: await read([printerPolls], ['Office printer'])},
  ];
}
