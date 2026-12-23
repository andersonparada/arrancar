import { eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionConMotivo,
  Cruce,
  CruceNuevo,
  RepositorioDeCruces,
} from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import { crucesDeSaldo } from './cruces-de-saldo.tablas.js';

type Fila = typeof crucesDeSaldo.$inferSelect;

const cruceDeFila = (fila: Fila): Cruce => ({
  id: fila.id,
  numero: fila.numero,
  anioDeNumero: fila.anioDeNumero,
  clienteId: fila.clienteId,
  cobroId: fila.cobroId,
  cargoId: fila.cargoId,
  montoCentavos: aCentavos(fila.monto),
  fecha: fila.fecha,
  motivo: fila.motivo,
  estado: fila.estado,
});

export class RepositorioDeCrucesDrizzle implements RepositorioDeCruces {
  async agregar({ montoCentavos, ...nuevo }: CruceNuevo): Promise<Cruce> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .insert(crucesDeSaldo)
      .values({ ...nuevo, empresaId, monto: deCentavos(montoCentavos) })
      .returning();
    return cruceDeFila(fila!);
  }

  async buscar(id: string): Promise<Cruce | null> {
    const [fila] = await transaccionEnCurso().select().from(crucesDeSaldo).where(eq(crucesDeSaldo.id, id));
    return fila ? cruceDeFila(fila) : null;
  }

  async anular(id: string, { anuladoPor, motivo }: AnulacionConMotivo): Promise<void> {
    await transaccionEnCurso()
      .update(crucesDeSaldo)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(crucesDeSaldo.id, id));
  }
}
