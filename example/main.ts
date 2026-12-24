import { createOccupancy } from 'occupancy-engine';

// settings
const arriving = 62;
const capacity = 75;
const minute = 45;
// end settings
const counter = createOccupancy({ capacity: capacity, staleAfterMs: 3600000 });
counter.add({ id: 'a', at: 0, type: 'in', person: 'Mira' });
counter.add({ id: 'c', at: 1800000, type: 'delta', delta: -10 });
counter.add({ id: 'b', at: 600000, type: 'delta', delta: arriving });
const result = counter.snapshot('main', minute * 60000);
console.log(result);
