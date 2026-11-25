import { and, asc, eq, gte, lte, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CuotaParaReporte } from '../../dominio/reportes/totales-de-cuotas.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';
import { cuotas } from './cuotas.tablas.js';
import { nombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

/**
 * Las cuotas vigentes de los meses `desde` a `hasta`, con el centro de costo (localidad y departamento) que el activo
 * tenía al cerrar cada mes, no el de hoy (§5.10).
 */
export async function cuotasParaReporte(
  periodos: { desde: string; hasta: string },
  libro?: 'contable' | 'fiscal',
): Promise<CuotaParaReporte[]> {
  const condiciones: SQL[] = [eq(cuotas.vigente, true), gte(cuotas.periodo, periodos.desde)];
  condiciones.push(lte(cuotas.periodo, periodos.hasta));
  if (libro) condiciones.push(eq(cuotas.libro, libro));
  const filas = await transaccionEnCurso()
    .select({ cuota: cuotas, codigo: activos.codigo, descripcion: activos.descripcion, claseNombre: clases.nombre })
    .from(cuotas)
    .innerJoin(activos, eq(activos.id, cuotas.activoId))
    .innerJoin(clases, eq(clases.id, activos.claseId))
    .where(and(...condiciones))
    .orderBy(asc(activos.codigo), asc(cuotas.periodo));
  const nombres = await nombresDeUbicaciones(
    new UbicacionesEnEmpresas(),
    filas.map((fila) => fila.cuota),
  );
  return filas.map(({ cuota, codigo, descripcion, claseNombre }) => ({
    ...{ activoId: cuota.activoId, codigo, descripcion, claseNombre, periodo: cuota.periodo, libro: cuota.libro },
    ...{ montoCentavos: aCentavos(cuota.monto), ocioso: cuota.ocioso },
    localidadNombre: nombres.localidad(cuota.localidadId),
    departamentoNombre: nombres.departamento(cuota.departamentoId),
  }));
}
