import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DescuentoCambiado } from '../../aplicacion/puertos/puertos-de-descuentos.js';
import { descuentoCambiadoDe, type FilaDeCambio } from './fila-de-cambio-de-descuento.js';
import type { CierreDeEmbargosAlTerminar } from '../../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';

/**
 * Termina los embargos de quienes liquida un finiquito aprobado con una función de la base (`security definer`): quien
 * aprueba puede no ver la localidad o el grupo de cada orden y, por la seguridad por fila, la dejaría vigente sin avisar.
 */
export class CierreDeEmbargosDrizzle implements CierreDeEmbargosAlTerminar {
  async terminarEmbargosDe(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.terminar_embargos_al_fin_de_la_relacion(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }
}
