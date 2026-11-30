import { eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioParaImportar } from '../../aplicacion/puertos/puertos-de-la-bandeja.js';
import type { DteEmitido } from '../../dominio/bandeja/dte-emitido.js';
import { mapeadorDeDteEmitido } from './dte-emitido.mapeador.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';

/** Un archivo de 10,000 filas se lee y se escribe en tandas de este tamaño. */
const TAMANO_DE_TANDA = 500;

function tandas<T>(elementos: readonly T[]): T[][] {
  const resultado: T[][] = [];
  for (let i = 0; i < elementos.length; i += TAMANO_DE_TANDA) resultado.push(elementos.slice(i, i + TAMANO_DE_TANDA));
  return resultado;
}

/** Las escrituras en lote de la bandeja. La tabla tiene seguridad por empresa (RLS): nada filtra por empresa. */
export class RepositorioParaImportarDrizzle implements RepositorioParaImportar {
  async existentes(autorizaciones: readonly string[]): Promise<Map<string, DteEmitido>> {
    const resultado = new Map<string, DteEmitido>();
    for (const tanda of tandas(autorizaciones)) {
      const filas = await transaccionEnCurso()
        .select()
        .from(dteEmitidos)
        .where(inArray(dteEmitidos.autorizacionFel, tanda))
        .for('update');
      for (const fila of filas) resultado.set(fila.autorizacionFel, mapeadorDeDteEmitido.aEntidad(fila));
    }
    return resultado;
  }

  async agregarVarias(filas: readonly DteEmitido[]): Promise<void> {
    for (const tanda of tandas(filas)) {
      await transaccionEnCurso()
        .insert(dteEmitidos)
        .values(tanda.map((fila) => mapeadorDeDteEmitido.aFila(fila)));
    }
  }

  async actualizarDatosDeLaSat(fila: DteEmitido): Promise<void> {
    await transaccionEnCurso()
      .update(dteEmitidos)
      .set(mapeadorDeDteEmitido.aDatosDeLaSat(fila))
      .where(eq(dteEmitidos.id, fila.id.valor));
  }

  async moverALote(ids: readonly string[], loteId: string): Promise<void> {
    for (const tanda of tandas(ids)) {
      await transaccionEnCurso().update(dteEmitidos).set({ loteId }).where(inArray(dteEmitidos.id, tanda));
    }
  }
}
