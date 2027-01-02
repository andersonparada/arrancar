import { and, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeEntradasDeValores } from '../../aplicacion/puertos/puertos-de-entradas.js';
import type { EntradaDeValores } from '../../dominio/entradas/entrada-de-valores.js';
import { entradasDeValores as tabla } from './entradas-de-valores.tablas.js';

export class RepositorioDeEntradasDeValoresDrizzle implements RepositorioDeEntradasDeValores {
  async agregar({ efectivoCentavos, ...entrada }: EntradaDeValores): Promise<void> {
    const empresaId = sql<string>`nullif(current_setting('app.empresa_id', true), '')::uuid`;
    await transaccionEnCurso()
      .insert(tabla)
      .values({ ...entrada, empresaId, efectivo: deCentavos(efectivoCentavos) });
  }

  async bloquearVigenteDeCompra(pagoDeCompraId: string): Promise<EntradaDeValores | null> {
    const suya = and(eq(tabla.pagoDeCompraId, pagoDeCompraId), eq(tabla.estado, 'vigente'));
    const [fila] = await transaccionEnCurso().select().from(tabla).where(suya).for('update');
    if (!fila) return null;
    const { id, fecha, motivo } = fila;
    return { id, fecha, motivo, pagoDeCompraId, efectivoCentavos: aCentavos(fila.efectivo) };
  }

  async marcarAnulada(
    id: string,
    { fecha, motivo, anuladoPor }: Parameters<RepositorioDeEntradasDeValores['marcarAnulada']>[1],
  ) {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: sql`now()`,
        anuladoPor,
        motivoDeAnulacion: motivo,
      })
      .where(eq(tabla.id, id));
  }
}
