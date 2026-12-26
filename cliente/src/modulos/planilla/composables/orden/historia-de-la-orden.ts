/** Todo lo que pasó con una orden, en orden de fecha: sale de lo que la ficha ya trae. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Autorizacion, ResolucionDeLaOrden } from '../../servicios/embargos.tipos';
import type { Informe } from '../../servicios/informes.api';
import type { PagoDeRetencion } from '../../servicios/retenciones.tipos';
import { tituloDeResolucion } from '../embargos/edicion-de-resolucion';
import { NOMBRES_DE_ESTADO_DE_AUTORIZACION, TITULOS_DE_AUTORIZACION } from '../embargos/textos-de-autorizaciones';
import { tituloDeInforme } from './edicion-de-informe';
import { numeroDelPago } from './numero-del-pago';

export interface Suceso {
  clave: string;
  /** `AAAA-MM-DD` o instante ISO. */
  cuando: string;
  texto: string;
}

export interface PartesDeLaHistoria {
  orden: Pick<Descuento, 'fechaDeNotificacion'>;
  resoluciones: readonly ResolucionDeLaOrden[];
  autorizaciones: readonly Autorizacion[];
  informes: readonly Informe[];
  pagos: readonly PagoDeRetencion[];
}

const deLaRecepcion = ({ fechaDeNotificacion }: PartesDeLaHistoria['orden']): Suceso[] =>
  fechaDeNotificacion ? [{ clave: 'recepcion', cuando: fechaDeNotificacion, texto: 'Se recibió la orden.' }] : [];

const deResolucion = (r: ResolucionDeLaOrden): Suceso => ({
  clave: `resolucion-${r.id}`,
  cuando: r.recibidaEl,
  texto: `Resolución: ${tituloDeResolucion(r)}${r.anulada ? ' (anulada)' : ''}.`,
});

const deAutorizacion = (a: Autorizacion): Suceso[] => [
  {
    clave: `solicitud-${a.id}`,
    cuando: a.solicitadaEn,
    texto: `${a.solicitadaPorNombre} pidió: ${TITULOS_DE_AUTORIZACION[a.tipo]}.`,
  },
  ...(a.resueltaEn
    ? [
        {
          clave: `resuelta-${a.id}`,
          cuando: a.resueltaEn,
          texto: `${TITULOS_DE_AUTORIZACION[a.tipo]}: ${NOMBRES_DE_ESTADO_DE_AUTORIZACION[a.estado]} por ${a.resueltaPorNombre ?? 'alguien que no consta'}.`,
        },
      ]
    : []),
];

const deInforme = (i: Informe): Suceso => ({
  clave: `informe-${i.id}`,
  cuando: i.fecha,
  texto: `Informe al juzgado: ${tituloDeInforme(i)}${i.estado === 'anulado' ? ' (anulado)' : ''}.`,
});

function dePago(p: PagoDeRetencion): Suceso[] {
  const monto = p.monto === null ? '' : ` de ${formatearMonto(p.monto)}`;
  const pago = { clave: `pago-${p.id}`, cuando: p.fecha, texto: `Pago ${numeroDelPago(p)}${monto}.` };
  if (!p.fechaDeAnulacion) return [pago];
  return [
    pago,
    {
      clave: `anulado-${p.id}`,
      cuando: p.fechaDeAnulacion,
      texto: `Se anuló el pago ${numeroDelPago(p)}.`,
    },
  ];
}

/** Lo más reciente primero. */
export function historiaDeLaOrden(partes: PartesDeLaHistoria): Suceso[] {
  return [
    ...deLaRecepcion(partes.orden),
    ...partes.resoluciones.map(deResolucion),
    ...partes.autorizaciones.flatMap(deAutorizacion),
    ...partes.informes.map(deInforme),
    ...partes.pagos.flatMap(dePago),
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
}
