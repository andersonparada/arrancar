import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaLeida } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { etiquetaDe } from '../../dominio/documento-por-cobrar.js';
import type { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import type { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/** Lo común de una aplicación o una retención de cobro. */
export function columnasLeidas(tabla: typeof aplicacionesDeCobros | typeof retencionesAplicadas) {
  return { id: tabla.id, cargoId: tabla.cargoId, monto: tabla.monto, vigente: tabla.vigente };
}

export function aLineaLeida(fila: {
  id: string;
  cargoId: string;
  monto: string;
  vigente: boolean;
  serie: string | null;
  numero: string;
  tipo: string;
  autorizacionFel: string | null;
}): LineaLeida {
  return {
    id: fila.id,
    cargoId: fila.cargoId,
    // El nombre del tipo lo pone quien lo muestra.
    documento: etiquetaDe({ serie: fila.serie, numero: fila.numero }),
    tipo: fila.tipo,
    autorizacionFel: fila.autorizacionFel,
    montoCentavos: aCentavos(fila.monto),
    vigente: fila.vigente,
  };
}
