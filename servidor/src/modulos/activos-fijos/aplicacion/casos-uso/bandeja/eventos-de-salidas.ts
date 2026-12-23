import type { HallazgoDeSalida } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import { compraDeLaParte } from '../../../dominio/compra-del-costo.js';
import { ConceptoDeGastoCompletado, LineaDescartada, LineaDevuelta } from '../../../dominio/eventos.js';
import type { LineaCapitalizable } from '../../../dominio/linea-capitalizable.js';
import type { ClasificacionDeDescarte } from '../../puertos/repositorio-descartes.js';

/** La compra entera: una línea que se descarta no tiene nada capitalizado. */
const compraEntera = (linea: LineaCapitalizable) =>
  compraDeLaParte(linea, { antes: 0, montoCentavos: linea.costoCentavos });

interface Salida {
  empresaId: string;
  descarteId: string;
  /** Hoy. */
  fecha: string;
  linea: LineaCapitalizable;
}

export function eventoDeDescarte(
  { linea, ...salida }: Salida,
  { causa, conceptoDeGastoId }: ClasificacionDeDescarte,
  descartadaEn: Date | null = null,
) {
  return new LineaDescartada({
    ...compraEntera(linea),
    ...salida,
    causa,
    conceptoDeGastoId,
    descartadaEn: descartadaEn?.toISOString() ?? null,
  });
}

export function eventoDeDevolucion({ linea, ...salida }: Salida) {
  return new LineaDevuelta({ ...compraEntera(linea), ...salida });
}

export function eventoDeConceptoCompletado(datos: {
  empresaId: string;
  fecha: string;
  conceptoDeGastoId: string;
  salidaId: string;
  tipo: 'descarte' | 'costo';
  salida: HallazgoDeSalida;
}) {
  return new ConceptoDeGastoCompletado(datos);
}
