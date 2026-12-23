import type { LineaConFactura } from '../../aplicacion/puertos/soporte-y-factura.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import type { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

export function aLineaConFactura(fila: typeof lineasDeAjuste.$inferSelect): LineaConFactura {
  return {
    id: fila.id,
    orden: fila.orden,
    articuloId: fila.articuloId,
    causa: fila.causa,
    cantidad: aDiezmilesimas(fila.cantidad),
    movimientoId: fila.movimientoId,
    conSoporte: fila.conSoporte,
    soporteNumero: fila.soporteNumero,
    soporteFecha: fila.soporteFecha,
    soporteArchivoId: fila.soporteArchivoId,
    requiereFactura: fila.requiereFactura,
    resolucion: fila.facturaResolucion,
    serieFel: fila.serieFel,
    numeroFel: fila.numeroFel,
    autorizacionFel: fila.autorizacionFel,
    sinFacturaPor: fila.sinFacturaPor,
    origenConSoporte: fila.origenConSoporte,
  };
}
