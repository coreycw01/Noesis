/* Every collection lists its records in the same grid, so a card is the same
   size whichever collection you are in: one column on a phone, two from the
   tablet width, three from a wide screen up. Without this the grids drifted
   apart — annotations stopped at two columns with a tighter gap, inquiries at
   three — and the same record kind came out a different width on each page.

   Three is the ceiling. A fourth column on a very wide screen bought another
   card per row at the cost of making every card too narrow to read a claim in,
   which is the only thing a card is for. */
export const COLLECTION_GRID = 'noesis-settle grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3';
