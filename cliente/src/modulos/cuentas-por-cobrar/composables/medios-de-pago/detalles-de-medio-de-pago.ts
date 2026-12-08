import { formatearSiNo } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { MedioDePago } from '../../servicios/medios-de-pago.api';

/** Lo que muestra la tarjeta del medio de pago además de nombre, ya con formato. */
export const detallesDeMedioDePago = (registro: MedioDePago): DetalleDeRegistro[] => [
  ...(registro.claveDeSistema ? [{ etiqueta: 'Origen', valor: 'Del sistema' }] : []),
  { etiqueta: 'Es efectivo', valor: formatearSiNo(registro.esEfectivo) },
  { etiqueta: 'Pide referencia', valor: formatearSiNo(registro.pideReferencia) },
];
