import { desc, isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa as datos } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { HistorialFiscal } from '../../aplicacion/puertos/historial-fiscal.js';
import type { SituacionFiscal } from '../../dominio/documento/resolver-frases.js';

/** Lee, sin escribir, el historial fiscal que vive en el Libro de compras. */
export class HistorialFiscalDrizzle implements HistorialFiscal {
  async delDia(dia: string) {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(datos)
      .where(or(isNull(datos.vigenteDesde), lte(datos.vigenteDesde, `${dia.slice(0, 7)}-01`)))
      .orderBy(desc(sql`coalesce(${datos.vigenteDesde}, '-infinity')`))
      .limit(1);
    if (!fila) return null;
    return {
      regimenIva: fila.regimenIva,
      regimenIsr: fila.regimenIsr as SituacionFiscal['regimenIsr'],
      esAgenteDeRetencionIva: fila.agenteDeRetencionIva !== 'ninguno',
    };
  }
}
