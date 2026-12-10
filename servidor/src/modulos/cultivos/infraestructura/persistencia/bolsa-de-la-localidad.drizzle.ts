import { and, eq, gte, isNull, lte, sql, sum, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BolsaDeLaLocalidad } from '../../aplicacion/puertos/repartos.js';
import { asignaciones } from './asignaciones.tablas.js';
import { repartos } from './repartos.tablas.js';

/**
 * La bolsa común de una localidad: lo asignado sin ciclo menos lo repartido. Las dos tablas tienen la seguridad por
 * empresa y localidad (RLS): quien llega aquí ya vio la localidad, así que ve todas sus filas.
 */
export class BolsaDeLaLocalidadDrizzle implements BolsaDeLaLocalidad {
  async bloquear(localidadId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`cultivos.bolsa:${localidadId}`}, 0))`,
    );
  }

  async saldoCentavos(localidadId: string, hasta: string | null): Promise<number> {
    const [asignado, repartido] = await Promise.all([
      this.sumar('asignaciones', localidadId, hasta),
      this.sumar('repartos', localidadId, null),
    ]);
    return asignado - repartido;
  }

  async hayRepartosDesde(localidadId: string, mes: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: repartos.id })
      .from(repartos)
      .where(and(eq(repartos.localidadId, localidadId), eq(repartos.estado, 'vigente'), gte(repartos.mes, mes)))
      .limit(1);
    return filas.length > 0;
  }

  private async sumar(tabla: 'asignaciones' | 'repartos', localidadId: string, hasta: string | null): Promise<number> {
    const bd = transaccionEnCurso();
    const [fila] =
      tabla === 'repartos'
        ? await bd
            .select({ total: sum(repartos.monto) })
            .from(repartos)
            .where(and(eq(repartos.localidadId, localidadId), eq(repartos.estado, 'vigente')))
        : await bd
            .select({ total: sum(asignaciones.monto) })
            .from(asignaciones)
            .where(and(...condicionesDeAsignadas(localidadId, hasta)));
    return aCentavos(fila?.total ?? '0');
  }
}

function condicionesDeAsignadas(localidadId: string, hasta: string | null): SQL[] {
  const condiciones = [
    eq(asignaciones.localidadId, localidadId),
    isNull(asignaciones.cicloId),
    eq(asignaciones.estado, 'vigente'),
  ];
  if (hasta !== null) condiciones.push(lte(asignaciones.fecha, hasta));
  return condiciones;
}
