import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldoDeCultivos, SaldosDeCultivos } from '../../aplicacion/puertos/carga-inicial.js';

interface FilaDeSaldo extends Record<string, unknown> {
  rol: SaldoDeCultivos['rol'];
  llave: string;
  etiqueta: string;
  monto_centavos: string;
}

/**
 * Los saldos de Cultivos para Contabilidad, con `cultivos.saldos_de_auxiliares` (`security definer`, acotada a
 * `app.empresa_id`): suma todo el auxiliar de la empresa aunque quien pregunta no vea todas las localidades (S-1).
 */
export class SaldosDeCultivosDrizzle implements SaldosDeCultivos {
  async hasta(fecha: string): Promise<SaldoDeCultivos[]> {
    const resultado = await transaccionEnCurso().execute<FilaDeSaldo>(
      sql`select rol, llave::text, etiqueta, monto_centavos::text from cultivos.saldos_de_auxiliares(${fecha}::date)`,
    );
    return resultado.rows.map((fila) => ({
      rol: fila.rol,
      llave: fila.llave,
      etiqueta: fila.etiqueta,
      montoCentavos: Number(fila.monto_centavos),
    }));
  }
}
