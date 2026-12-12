/* Every collection lists its records in the same grid, so a card is the same
   size whichever collection you are in: one column on a phone, two from the
   tablet width, three on a wide screen and four on a very wide one. Without
   this the grids drifted apart — annotations stopped at two columns with a
   tighter gap, inquiries at three — and the same record kind came out a
   different width on each page. */
export const COLLECTION_GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3 2xl:grid-cols-4';
