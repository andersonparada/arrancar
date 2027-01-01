import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

/** Un momento como texto en UTC con sus microsegundos: se ordena como texto y no pierde precisión. */
export const momentoDeRegistro = (momento: SQLWrapper): SQL<string> =>
  sql<string>`to_char(${momento} at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
