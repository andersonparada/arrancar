/** Los datos que la ficha muestra de una venta con factura electrónica. Sin Vue. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import type { Venta } from '../../servicios/ventas.api';
import { numeroDeLaFactura } from './mensajes-de-factura';

const CONDICIONES = { contado: 'De contado', credito: 'Al crédito', mixto: 'Mixta' };

const aNombreDe = ({ receptor }: FacturaElectronica) =>
  receptor.clase === 'cf'
    ? `${receptor.nombre} (CF)`
    : `${receptor.nombre} (${receptor.clase.toUpperCase()} ${receptor.identificacion})`;

export function detallesDeLaVentaCertificada(venta: Venta, factura: FacturaElectronica): DetalleDeRegistro[] {
  const { documento } = factura;
  return [
    { etiqueta: 'Cliente', valor: venta.nombreDelCliente },
    { etiqueta: 'Factura a nombre de', valor: aNombreDe(factura) },
    ...(documento
      ? [
          { etiqueta: 'Serie y número', valor: numeroDeLaFactura(factura)! },
          { etiqueta: 'Autorización', valor: documento.autorizacion },
        ]
      : []),
    { etiqueta: 'Fecha de la venta', valor: formatearFecha(venta.fecha) },
    { etiqueta: 'Cómo paga', valor: CONDICIONES[venta.condicion] },
    { etiqueta: 'Total', valor: formatearMonto(venta.total) },
  ];
}
