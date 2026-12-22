import { and, asc, eq, isNull, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteDevuelto,
  AjustePorDevolver,
  DevolucionesDeVariacion,
} from '../../aplicacion/puertos/devoluciones-de-variacion.js';
import { ajustesDeDivision } from './ajustes-de-division.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';
import { aAjuste, type FilaDeAjuste } from './recalculos-de-insumos.drizzle.js';

const compensaciones = alias(ajustesDeDivision, 'compensaciones');

/**
 * La lista se lee con la RLS del operador (las divisiones de un ciclo son de su localidad); la devolución la escribe la
 * función `security definer`, acotada a la empresa de la transacción: la aplicación no escribe los ajustes.
 */
export class DevolucionesDeVariacionDrizzle implements DevolucionesDeVariacion {
  async pendientesDe(cicloId: string): Promise<AjustePorDevolver[]> {
    const bd = transaccionEnCurso();
    const compensado = bd
      .select({ id: compensaciones.id })
      .from(compensaciones)
      .where(eq(compensaciones.restituyeAId, ajustesDeDivision.id));
    return bd
      .select({ ajusteId: ajustesDeDivision.id, fecha: ajustesDeDivision.fecha })
      .from(ajustesDeDivision)
      .innerJoin(divisionesDeCiclo, eq(ajustesDeDivision.divisionId, divisionesDeCiclo.id))
      .where(
        and(
          eq(divisionesDeCiclo.cicloNuevoId, cicloId),
          eq(ajustesDeDivision.tratamiento, 'a_variacion'),
          isNull(ajustesDeDivision.restituyeAId),
          notExists(compensado),
        ),
      )
      .orderBy(asc(ajustesDeDivision.fecha), asc(ajustesDeDivision.creadoEn), asc(ajustesDeDivision.id));
  }

  async devolver(ajusteId: string, fecha: string): Promise<AjusteDevuelto[]> {
    const resultado = await transaccionEnCurso().execute<FilaDeAjuste & { articulo_id: string }>(
      sql`select ajuste_id, division_id, ciclo_de_origen_id, ciclo_nuevo_id, localidad_id, fecha::text as fecha,
                 (monto * 100)::bigint::text as centavos, tratamiento, cultivo_de_origen_id, clase_de_origen,
                 cultivo_nuevo_id, clase_nueva, destino_nuevo_id, articulo_id
            from cultivos.devolver_ajuste_de_variacion(${ajusteId}::uuid, ${fecha}::date)`,
    );
    return resultado.rows.map((fila) => ({ ...aAjuste(fila), articuloId: fila.articulo_id }));
  }
}
