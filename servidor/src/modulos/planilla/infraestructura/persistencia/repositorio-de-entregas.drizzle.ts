import { and, asc, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  EntregaDeshecha,
  MarcaDeEntrega,
  RepositorioDeEntregas,
  UbicacionDeEntrega,
} from '../../aplicacion/puertos/puertos-de-entregas.js';
import type { EntregaDeAnticipo } from '../../dominio/entregas/datos-de-entrega.js';
import { entregasDeAnticipos } from './entregas-de-anticipos.tablas.js';

type Fila = typeof entregasDeAnticipos.$inferSelect;

const entregaDe = (fila: Fila): EntregaDeAnticipo => ({
  id: fila.id,
  descuentoId: fila.descuentoId,
  forma: fila.forma,
  retiroId: fila.retiroId,
  montoCentavos: aCentavos(fila.monto),
  entregadoEn: fila.entregadoEn,
  entregadoPor: fila.entregadoPor,
  constancia: fila.constancia,
  vigente: fila.vigente,
  asignadaPor: fila.creadoPor,
});

/** La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export class RepositorioDeEntregasDrizzle implements RepositorioDeEntregas {
  async agregar(entrega: EntregaDeAnticipo, ubicacion: UbicacionDeEntrega): Promise<void> {
    const { montoCentavos, asignadaPor, ...datos } = entrega;
    await transaccionEnCurso()
      .insert(entregasDeAnticipos)
      .values({ ...datos, ...ubicacion, monto: deCentavos(montoCentavos), creadoPor: asignadaPor });
  }

  async vigenteDe(descuentoId: string): Promise<EntregaDeAnticipo | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(entregasDeAnticipos)
      .where(and(eq(entregasDeAnticipos.descuentoId, descuentoId), eq(entregasDeAnticipos.vigente, true)));
    return fila ? entregaDe(fila) : null;
  }

  async delRetiro(retiroId: string): Promise<EntregaDeAnticipo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(entregasDeAnticipos)
      .where(and(eq(entregasDeAnticipos.retiroId, retiroId), eq(entregasDeAnticipos.vigente, true)))
      .orderBy(asc(entregasDeAnticipos.creadoEn));
    return filas.map(entregaDe);
  }

  async quitar(entregaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(entregasDeAnticipos)
      .set({ vigente: false })
      .where(eq(entregasDeAnticipos.id, entregaId));
  }

  async marcar(entregaId: string, marca: MarcaDeEntrega): Promise<void> {
    await transaccionEnCurso().update(entregasDeAnticipos).set(marca).where(eq(entregasDeAnticipos.id, entregaId));
  }

  async deshacer(entregaId: string, deshecha: EntregaDeshecha): Promise<void> {
    await transaccionEnCurso()
      .update(entregasDeAnticipos)
      .set({ ...deshecha, vigente: false })
      .where(eq(entregasDeAnticipos.id, entregaId));
  }
}
