/** A dónde vuelve la ficha de una venta según de dónde se llegó. Sin Vue. */
import type { Venta } from '../../servicios/ventas.api';
import { VENTANAS_CUENTAS_POR_COBRAR as textos } from '../../textos';

const hacia = (titulo: string, name: string) => ({ texto: `Volver a ${titulo}`, ruta: { name } });

interface Llegada {
  /** `ventas` o `por-certificar` cuando se llegó desde esa lista. */
  de: unknown;
  puedeTranscribir: boolean;
}

export function volverDeLaVenta(venta: Venta | null, { de, puedeTranscribir }: Llegada) {
  if (de === 'ventas') return hacia(textos.ventas.titulo, 'cuentas-por-cobrar.ventas');
  if (de === 'por-certificar') return hacia('Facturas por certificar', 'facturacion-fel.por-certificar');
  // La certificada en el Mostrador también lleva factura, pero no vino de «Venta con factura».
  const transcrita = !!venta?.factura && !venta.facturaElectronica && !venta.soloQuedaElXml;
  return transcrita && puedeTranscribir
    ? hacia(textos.ventaConFactura.titulo, 'cuentas-por-cobrar.venta-con-factura')
    : hacia(textos.mostrador.titulo, 'cuentas-por-cobrar.mostrador');
}
