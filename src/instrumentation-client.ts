import { installHistoryGuard } from './lib/leave-guard';

// Next runs this file before it starts its router, which is the only point early
// enough for the guard to see browser Back before Next acts on it.
installHistoryGuard(window);
