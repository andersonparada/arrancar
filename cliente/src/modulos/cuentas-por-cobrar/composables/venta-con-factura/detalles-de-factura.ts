/** Lo que se lee de una venta con factura en su ficha y al anularla. Sin Vue. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CausaDeAnulacionDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import type { Venta } from '../../servicios/ventas.api';

export const SIN_VERIFICAR = 'Transcrita: sin verificar con la SAT';

const CONDICIONES = { contado: 'De contado', credito: 'Al crédito', mixto: 'Mixta' };

/** «A-123», como se lee en la factura. */
export const numeroDeFactura = ({ serie, numero }: { serie: string; numero: string }): string => `${serie}-${numero}`;

/** «la factura A-123» o «el comprobante No. 15», para los mensajes. */
export const nombreDeLaVenta = ({ factura, numeroImpreso, numero }: Venta): string =>
  factura ? `la factura ${numeroDeFactura(factura)}` : `el comprobante No. ${numeroImpreso ?? numero}`;

/** En qué quedó la factura de una venta anulada: ocupada o libre para registrarse de nuevo. */
export function estadoDeLaFactura({ factura, estado }: Venta): string {
  if (factura?.estadoSat === 'anulado') return 'Anulada en la SAT: esa factura no se puede volver a registrar';
  if (estado === 'anulada') return 'Anulada por error de captura: puede registrarla de nuevo';
  return SIN_VERIFICAR;
}

export function detallesDeLaFactura(venta: Venta): DetalleDeRegistro[] {
  const { factura } = venta;
  if (!factura) return [];
  return [
    { etiqueta: 'Cliente', valor: venta.nombreDelCliente },
    { etiqueta: 'Tipo de factura', valor: factura.tipoDte },
    { etiqueta: 'Serie y número', valor: numeroDeFactura(factura) },
    { etiqueta: 'Autorización', valor: factura.autorizacion },
    { etiqueta: 'Fecha de emisión', valor: formatearFecha(factura.fechaDeEmision) },
    { etiqueta: 'Cómo pagó', valor: CONDICIONES[venta.condicion] },
    { etiqueta: 'Total', valor: formatearMonto(venta.total) },
    { etiqueta: 'Estado de la factura', valor: estadoDeLaFactura(venta) },
  ];
}

export const CAUSAS_DE_ANULACION: { valor: CausaDeAnulacionDeFactura; texto: string; ayuda: string }[] = [
  {
    valor: 'error_de_captura',
    texto: 'Se escribió mal',
    ayuda: 'La factura queda libre: puede registrarla de nuevo, ya corregida.',
  },
  {
    valor: 'fel_anulada_en_la_sat',
    texto: 'La factura se anuló en la SAT',
    ayuda: 'La factura queda ocupada: no se vuelve a registrar.',
  },
];
