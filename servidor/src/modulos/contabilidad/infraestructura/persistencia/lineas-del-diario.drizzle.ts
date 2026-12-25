import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaDelDiarioDto } from '../../aplicacion/dto/reporte.dto.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { nombreDelAuxiliar, terceroVisible } from './lectura-reservada.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { DEBE_ANTES_QUE_HABER } from './orden-de-las-lineas.js';

/** Las líneas de las partidas del Diario, con el código y el nombre de su cuenta, por partida, el Debe primero. */
export async function lineasDelDiarioDe(partidaIds: readonly string[]): Promise<Map<string, LineaDelDiarioDto[]>> {
  const porPartida = new Map<string, LineaDelDiarioDto[]>();
  if (partidaIds.length === 0) return porPartida;
  const filas = await transaccionEnCurso()
    .select({
      partidaId: lineasDePartida.partidaId,
      numero: lineasDePartida.numero,
      cuentaId: lineasDePartida.cuentaId,
      cuentaCodigo: cuentas.codigo,
      cuentaNombre: cuentas.nombre,
      debe: lineasDePartida.debe,
      haber: lineasDePartida.haber,
      descripcion: lineasDePartida.descripcion,
      tercero: nombreDelAuxiliar,
    })
    .from(lineasDePartida)
    .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
    .leftJoin(terceros, eq(terceros.id, terceroVisible))
    .where(inArray(lineasDePartida.partidaId, [...partidaIds]))
    .orderBy(asc(lineasDePartida.partidaId), ...DEBE_ANTES_QUE_HABER);
  for (const { partidaId, ...linea } of filas) {
    porPartida.set(partidaId, [...(porPartida.get(partidaId) ?? []), linea]);
  }
  return porPartida;
}
