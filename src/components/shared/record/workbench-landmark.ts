import { Hammer } from 'lucide-react';

/**
 * One symbol and one word for the workbench, everywhere.
 *
 * The handoff asks for the same workbench landmark on every item detail, and
 * for the word to be visible rather than implied by the symbol. Both live here
 * so there is one thing to change: swapping the hammer for a wrench is this
 * one line, and nothing else moves.
 */
export const WORKBENCH_ICON = Hammer;
export const WORKBENCH_LABEL = 'Workbench';
