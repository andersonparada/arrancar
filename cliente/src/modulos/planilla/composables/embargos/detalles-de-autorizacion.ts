import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Resolucion } from '../../servicios/embargos.tipos';
import { NOMBRES_DE_CLASE, NOMBRES_DE_ESTADO } from '../descuentos/textos-de-descuentos';
import { NOMBRES_DE_DESTINO, tituloDeResolucion } from './edicion-de-resolucion';
import { NOMBRES_DE_ENTREGA } from './textos-del-oficio';

/** «Q300.00 por planilla», «10 % de la base» o «hasta Q500.00 al mes». */
export function loQueSeRetiene({ forma, cuota, porcentaje }: Descuento): string {
  if (forma === 'porcentaje') return `${formatearCantidad(porcentaje, '%')} de la base`;
  return forma === 'monto_mensual' ? `hasta ${formatearMonto(cuota)} al mes` : `${formatearMonto(cuota)} por planilla`;
}

const dato = (etiqueta: string, valor: string, largo = false): DetalleDeRegistro => ({ etiqueta, valor, largo });

function delOficio({ orden }: Descuento): DetalleDeRegistro[] {
  if (!orden) return [];
  if (orden.porCompletar) return [dato('Datos del oficio', 'Sin completar', true)];
  const entrega = orden.entregaOrdenada ? NOMBRES_DE_ENTREGA[orden.entregaOrdenada] : '—';
  return [
    dato('Oficio', `${orden.oficioNumero ?? 'sin número'} del ${formatearFecha(orden.oficioFecha)}`),
    dato('Recibió', formatearTexto(orden.recibidaPor)),
    dato('Se entrega', `${entrega}: ${formatearTexto(orden.receptorOrdenado)}`, true),
  ];
}

export function detallesDeLaOrden(orden: Descuento, persona: string): DetalleDeRegistro[] {
  return [
    dato('Persona', persona, true),
    dato('Clase', NOMBRES_DE_CLASE[orden.clase]),
    dato('Estado', NOMBRES_DE_ESTADO[orden.estado]),
    dato('Juzgado', formatearTexto(orden.juzgado), true),
    dato('Expediente', formatearTexto(orden.expediente)),
    dato('Recibida el', formatearFecha(orden.fechaDeNotificacion)),
    dato('Se retiene', loQueSeRetiene(orden)),
    dato('Retenido en planillas', formatearMonto(orden.descontado)),
    dato('Beneficiario', formatearTexto(orden.beneficiario?.nombre), true),
    ...delOficio(orden),
  ];
}

export function detallesDeLaResolucion(resolucion: Resolucion): DetalleDeRegistro[] {
  const destino = resolucion.destinoDeLoRetenido;
  return [
    dato('Resolución', tituloDeResolucion(resolucion), true),
    dato('Recibida el', formatearFecha(resolucion.recibidaEl)),
    dato('Recibió', resolucion.recibidaPor),
    ...(resolucion.dejaDeRetenerDesde
      ? [dato('Deja de retener desde', formatearFecha(resolucion.dejaDeRetenerDesde))]
      : []),
    ...(destino ? [dato('Lo retenido', NOMBRES_DE_DESTINO[destino])] : []),
    ...(resolucion.notas ? [dato('Notas', resolucion.notas, true)] : []),
  ];
}
