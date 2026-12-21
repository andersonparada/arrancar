import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import {
  fotoDelOrigenDe,
  type AnteriorDeLaDivision,
  type FotoDelOrigen,
  type FotosDeDivision,
} from '../../aplicacion/puertos/fotos-de-division.js';

/** Lee de la auditoría de la división cómo estaba el origen al dividir (recurso abierto: no lleva datos sensibles). */
export class FotosDeDivisionEnAuditoria implements FotosDeDivision {
  async delOrigen(divisionId: string): Promise<FotoDelOrigen | null> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select au.anterior
        from core.auditoria au
       where au.recurso = 'cultivos.divisiones-de-ciclo' and au.accion = 'dividir' and au.registro_id = ${divisionId}
       order by au.creado_en desc, au.id desc
       limit 1`);
    const anterior = (rows[0] as { anterior: AnteriorDeLaDivision | null } | undefined)?.anterior;
    return anterior ? fotoDelOrigenDe(anterior) : null;
  }
}
