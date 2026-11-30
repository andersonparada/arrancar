import { and, eq, inArray } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DatosDeBajaGuardada, RepositorioDeConstancias } from '../../aplicacion/puertos/puertos-de-retenciones.js';
import type { ConstanciaRecibida } from '../../dominio/retenciones/constancia-recibida.js';
import type { ImpuestoRetenido } from '../../dominio/retenciones/reglas-de-retencion.js';
import { constanciasRecibidas as tabla } from './constancias-recibidas.tablas.js';
import { constanciaDeFila, filaDeConstancia } from './retencion-recibida.mapeador.js';

const cambioDeAutoria = () => ({ actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() });

/** Las constancias recibidas en PostgreSQL; RLS limita todo a la empresa de la transacción. */
export class RepositorioDeConstanciasDrizzle implements RepositorioDeConstancias {
  async agregar(constancia: ConstanciaRecibida): Promise<void> {
    await transaccionEnCurso().insert(tabla).values(filaDeConstancia(constancia));
  }

  async buscar(constanciaId: string, bloquear: boolean): Promise<ConstanciaRecibida | null> {
    const consulta = transaccionEnCurso().select().from(tabla).where(eq(tabla.id, constanciaId));
    const [fila] = bloquear ? await consulta.for('update') : await consulta;
    return fila ? constanciaDeFila(fila) : null;
  }

  async existeVigente(datos: { clienteId: string; impuesto: ImpuestoRetenido; numero: string }): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id })
      .from(tabla)
      .where(
        and(
          eq(tabla.clienteId, datos.clienteId),
          eq(tabla.impuesto, datos.impuesto),
          eq(tabla.numero, datos.numero),
          eq(tabla.estado, 'vigente'),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async anular(constanciaId: string, baja: DatosDeBajaGuardada): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        estado: 'anulada',
        anuladoEn: new Date(),
        anuladoPor: baja.anuladoPor,
        motivoDeAnulacion: baja.motivo,
        ...cambioDeAutoria(),
      })
      .where(eq(tabla.id, constanciaId));
  }

  async ponerArchivo(constanciaId: string, archivoId: string): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ archivoId, ...cambioDeAutoria() })
      .where(eq(tabla.id, constanciaId));
  }

  async eliminarLasDelDocumento(constanciaIds: readonly string[]): Promise<void> {
    if (constanciaIds.length === 0) return;
    await transaccionEnCurso()
      .delete(tabla)
      .where(and(inArray(tabla.id, [...constanciaIds]), eq(tabla.esElDocumento, true)));
  }
}
