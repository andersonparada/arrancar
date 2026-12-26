import { and, eq, gte, isNull, lte, sql, sum, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BolsaDeLaLocalidad } from '../../aplicacion/puertos/repartos.js';
import { asignaciones } from './asignaciones.tablas.js';
import { cargosPorDepreciacion } from './cargos-por-depreciacion.tablas.js';
import { SIN_REVERSA } from './costos-de-planilla.drizzle.js';
import { costosDePlanilla } from './costos-de-planilla.tablas.js';
import { repartos } from './repartos.tablas.js';

/**
 * La bolsa común de una localidad: lo asignado sin ciclo y lo cargado por depreciación de la maquinaria (sin ciclo),
 * y lo del trabajo común de las planillas, menos lo repartido. Las tablas tienen la seguridad por empresa y localidad (RLS): quien llega aquí ya vio la
 * localidad, así que ve todas sus filas.
 */
export class BolsaDeLaLocalidadDrizzle implements BolsaDeLaLocalidad {
  async bloquear(localidadId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`cultivos.bolsa:${localidadId}`}, 0))`,
    );
  }

  async saldoCentavos(localidadId: string, hasta: string | null): Promise<number> {
    const asignado = await this.sumar('asignaciones', localidadId, hasta);
    const depreciado = await this.sumar('cargos', localidadId, hasta);
    const dePlanilla = await this.sumar('planilla', localidadId, hasta);
    const repartido = await this.sumar('repartos', localidadId, null);
    return asignado + depreciado + dePlanilla - repartido;
  }

  async hayRepartosDesde(localidadId: string, mes: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: repartos.id })
      .from(repartos)
      .where(and(eq(repartos.localidadId, localidadId), eq(repartos.estado, 'vigente'), gte(repartos.mes, mes)))
      .limit(1);
    return filas.length > 0;
  }

  private async sumar(tabla: TablaDeLaBolsa, localidadId: string, hasta: string | null): Promise<number> {
    return aCentavos((await TOTALES[tabla](localidadId, hasta)) ?? '0');
  }
}

type TablaDeLaBolsa = 'asignaciones' | 'cargos' | 'planilla' | 'repartos';

function condicionesDeCargados(localidadId: string, hasta: string | null): SQL[] {
  const condiciones = [
    eq(cargosPorDepreciacion.localidadId, localidadId),
    isNull(cargosPorDepreciacion.cicloId),
    eq(cargosPorDepreciacion.estado, 'vigente'),
  ];
  if (hasta !== null) condiciones.push(lte(cargosPorDepreciacion.fecha, hasta));
  return condiciones;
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

/** Lo que suma cada tabla de la bolsa; los repartos se restan enteros, sin tope de fecha. */
const TOTALES: Record<TablaDeLaBolsa, (localidadId: string, hasta: string | null) => Promise<string | null>> = {
  asignaciones: async (localidadId, hasta) => {
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(asignaciones.monto) })
      .from(asignaciones)
      .where(and(...condicionesDeAsignadas(localidadId, hasta)));
    return fila?.total ?? null;
  },
  cargos: async (localidadId, hasta) => {
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(cargosPorDepreciacion.monto) })
      .from(cargosPorDepreciacion)
      .where(and(...condicionesDeCargados(localidadId, hasta)));
    return fila?.total ?? null;
  },
  // El trabajo común del campo que las planillas cargaron (PL-11b). Lo de una planilla anulada no cuenta en ningún
  // corte: ni su cargo ni su reversa, que lleva la fecha de la anulación.
  planilla: async (localidadId, hasta) => {
    const c = costosDePlanilla;
    const condiciones = [eq(c.localidadId, localidadId), isNull(c.cicloId), eq(c.tipo, 'cargo'), SIN_REVERSA];
    if (hasta !== null) condiciones.push(lte(c.fecha, hasta));
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(sql`${c.salarial} + ${c.cargas} - ${c.liberaciones}`) })
      .from(c)
      .where(and(...condiciones));
    return fila?.total ?? null;
  },
  repartos: async (localidadId) => {
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(repartos.monto) })
      .from(repartos)
      .where(and(eq(repartos.localidadId, localidadId), eq(repartos.estado, 'vigente')));
    return fila?.total ?? null;
  },
};
