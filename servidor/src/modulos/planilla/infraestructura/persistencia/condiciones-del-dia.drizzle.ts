import { and, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CondicionDelDia } from '../../aplicacion/puertos/puertos-de-dias.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** El concepto por día de la condición, si tiene exactamente uno (como el reparto de PL-CU). */
const conceptoPorDia = sql<string | null>`(
  select case when count(*) = 1 then min(cc.concepto_id::text) end
    from ${conceptosDeCondicion} cc
    join ${conceptos} c on c.id = cc.concepto_id
   where cc.condicion_id = ${condiciones}.id
     and c.forma_de_calculo = 'por_dia' and c.naturaleza = 'salario_ordinario')`;

/** Lo que rige a cada persona ese día, en una sola consulta. */
export async function condicionesDelDia(trabajadorIds: string[], fecha: string): Promise<Map<string, CondicionDelDia>> {
  if (trabajadorIds.length === 0) return new Map();
  const { localidadId, grupoDePagoId, tipoDePago, jornada, horasSemanales } = condiciones;
  const filas = await transaccionEnCurso()
    .select({
      trabajadorId: relacionesLaborales.trabajadorId,
      localidadId,
      grupoDePagoId,
      tipoDePago,
      jornada,
      horasSemanales,
      conceptoPorDiaId: conceptoPorDia,
    })
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .where(and(inArray(relacionesLaborales.trabajadorId, trabajadorIds), vigenteEnLaFecha(fecha)));
  return new Map(filas.map(({ trabajadorId, ...condicion }) => [trabajadorId, condicion]));
}
