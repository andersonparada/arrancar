import { asc, desc, sql } from 'drizzle-orm';
import { lineasDePartida } from './lineas-de-partida.tablas.js';

/** El orden en que un contador lee una partida: primero el Debe, luego el Haber y, en cada lado, como se guardaron. */
export const DEBE_ANTES_QUE_HABER = [desc(sql`${lineasDePartida.debe} > 0`), asc(lineasDePartida.numero)];
