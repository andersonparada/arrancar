import { lineaDeComplemento } from '../dominio/calculo/recibo-de-vacaciones.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import type { AvisoDeRecibo, LineaCalculada } from '../dominio/calculo/salida.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';
import type { ComplementoDeUnGoce } from './complementos-del-finiquito.js';

export const lineasDeComplementos = (
  complementos: readonly ComplementoDeUnGoce[],
  concepto: () => ConceptoDeCalculo,
): LineaCalculada[] => complementos.map((complemento) => lineaDeComplemento(concepto(), complemento));

/** Lo que suman al aguinaldo, al Bono 14 y a la indemnización, en las fechas del goce; a las vacaciones, no. */
export const devengadoDeComplementos = (
  complementos: readonly ComplementoDeUnGoce[],
  relacionId: string,
): ReciboHistorico[] =>
  complementos.map(({ desde, hasta, monto }) => ({
    relacionId,
    desde,
    hasta,
    baseOrdinaria: monto,
    baseVacaciones: 0,
    gozado: monto,
  }));

/** El complemento de un goce toma su novedad: así se paga una sola vez y anularlo pide anular antes este pago. */
export function novedadesTomadas(persona: PersonaParaCalcular, complementos: readonly ComplementoDeUnGoce[]) {
  if (complementos.length === 0) return {};
  return { novedadIds: [...persona.novedades.map(({ id }) => id), ...complementos.map(({ novedadId }) => novedadId)] };
}

export const avisosDeComplementos = (complementos: readonly ComplementoDeUnGoce[]): AvisoDeRecibo[] =>
  complementos.length === 0 ? [] : [{ codigo: 'complemento_en_finiquito', detalle: null }];
