import { and, asc, eq, inArray, isNotNull, max, type InferSelectModel } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjustePorTrasladar, TrasladosDeDeuda } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { MOTIVO_DEL_TRASLADO_DE_AJUSTE } from '../../dominio/traslado-de-deuda.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { castigos } from './castigos.tablas.js';
import { cobros } from './cobros.tablas.js';
import { deshacerElTraslado } from './deshacer-traslado.consulta.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { sustitucionesAnuladas } from './sustituciones-anuladas.tablas.js';

type AplicacionDeCobro = InferSelectModel<typeof aplicacionesDeCobros>;
type AplicacionDeAbono = InferSelectModel<typeof aplicacionesDeAbonos>;
type Traslado = Parameters<TrasladosDeDeuda['trasladar']>[0];

/** La fila nueva en la factura: el mismo dinero y la misma fecha, sabiendo de cuál viene. */
function copiaEn<Fila extends AplicacionDeCobro | AplicacionDeAbono>(fila: Fila, destinoId: string) {
  const { id, creadoEn: _creadoEn, creadoPor: _creadoPor, actualizadoEn: _en, actualizadoPor: _por, ...datos } = fila;
  return { ...datos, cargoId: destinoId, trasladadaDeId: id, empresaId: contextoEnCurso().empresaId };
}

/** El ajuste en la factura: el mismo monto, fecha, causa, motivo y cobro, sabiendo de cuál viene. */
function ajusteEn(fila: InferSelectModel<typeof ajustesDeSaldo>, destinoId: string) {
  const { id, creadoEn: _creadoEn, creadoPor: _creadoPor, actualizadoEn: _en, actualizadoPor: _por, ...datos } = fila;
  return { ...datos, documentoId: destinoId, trasladadoDeId: id, empresaId: contextoEnCurso().empresaId };
}

const comoAjuste = (fila: InferSelectModel<typeof ajustesDeSaldo>): AjustePorTrasladar => {
  const { id, documentoId, monto, fecha, causa, motivo, cobroId, estado } = fila;
  return { id, documentoId, monto, fecha, causa, motivo, cobroId, estado };
};

/** La seguridad por empresa (RLS) limita las filas; los cargos ya vienen bloqueados. */
export class TrasladosDeDeudaDrizzle implements TrasladosDeDeuda {
  async tienenCastigos(cargoIds: readonly string[]): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: castigos.id })
      .from(castigos)
      .where(and(inArray(castigos.cargoId, [...cargoIds]), eq(castigos.estado, 'vigente')))
      .limit(1);
    return filas.length > 0;
  }

  async ajustesVigentes(cargoIds: readonly string[]): Promise<AjustePorTrasladar[]> {
    return (await this.filasDeAjustes(cargoIds)).map(comoAjuste);
  }

  async ajustesHeredados(facturaId: string): Promise<AjustePorTrasladar[]> {
    const filas = await this.filasDeAjustes([facturaId]);
    return filas.filter(({ trasladadoDeId }) => trasladadoDeId !== null).map(comoAjuste);
  }

  async bloquearCobros(cargoIds: readonly string[]): Promise<void> {
    const tx = transaccionEnCurso();
    const aplicados = tx
      .select({ id: aplicacionesDeCobros.cobroId })
      .from(aplicacionesDeCobros)
      .where(and(inArray(aplicacionesDeCobros.cargoId, [...cargoIds]), eq(aplicacionesDeCobros.vigente, true)));
    await tx
      .select({ id: cobros.id })
      .from(cobros)
      .where(inArray(cobros.id, aplicados))
      .orderBy(asc(cobros.id))
      .for('update');
  }

  async sustituidosPor(facturaId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: documentosDeCartera.id })
      .from(documentosDeCartera)
      .where(and(eq(documentosDeCartera.sustituidoPorId, facturaId), isNotNull(documentosDeCartera.sustituidoEl)))
      .orderBy(asc(documentosDeCartera.id))
      .for('update');
    return filas.map(({ id }) => id);
  }

  deshacer(traslado: { facturaId: string; hasta: string }): Promise<void> {
    return deshacerElTraslado(traslado);
  }

  async trasladar(traslado: Traslado): Promise<void> {
    await this.trasladarCobros(traslado);
    await this.trasladarAbonos(traslado);
    await this.trasladarAjustes(traslado);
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

  async finDelUltimoTramo(cargoIds: readonly string[]): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ hasta: max(sustitucionesAnuladas.hasta) })
      .from(sustitucionesAnuladas)
      .where(inArray(sustitucionesAnuladas.documentoId, [...cargoIds]));
    return fila?.hasta ?? null;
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

  /** El ajuste nuevo queda en la factura con su fecha; el anterior se anula, así cada corte lo cuenta una sola vez. */
  private async trasladarAjustes({ cargoIds, destinoId }: Traslado): Promise<void> {
    const filas = await this.filasDeAjustes(cargoIds);
    if (filas.length === 0) return;
    const ids = filas.map(({ id }) => id);
    const { usuarioId } = contextoEnCurso();
    const tx = transaccionEnCurso();
    await tx
      .update(ajustesDeSaldo)
      .set({
        estado: 'anulado',
        anuladoEn: new Date(),
        anuladoPor: usuarioId,
        motivoDeAnulacion: MOTIVO_DEL_TRASLADO_DE_AJUSTE,
        actualizadoEn: new Date(),
      })
      .where(inArray(ajustesDeSaldo.id, ids));
    await tx.insert(ajustesDeSaldo).values(filas.map((fila) => ajusteEn(fila, destinoId)));
  }

  private filasDeAjustes(cargoIds: readonly string[]) {
    return transaccionEnCurso()
      .select()
      .from(ajustesDeSaldo)
      .where(and(inArray(ajustesDeSaldo.documentoId, [...cargoIds]), eq(ajustesDeSaldo.estado, 'vigente')))
      .orderBy(asc(ajustesDeSaldo.id))
      .for('update');
  }
}
