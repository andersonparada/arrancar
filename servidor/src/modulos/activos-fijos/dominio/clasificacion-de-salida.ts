import type { CausaDeDescarte } from './descarte.js';
import { CausaDeDescarteNoAplica, CausaDeDescarteRequerida, ConceptoDeGastoRequerido } from './errores-de-salida.js';

/** Cómo sale de la puente una línea que se descarta (CT-ORI-g). */
export interface SituacionDeLaSalida {
  /** La línea lleva la marca de activo fijo: su costo está en la puente. */
  enPuente: boolean;
  fechaEmision: string;
  /** La fecha de inicio de la empresa (carga inicial), haya o no Contabilidad. */
  fechaDeInicioDeLaEmpresa: string | null;
  contabilidadActiva: boolean;
}

/** Solo una compra anterior al inicio de la empresa puede estar ya en los saldos iniciales. */
export function pideCausa({ enPuente, fechaEmision, fechaDeInicioDeLaEmpresa }: SituacionDeLaSalida): boolean {
  return enPuente && fechaDeInicioDeLaEmpresa !== null && fechaEmision < fechaDeInicioDeLaEmpresa;
}

/** A qué gasto va se pide solo si alguien lo va a contabilizar y el costo va a resultados. */
export function pideConcepto(situacion: SituacionDeLaSalida, causa: CausaDeDescarte | null): boolean {
  return situacion.contabilidadActiva && situacion.enPuente && causa !== 'saldos_iniciales';
}

/**
 * La causa que se guarda.
 * @throws CausaDeDescarteRequerida o CausaDeDescarteNoAplica.
 */
export function causaValida(situacion: SituacionDeLaSalida, causa: CausaDeDescarte | null): CausaDeDescarte | null {
  if (pideCausa(situacion)) {
    if (!causa) throw new CausaDeDescarteRequerida();
    return causa;
  }
  if (causa) throw new CausaDeDescarteNoAplica();
  return null;
}

/**
 * El concepto de gasto que se guarda: ninguno si ya está en los saldos iniciales.
 * @throws ConceptoDeGastoRequerido si hace falta y no vino.
 */
export function conceptoDeLaSalida(
  situacion: SituacionDeLaSalida,
  { causa, conceptoDeGastoId }: { causa: CausaDeDescarte | null; conceptoDeGastoId: string | null },
): string | null {
  if (causa === 'saldos_iniciales') return null;
  if (!conceptoDeGastoId && pideConcepto(situacion, causa)) throw new ConceptoDeGastoRequerido();
  return conceptoDeGastoId;
}
