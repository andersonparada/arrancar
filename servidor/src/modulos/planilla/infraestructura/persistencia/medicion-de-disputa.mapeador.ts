import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaCalculada } from '../../dominio/calculo/salida.js';

type DeLaLinea = Pick<
  LineaCalculada,
  | 'origen'
  | 'origenAntesDelAjuste'
  | 'novedadId'
  | 'descuentoProgramadoId'
  | 'beneficiarioAcreditadoId'
  | 'medicionDeEmbargo'
> & { motivoDeAjuste?: string | null };

/**
 * De dónde viene la línea (su origen, el de antes de un ajuste a mano con su motivo, la novedad o el descuento programado), a quién se acredita lo retenido y lo que está en
 * disputa; sin medición queda nulo, que no es cero (§43.3 e).
 */
export const origenDeLaLinea = (linea: DeLaLinea) => ({
  origen: linea.origen,
  origenAntesDelAjuste: linea.origenAntesDelAjuste,
  motivoDeAjuste: linea.motivoDeAjuste ?? null,
  novedadId: linea.novedadId,
  descuentoProgramadoId: linea.descuentoProgramadoId,
  beneficiarioAcreditadoId: linea.beneficiarioAcreditadoId ?? null,
  montoEnDisputa: linea.medicionDeEmbargo === undefined ? null : deCentavos(linea.medicionDeEmbargo.enDisputa),
});

/** Con qué se midió el recibo: lo mismo en todas sus líneas de embargo. */
export const medicionDelRecibo = (lineas: readonly Pick<LineaCalculada, 'medicionDeEmbargo'>[]) => ({
  medicionDeEmbargos: lineas.find((linea) => linea.medicionDeEmbargo)?.medicionDeEmbargo?.datos ?? null,
});
