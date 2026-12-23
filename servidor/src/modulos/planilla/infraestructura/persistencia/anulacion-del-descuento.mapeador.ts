import type { PropiedadesDeDescuento } from '../../dominio/descuento-programado.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

/** La fecha y el autor de la anulación, entre la fila y la entidad. */
export const anulacionDe = (fila: Fila) =>
  fila.fechaDeAnulacion === null || fila.anuladoPor === null
    ? null
    : { fecha: fila.fechaDeAnulacion, usuarioId: fila.anuladoPor };

export const columnasDeLaAnulacion = (anulacion: PropiedadesDeDescuento['anulacion']) => ({
  fechaDeAnulacion: anulacion?.fecha ?? null,
  anuladoPor: anulacion?.usuarioId ?? null,
});
