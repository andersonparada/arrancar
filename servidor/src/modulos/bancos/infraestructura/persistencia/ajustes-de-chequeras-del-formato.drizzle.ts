import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteDeChequeraDelFormato,
  AjustesDeChequerasDelFormato,
} from '../../aplicacion/puertos/ajustes-de-chequeras-del-formato.js';

type Fila = {
  chequera_id: string;
  empresa_id: string;
  ajuste_de_formato: Record<string, unknown>;
};

/** Llama a la función de solo lectura de la base: ve las chequeras ajustadas de todas las empresas de la cuenta (S-1). */
export class AjustesDeChequerasDelFormatoDrizzle implements AjustesDeChequerasDelFormato {
  async de(formatoId: string): Promise<AjusteDeChequeraDelFormato[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select * from bancos.ajustes_que_dependen_del_formato(${formatoId}::uuid)`,
    );
    return rows.map((fila) => ({
      chequeraId: fila.chequera_id,
      empresaId: fila.empresa_id,
      ajuste: fila.ajuste_de_formato,
    }));
  }
}
