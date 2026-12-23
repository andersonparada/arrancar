import { inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { bloquearRentasDeUnContrato } from './repositorio-de-asignaciones.drizzle.js';
import type { RentasDeContrato } from '../../aplicacion/puertos/renta-en-especie.js';
import type { NombresDeUnidades, RentaVigenteDeContrato } from '../../dominio/reglas-de-cambio-de-contrato.js';

type Fila = {
  mes: string;
  cantidad: string;
  ciclo_id: string | null;
  parcela_ids: string[];
  unidad: string;
  unidad_id: string | null;
  unidad_base_id: string;
  del_cierre: boolean;
};

/** Lee las rentas vigentes con `cultivos.rentas_vigentes_de_contrato` (`security definer`, acotada a la empresa). */
export class RentasDeContratoDrizzle implements RentasDeContrato {
  async vigentesDe(contratoId: string): Promise<RentaVigenteDeContrato[]> {
    await bloquearRentasDeUnContrato(contratoId);
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select mes::text as mes, cantidad::text as cantidad, ciclo_id, parcela_ids, unidad, unidad_id, unidad_base_id, del_cierre
            from cultivos.rentas_vigentes_de_contrato(${contratoId}::uuid)`,
    );
    return rows.map((fila) => ({
      mes: fila.mes,
      cantidad: fila.cantidad,
      cicloId: fila.ciclo_id,
      parcelasDelCiclo: fila.parcela_ids ?? [],
      unidad: fila.unidad,
      unidadId: fila.unidad_id,
      unidadBaseId: fila.unidad_base_id,
      delCierre: fila.del_cierre,
    }));
  }

  async nombresDeUnidades(ids: readonly string[]): Promise<NombresDeUnidades> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: unidades.id, nombre: unidades.nombre, simbolo: unidades.simbolo })
      .from(unidades)
      .where(inArray(unidades.id, [...ids]));
    return new Map(filas.map(({ id, ...unidad }) => [id, unidad]));
  }
}
