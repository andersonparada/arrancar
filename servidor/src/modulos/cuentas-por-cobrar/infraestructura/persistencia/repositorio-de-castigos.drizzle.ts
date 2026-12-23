import { and, asc, eq, inArray } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCastigos } from '../../aplicacion/puertos/puertos-de-castigos.js';
import type { AnulacionConMotivo } from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import type { Castigo, CastigoNuevo, Recuperacion, RecuperacionNueva } from '../../dominio/castigo.js';
import { castigos, recuperaciones } from './castigos.tablas.js';

export const castigoDeFila = (fila: typeof castigos.$inferSelect): Castigo => ({
  id: fila.id,
  numero: fila.numero,
  anioDeNumero: fila.anioDeNumero,
  clienteId: fila.clienteId,
  cargoId: fila.cargoId,
  fecha: fila.fecha,
  montoCentavos: aCentavos(fila.monto),
  causa: fila.causa,
  motivo: fila.motivo,
  respaldo: fila.respaldo,
  archivoId: fila.archivoId,
  regimenIsr: fila.regimenIsrDeLaEmpresa,
  estado: fila.estado,
});

const recuperacionDeFila = (fila: typeof recuperaciones.$inferSelect): Recuperacion => ({
  id: fila.id,
  castigoId: fila.castigoId,
  fecha: fila.fecha,
  montoCentavos: aCentavos(fila.monto),
  motivo: fila.motivo,
  estado: fila.estado,
});

const anulada = ({ anuladoPor, motivo }: AnulacionConMotivo) => ({
  estado: 'anulado' as const,
  anuladoEn: new Date(),
  anuladoPor,
  motivoDeAnulacion: motivo,
});

/** Los castigos y sus recuperaciones; la seguridad por empresa (RLS) limita las filas. */
export class RepositorioDeCastigosDrizzle implements RepositorioDeCastigos {
  async agregar({ montoCentavos, regimenIsr, ...nuevo }: CastigoNuevo): Promise<Castigo> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .insert(castigos)
      .values({ ...nuevo, empresaId, regimenIsrDeLaEmpresa: regimenIsr, monto: deCentavos(montoCentavos) })
      .returning();
    return castigoDeFila(fila!);
  }

  async buscar(id: string): Promise<Castigo | null> {
    const [fila] = await transaccionEnCurso().select().from(castigos).where(eq(castigos.id, id));
    return fila ? castigoDeFila(fila) : null;
  }

  async bloquear(id: string): Promise<Castigo | null> {
    const [fila] = await transaccionEnCurso().select().from(castigos).where(eq(castigos.id, id)).for('update');
    return fila ? castigoDeFila(fila) : null;
  }

  async anular(id: string, anulacion: AnulacionConMotivo): Promise<void> {
    await transaccionEnCurso().update(castigos).set(anulada(anulacion)).where(eq(castigos.id, id));
  }

  async ponerArchivo(id: string, archivoId: string): Promise<void> {
    await transaccionEnCurso().update(castigos).set({ archivoId }).where(eq(castigos.id, id));
  }

  async recuperaciones(castigoIds: readonly string[]): Promise<Recuperacion[]> {
    if (castigoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(recuperaciones)
      .where(inArray(recuperaciones.castigoId, [...castigoIds]))
      .orderBy(asc(recuperaciones.creadoEn), asc(recuperaciones.id));
    return filas.map(recuperacionDeFila);
  }

  async fechasDeRecuperacionDelCargo(cargoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ fecha: recuperaciones.fecha })
      .from(recuperaciones)
      .innerJoin(castigos, eq(castigos.id, recuperaciones.castigoId))
      .where(and(eq(castigos.cargoId, cargoId), eq(recuperaciones.estado, 'vigente')));
    return filas.map(({ fecha }) => fecha);
  }

  async buscarRecuperacion(id: string): Promise<Recuperacion | null> {
    const [fila] = await transaccionEnCurso().select().from(recuperaciones).where(eq(recuperaciones.id, id));
    return fila ? recuperacionDeFila(fila) : null;
  }

  async agregarRecuperacion({ montoCentavos, ...nueva }: RecuperacionNueva): Promise<Recuperacion> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .insert(recuperaciones)
      .values({ ...nueva, empresaId, monto: deCentavos(montoCentavos) })
      .returning();
    return recuperacionDeFila(fila!);
  }

  async anularRecuperacion(id: string, anulacion: AnulacionConMotivo): Promise<void> {
    await transaccionEnCurso().update(recuperaciones).set(anulada(anulacion)).where(eq(recuperaciones.id, id));
  }
}
