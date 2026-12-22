import { and, asc, eq, inArray, type InferSelectModel } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TrasladosDeDeuda } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { castigos } from './castigos.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';

type AplicacionDeCobro = InferSelectModel<typeof aplicacionesDeCobros>;
type AplicacionDeAbono = InferSelectModel<typeof aplicacionesDeAbonos>;
type Traslado = Parameters<TrasladosDeDeuda['trasladar']>[0];

/** La fila nueva en la factura: el mismo dinero y la misma fecha, sabiendo de cuál viene. */
function copiaEn<Fila extends AplicacionDeCobro | AplicacionDeAbono>(fila: Fila, destinoId: string) {
  const { id, creadoEn: _creadoEn, creadoPor: _creadoPor, actualizadoEn: _en, actualizadoPor: _por, ...datos } = fila;
  return { ...datos, cargoId: destinoId, trasladadaDeId: id, empresaId: contextoEnCurso().empresaId };
}

/** La seguridad por empresa (RLS) limita las filas; los cargos ya vienen bloqueados. */
export class TrasladosDeDeudaDrizzle implements TrasladosDeDeuda {
  async tienenCastigosOAjustes(cargoIds: readonly string[]): Promise<boolean> {
    const ids = [...cargoIds];
    const tx = transaccionEnCurso();
    const [deCastigos, deAjustes] = await Promise.all([
      tx
        .select({ id: castigos.id })
        .from(castigos)
        .where(and(inArray(castigos.cargoId, ids), eq(castigos.estado, 'vigente')))
        .limit(1),
      tx
        .select({ id: ajustesDeSaldo.id })
        .from(ajustesDeSaldo)
        .where(and(inArray(ajustesDeSaldo.documentoId, ids), eq(ajustesDeSaldo.estado, 'vigente')))
        .limit(1),
    ]);
    return deCastigos.length > 0 || deAjustes.length > 0;
  }

  async trasladar(traslado: Traslado): Promise<void> {
    await this.trasladarCobros(traslado);
    await this.trasladarAbonos(traslado);
    await transaccionEnCurso()
      .update(documentosDeCartera)
      .set({
        estado: 'sustituido',
        sustituidoPorId: traslado.destinoId,
        sustituidoEl: traslado.sustituidoEl,
        actualizadoEn: new Date(),
      })
      .where(inArray(documentosDeCartera.id, [...traslado.cargoIds]));
  }

  async sustituyeCargos(documentoId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: documentosDeCartera.id })
      .from(documentosDeCartera)
      .where(eq(documentosDeCartera.sustituidoPorId, documentoId))
      .limit(1);
    return filas.length > 0;
  }

  private async trasladarCobros({ cargoIds, destinoId }: Traslado): Promise<void> {
    const tx = transaccionEnCurso();
    const vigentes = and(inArray(aplicacionesDeCobros.cargoId, [...cargoIds]), eq(aplicacionesDeCobros.vigente, true));
    const filas = await tx.select().from(aplicacionesDeCobros).where(vigentes).orderBy(asc(aplicacionesDeCobros.id));
    if (filas.length === 0) return;
    await tx.update(aplicacionesDeCobros).set({ vigente: false, actualizadoEn: new Date() }).where(vigentes);
    // La factura es fiscal y el recibo de control: el cruce (si lo hubo) se queda en la fila vieja.
    await tx.insert(aplicacionesDeCobros).values(filas.map((fila) => ({ ...copiaEn(fila, destinoId), cruceId: null })));
  }

  private async trasladarAbonos({ cargoIds, destinoId }: Traslado): Promise<void> {
    const tx = transaccionEnCurso();
    const vigentes = and(inArray(aplicacionesDeAbonos.cargoId, [...cargoIds]), eq(aplicacionesDeAbonos.vigente, true));
    const filas = await tx.select().from(aplicacionesDeAbonos).where(vigentes).orderBy(asc(aplicacionesDeAbonos.id));
    if (filas.length === 0) return;
    await tx.update(aplicacionesDeAbonos).set({ vigente: false, actualizadoEn: new Date() }).where(vigentes);
    await tx.insert(aplicacionesDeAbonos).values(filas.map((fila) => copiaEn(fila, destinoId)));
  }
}
