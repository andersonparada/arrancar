import { and, asc, eq, inArray, isNotNull, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DepreciacionDelMesDeActivo,
  FiltroDeDepreciacionDelMes,
  LectorDeDepreciacionDelMes,
} from '../../aplicacion/puertos/depreciacion-del-mes.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';
import { cuotas } from './cuotas.tablas.js';

/** La localidad del centro de costo de la cuota; sin cuota, la del activo. */
const localidadDelCargo = sql<string | null>`coalesce(${cuotas.localidadId}, ${activos.localidadId})`;

/** Los renglones que se piden: los activos dados o, sin ellos, los que tuvieron cuota en el mes; y la localidad. */
function condicionesDe({ activoIds, localidadId }: FiltroDeDepreciacionDelMes): SQL[] {
  const condiciones: SQL[] = [];
  condiciones.push(activoIds ? inArray(activos.id, [...activoIds]) : isNotNull(cuotas.id));
  if (localidadId) condiciones.push(eq(localidadDelCargo, localidadId));
  return condiciones;
}

/** La depreciación contable del mes según las cuotas vigentes; solo lee. */
export class LectorDeDepreciacionDelMesDrizzle implements LectorDeDepreciacionDelMes {
  async delMes(filtro: FiltroDeDepreciacionDelMes): Promise<DepreciacionDelMesDeActivo[]> {
    if (filtro.activoIds?.length === 0) return [];
    const delLibro = and(
      eq(cuotas.activoId, activos.id),
      eq(cuotas.periodo, filtro.periodo),
      eq(cuotas.libro, 'contable'),
      eq(cuotas.vigente, true),
    );
    const filas = await transaccionEnCurso()
      .select({
        activoId: activos.id,
        incisoFiscal: clases.incisoFiscal,
        localidadId: localidadDelCargo,
        monto: sql<string>`coalesce(sum(${cuotas.monto}), 0)`,
      })
      .from(activos)
      .innerJoin(clases, eq(clases.id, activos.claseId))
      .leftJoin(cuotas, delLibro)
      .where(and(...condicionesDe(filtro)))
      .groupBy(activos.id, clases.incisoFiscal, localidadDelCargo)
      .orderBy(asc(activos.codigo));
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }
}
