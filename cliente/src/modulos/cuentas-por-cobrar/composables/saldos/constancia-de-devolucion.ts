import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConstanciaDeDevolucion } from '../../servicios/tipos-de-saldos';
import { NOMBRES_DE_MEDIOS } from './medios-de-devolucion';

export const LEYENDA_DE_LA_CONSTANCIA = 'Constancia de control interno. No es factura ni nota de crédito.';

/** Lo que se llena a mano al firmar: el sistema no guarda el DPI ni la huella. */
export const EN_BLANCO = [
  'En calidad de (si el cliente es una empresa, su cargo)',
  'Autorización con que recibe',
  'DPI',
  'Firma',
  'Huella',
  'Testigo (nombre y firma)',
];

export interface DatoDeLaConstancia {
  etiqueta: string;
  valor: string;
}

const dato = (etiqueta: string, valor: string | null | undefined): DatoDeLaConstancia[] =>
  valor ? [{ etiqueta, valor }] : [];

function quienes(hoja: ConstanciaDeDevolucion): DatoDeLaConstancia[] {
  const autorizo = hoja.laHizoElDueno
    ? `${hoja.autorizadoPor ?? ''} (dueño, sin otra persona)`.trim()
    : hoja.autorizadoPor;
  return [
    ...dato('Entregó el dinero', hoja.entregadoPor ?? hoja.registradaPorNombre),
    ...dato('Registró', hoja.entregadoPor ? hoja.registradaPorNombre : null),
    ...dato('Autorizó', autorizo),
    ...dato('Recibe', hoja.recibidoPor),
  ];
}

/** Los datos impresos de la hoja, en el orden en que se leen. */
export function datosDeLaConstancia(hoja: ConstanciaDeDevolucion): DatoDeLaConstancia[] {
  const nota = hoja.nombreDelClienteEsElActual ? ' (nombre actual del cliente)' : '';
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(hoja.fecha) },
    { etiqueta: 'Cliente', valor: `${hoja.clienteNombre}${nota}` },
    { etiqueta: 'La suma de', valor: `${hoja.montoEnLetras} (${formatearMonto(hoja.monto)})` },
    { etiqueta: 'Cómo se devuelve', valor: NOMBRES_DE_MEDIOS[hoja.medio] },
    ...dato('Referencia', hoja.referencia),
    { etiqueta: 'Motivo', valor: hoja.motivo },
    ...quienes(hoja),
  ];
}
