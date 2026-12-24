import { isNull, sql } from 'drizzle-orm';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';

/**
 * La lectura reservada de las líneas (P-14): una línea marcada con un permiso de lectura solo muestra su tercero a quien
 * lo tiene (`contabilidad.puede_ver_reserva`, que lee `app.lecturas_reservadas` de la transacción). Todo lector que
 * muestre el tercero de una línea usa estas expresiones y no la columna: una prueba lo obliga.
 */
export const reservaLevantada = sql<boolean>`contabilidad.puede_ver_reserva(${lineasDePartida.permisoDeLectura})`;

/** El tercero de la línea, o nulo si es una lectura reservada y quien lee no tiene el permiso. */
export const terceroVisible = sql<string | null>`case when ${reservaLevantada} then ${lineasDePartida.terceroId} end`;

/** La línea no dice de quién es (no que esté reservado): solo filtra por vacío, no muestra a nadie. */
export const sinTerceroRegistrado = isNull(lineasDePartida.terceroId);

/** Cómo se llama en los auxiliares quien no se puede nombrar. */
const NOMBRE_RESERVADO = sql.raw(`'Beneficiario de embargo (reservado) '`);

/** La clave de un renglón del auxiliar por tercero: el tercero o, si está reservado, la referencia fija de su orden. */
export const claveDelAuxiliar = sql<string>`case when ${reservaLevantada} then ${lineasDePartida.terceroId}::text else ${lineasDePartida.referenciaReservada} end`;

/** El nombre de un renglón del auxiliar: el del tercero o «Beneficiario de embargo (reservado) EMB-…». */
export const nombreDelAuxiliar = sql<string>`case when ${reservaLevantada} then ${terceros.nombreMostrar} else ${NOMBRE_RESERVADO} || ${lineasDePartida.referenciaReservada} end`;
