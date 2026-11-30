import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeracionDelDiario } from '../../aplicacion/puertos/puertos-de-cierre.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';

/**
 * El número de Diario (P-3 b): un correlativo por ejercicio, en el orden en que se imprime el Diario (fecha, las
 * aperturas primero y luego el número de la partida). Lo da el cierre del mes a continuación de los meses ya cerrados
 * del ejercicio. Entran las contabilizadas y las anuladas, que se quedan en el Diario con su rastro. El disparador
 * `partida_inmutable` solo deja pasar el cambio de este número y nada más.
 */
export class NumeracionDelDiarioDrizzle implements NumeracionDelDiario {
  async numerar({ ejercicio, mes }: ClaveDePeriodo): Promise<number> {
    const resultado = await transaccionEnCurso().execute(sql`
      update contabilidad.partidas p set numero_de_diario = n.numero_nuevo
      from (
        select id,
          coalesce((select max(numero_de_diario) from contabilidad.partidas where ejercicio = ${ejercicio}), 0)
            + row_number() over (order by fecha, (tipo <> 'apertura'), numero) as numero_nuevo
        from contabilidad.partidas
        where ejercicio = ${ejercicio} and mes = ${mes} and estado in ('contabilizada', 'anulada')
      ) n
      where p.id = n.id
    `);
    return resultado.rowCount ?? 0;
  }

  async quitarNumeros({ ejercicio, mes }: ClaveDePeriodo): Promise<number> {
    const resultado = await transaccionEnCurso().execute(sql`
      update contabilidad.partidas set numero_de_diario = null
      where ejercicio = ${ejercicio} and mes = ${mes} and numero_de_diario is not null
    `);
    return resultado.rowCount ?? 0;
  }
}
