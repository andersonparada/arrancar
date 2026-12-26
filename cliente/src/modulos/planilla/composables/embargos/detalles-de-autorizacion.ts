import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { DetalleDeAutorizacion, Resolucion } from '../../servicios/embargos.tipos';
import { NOMBRES_DE_CLASE, NOMBRES_DE_ESTADO } from '../descuentos/textos-de-descuentos';
import { NOMBRES_DE_DESTINO, NOMBRES_DE_FIRMEZA, tituloDeResolucion } from './edicion-de-resolucion';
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
    dato('Se entrega', orden.receptorOrdenado ? `${entrega}: ${orden.receptorOrdenado}` : entrega, true),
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

/** Sin `orden`, ninguna es «esta»: así se muestra una resolución que comparten varias solicitudes. */
type OrdenesDeLaPersona = Pick<DetalleDeAutorizacion, 'otrasOrdenes'> & { orden: Descuento | null };

function nombreDeLaOrden(id: string, { orden, otrasOrdenes }: OrdenesDeLaPersona): string {
  const hallada = [...(orden ? [orden] : []), ...otrasOrdenes].find((una) => una.id === id);
  if (!hallada) return 'Otra orden de la persona';
  const nombre = `${NOMBRES_DE_CLASE[hallada.clase]}, expediente ${hallada.expediente ?? '—'}`;
  return id === orden?.id ? `Esta orden (${nombre})` : nombre;
}

/** Las órdenes que nombra además de la de su ficha, separando las que favorece; la de su ficha si es otra. */
function ordenesQueNombra(resolucion: Resolucion, ordenes: OrdenesDeLaPersona): DetalleDeRegistro[] {
  const lista = (etiqueta: string, ids: string[]) =>
    ids.length ? [dato(etiqueta, ids.map((id) => nombreDeLaOrden(id, ordenes)).join('; '), true)] : [];
  const con = (favorecida: boolean) =>
    resolucion.otrasOrdenes.filter((una) => una.favorecida === favorecida).map((una) => una.descuentoId);
  const ficha = resolucion.descuentoId === ordenes.orden?.id ? [] : [resolucion.descuentoId];
  const favorecidaLaFicha = resolucion.favoreceAEsta ? [resolucion.descuentoId] : [];
  return [
    ...lista('Registrada en la orden', ficha),
    ...lista('Favorece a', [...favorecidaLaFicha, ...con(true)]),
    ...lista('Además nombra', con(false)),
  ];
}

export function detallesDeLaResolucion(resolucion: Resolucion, ordenes: OrdenesDeLaPersona): DetalleDeRegistro[] {
  const destino = resolucion.destinoDeLoRetenido;
  return [
    dato('Resolución', tituloDeResolucion(resolucion), true),
    dato('Recibida el', formatearFecha(resolucion.recibidaEl)),
    dato('Recibió', resolucion.recibidaPor),
    ...(resolucion.dejaDeRetenerDesde
      ? [dato('Deja de retener desde', formatearFecha(resolucion.dejaDeRetenerDesde))]
      : []),
    ...(destino ? [dato('Lo retenido', NOMBRES_DE_DESTINO[destino])] : []),
    ...(resolucion.firmeza ? [dato('Firmeza', NOMBRES_DE_FIRMEZA[resolucion.firmeza])] : []),
    ...ordenesQueNombra(resolucion, ordenes),
    ...(resolucion.notas ? [dato('Notas', resolucion.notas, true)] : []),
  ];
}
