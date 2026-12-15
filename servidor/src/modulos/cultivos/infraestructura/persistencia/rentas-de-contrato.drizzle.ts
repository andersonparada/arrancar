import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bloquearRentasDeUnContrato } from './repositorio-de-asignaciones.drizzle.js';
import type { RentasDeContrato } from '../../aplicacion/puertos/renta-en-especie.js';
import type { RentaVigenteDeContrato } from '../../dominio/reglas-de-cambio-de-contrato.js';

type Fila = {
  mes: string;
  cantidad: string;
  ciclo_id: string | null;
  parcela_ids: string[];
};

/** Lee las rentas vigentes con `cultivos.rentas_vigentes_de_contrato` (`security definer`, acotada a la empresa). */
export class RentasDeContratoDrizzle implements RentasDeContrato {
  async vigentesDe(contratoId: string): Promise<RentaVigenteDeContrato[]> {
    await bloquearRentasDeUnContrato(contratoId);
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select mes::text as mes, cantidad::text as cantidad, ciclo_id, parcela_ids
            from cultivos.rentas_vigentes_de_contrato(${contratoId}::uuid)`,
    );
    return rows.map((fila) => ({
      mes: fila.mes,
      cantidad: fila.cantidad,
      cicloId: fila.ciclo_id,
      parcelasDelCiclo: fila.parcela_ids ?? [],
    }));
  }
}
