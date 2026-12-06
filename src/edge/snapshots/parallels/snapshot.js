// Demo stand-in for the Parallels collector's snapshot.js (collector/collect.mjs): four VMs, two
// running with screens (drawn stand-ins in shots/), one suspended and one off, and the Mac-side
// load over the last ten minutes. Shapes: collector/prlctl.mjs (forView, parseSnapshots), host.mjs.
(() => {
  const now = Date.now(), MIN = 60000, GiB = 1024 ** 3;
  const wave = (t, a, b, s) => a + b * Math.sin(t / s) + b * 0.4 * Math.sin(t / (s * 0.37));
  const history = Array.from({length: 120}, (_, i) => {
    const at = now - (119 - i) * 5000;
    return {at, cpu: Math.max(3, wave(at, 28, 9, 90000)), memory: Math.max(10, wave(at, 46, 3, 300000))};
  });
  const date = minutes => new Date(now - minutes * MIN).toISOString().replace('T', ' ').slice(0, 19);
  const tools = {state: 'installed', version: '20.1.2'};
  const base = {cpus: 4, network: 'shared', tools, startup: {autostart: false, onWindowClose: 'suspend', pauseIdle: true},
    security: {encrypted: false, tpm: false}, ip: '', notice: null, busy: null};
  window.parallelsSample?.({at: now - 1500, state: 'ready', message: '', version: '20.1.2', macMemoryBytes: 64 * GiB, history, vms: [
    {...base, uuid: '6f1c2a90-3b7d-4e55-9a10-1c2d3e4f5a61', name: 'Windows 11', status: 'running', os: 'Windows 11', kind: 'pvm',
      cpus: 6, memoryMB: 16384, diskMB: 262144, security: {encrypted: false, tpm: true},
      cpu: wave(now, 22, 6, 40000), memoryBytes: 13.2 * GiB, upSeconds: 3 * 3600 + 17 * 60, diskUsedBytes: 96 * GiB,
      shot: {src: 'shots/windows.svg', at: now - 4000},
      snapshots: [{id: 'a1b2c3d4-0000-4000-8000-000000000001', name: 'Clean install', date: date(60 * 24 * 21), current: false, parent: null},
        {id: 'a1b2c3d4-0000-4000-8000-000000000002', name: 'Before the driver update', date: date(60 * 26), current: true, parent: 'a1b2c3d4-0000-4000-8000-000000000001'}]},
    {...base, uuid: '0b7e4d12-8c3a-4f21-b6d0-7a8b9c0d1e22', name: 'Ubuntu Server', status: 'running', os: 'Ubuntu Linux', kind: 'pvm',
      memoryMB: 8192, diskMB: 131072, cpu: wave(now, 7, 3, 25000), memoryBytes: 3.1 * GiB, upSeconds: 9 * 86400 + 4 * 3600, diskUsedBytes: 41 * GiB,
      shot: {src: 'shots/ubuntu.svg', at: now - 4000},
      snapshots: [{id: 'b1b2c3d4-0000-4000-8000-000000000001', name: 'Base image', date: date(60 * 24 * 40), current: true, parent: null}]},
    {...base, uuid: '9d3f5e7a-1b2c-4d6e-8f90-a1b2c3d4e5f6', name: 'macOS Sequoia', status: 'suspended', os: 'macOS', kind: 'macvm',
      memoryMB: 8192, diskMB: 98304, cpu: null, memoryBytes: null, upSeconds: null, diskUsedBytes: 38 * GiB, shot: null, snapshots: null},
    {...base, uuid: '2c4e6a8b-0d1f-4a3c-9e5b-7d9f1b3d5f70', name: 'Fedora Workstation', status: 'stopped', os: 'Fedora Linux', kind: 'pvm',
      memoryMB: 4096, diskMB: 65536, cpu: null, memoryBytes: null, upSeconds: null, diskUsedBytes: 19 * GiB, shot: null, snapshots: []},
  ]});
})();
