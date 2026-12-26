import { createOccupancy } from 'occupancy-engine';

// settings
const arriving = 62;
const capacity = 75;
const minute = 45;
// end settings
const opens = Date.parse('2027-04-05T09:00:00+09:00');
const counter = createOccupancy({ capacity, staleAfterMs: 60 * 60000 });
counter.add({ id: 'scan-21', at: opens, type: 'in', person: 'Mira' });
counter.add({ id: 'bus-1', at: opens + 10 * 60000, type: 'delta', delta: arriving });
counter.add({ id: 'exit-1', at: opens + 30 * 60000, type: 'delta', delta: -10 });
const result = counter.snapshot('main', opens + minute * 60000);
const available = Math.max(0, capacity - result.recordedOccupancy);
console.log(result.recordedOccupancy, available, result.level);
