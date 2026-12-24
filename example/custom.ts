import { createOccupancy } from 'occupancy-engine';
const rooms = createOccupancy({
  capacity: 20,
  areas: { studio: { capacity: 5, crowdedAt: 0.6 } },
});
rooms.add({ id: 's1', area: 'studio', type: 'delta', delta: 3, at: 10 });
const reading = rooms.snapshot('studio', 10);
if (reading.level !== 'crowded') throw Error('Expected a studio warning');
