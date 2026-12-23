import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AplicacionLeida } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { etiquetaDe } from '../../dominio/documento-por-cobrar.js';
import type { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import type { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/** Lo común de una aplicación o una retención de cobro. */
export function columnasLeidas(tabla: typeof aplicacionesDeCobros | typeof retencionesAplicadas) {
  const alEmitirse = sql<boolean>`${tabla.creadoEn} = (select c.creado_en from ${cobros} c where c.id = ${tabla.cobroId})`;
  return { id: tabla.id, cargoId: tabla.cargoId, monto: tabla.monto, vigente: tabla.vigente, alEmitirse };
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
  trasladadaDeId?: string | null;
  alEmitirse: boolean;
}): AplicacionLeida {
  return {
    id: fila.id,
    cargoId: fila.cargoId,
    documento: etiquetaDe(fila),
    tipo: fila.tipo,
    autorizacionFel: fila.autorizacionFel,
    montoCentavos: aCentavos(fila.monto),
    vigente: fila.vigente,
    alEmitirse: fila.alEmitirse,
    ...(fila.trasladadaDeId ? { trasladadaDeId: fila.trasladadaDeId } : {}),
  };
}
