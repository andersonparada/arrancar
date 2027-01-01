import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import type { EnvioConAvisos, FilaDeLiga } from '../../aplicacion/puertos/facturas.js';
import { aCentavos, deCentavos } from '../../dominio/liga-con-factura.js';
import type { facturasDeOrdenes } from './facturas.tablas.js';

export const aFila = ({ total, costo, totalEnMoneda, ...fila }: FilaDeLiga, envio: EnvioConAvisos) => ({
  ...fila,
  ...envio,
  empresaId: deLaTransaccion.empresa(),
  total: deCentavos(total),
  costo: deCentavos(costo),
  totalEnMoneda: totalEnMoneda === null ? null : deCentavos(totalEnMoneda),
});

export const aLiga = (fila: typeof facturasDeOrdenes.$inferSelect): FilaDeLiga => ({
  ligaId: fila.ligaId,
  ordenId: fila.ordenId,
  lineaDeOrdenId: fila.lineaDeOrdenId,
  documentoDeCompraId: fila.documentoDeCompraId,
  lineaDeDocumentoId: fila.lineaDeDocumentoId,
  cantidad: fila.cantidad,
  total: aCentavos(fila.total),
  costo: aCentavos(fila.costo),
  totalEnMoneda: fila.totalEnMoneda === null ? null : aCentavos(fila.totalEnMoneda),
  signo: fila.signo as 1 | -1,
  repone: fila.repone,
  vigente: fila.vigente,
  facturaDeEntradaId: fila.facturaDeEntradaId,
  ligasDeBodegaPosteriores: fila.ligasDeBodegaPosteriores,
});
