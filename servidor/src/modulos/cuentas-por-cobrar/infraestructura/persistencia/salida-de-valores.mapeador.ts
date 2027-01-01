import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { SalidaDeValores } from '../../dominio/salidas/salida-de-valores.js';
import type { salidasDeValores } from './salidas-de-valores.tablas.js';

export function aSalidaDeValores(fila: typeof salidasDeValores.$inferSelect): SalidaDeValores {
  const { id, anioDeNumero, numero, fecha, destino, banco, cuenta, boleta, estado } = fila;
  const { conceptoId, tipoDeComprobante, numeroDeComprobante, entregadoA, motivo } = fila;
  const { pagoDePlanillaId, anticipoDePlanillaId, pagoDeProveedorId, pagoDeCompraId } = fila;
  return {
    ...{ id, anioDeNumero, numero, fecha, destino, banco, cuenta, boleta, estado },
    ...{ conceptoId, tipoDeComprobante, numeroDeComprobante, entregadoA, motivo },
    ...{
      pagoDePlanillaId,
      anticipoDePlanillaId,
      pagoDeProveedorId,
      pagoDeCompraId,
      efectivoCentavos: aCentavos(fila.efectivo),
    },
  };
}
