import type { DatosDeLigaDeVenta, DocumentoParaLigar, ModuloDeDocumentoDeVenta } from '../../servicios/ventas.api';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';

/** Lo que se escribe para ligar el documento de una venta de ganado. */
export interface EdicionDeLiga {
  abierta: boolean;
  /** La venta a la que se liga (su título para la ventana); `null` si la ventana está cerrada. */
  ventaId: string | null;
  ventaTitulo: string;
  modulo: ModuloDeDocumentoDeVenta;
  referencia: string;
  fecha: string;
  /** Los documentos que se pueden elegir del módulo; vacío mientras se cargan o si no hay. */
  documentos: DocumentoParaLigar[];
  /** La referencia del documento elegido de la lista; vacío si se escribe a mano. */
  elegido: string;
}

export const ligaCerrada = (): EdicionDeLiga => ({
  abierta: false,
  ventaId: null,
  ventaTitulo: '',
  modulo: 'libro-de-ventas',
  referencia: '',
  fecha: '',
  documentos: [],
  elegido: '',
});

/** La ayuda del campo según dónde está el documento. */
export const AYUDA_DE_REFERENCIA: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'La autorización FEL de la factura: el código largo que lleva el documento.',
  'cuentas-por-cobrar': 'El número de la venta en Ventas y cobros y la fecha en que se hizo.',
};

/** «A-123 · 05/02/2027 · Juan Pérez · Q1,200.00», sin el monto para quien no ve las ventas. */
export function textoDelDocumento({ numero, fecha, cliente, total, moneda }: DocumentoParaLigar): string {
  const monto = total === null ? [] : [formatearMonto(total, moneda ?? undefined)];
  return [numero, formatearFecha(fecha), cliente, ...monto].join(' · ');
}

/** Las opciones del selector: primero «escribirlo» y después los documentos, los del cliente en su grupo. */
export function opcionesDeDocumentos(documentos: DocumentoParaLigar[]) {
  return [
    { valor: '', texto: 'Escribirlo a mano' },
    ...documentos.map((documento) => ({
      valor: documento.referencia,
      texto: textoDelDocumento(documento),
      grupo: documento.delCliente ? 'De este comprador' : 'Recientes',
    })),
  ];
}

/** La venta contra la que se compara el documento elegido. */
export interface VentaPorComparar {
  clienteId: string | null;
  cliente: string;
  precioTotal?: string | null;
  moneda?: string | null;
}

const NOMBRE_DEL_DOCUMENTO: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'Esta factura es',
  'cuentas-por-cobrar': 'Esta venta de control es',
};

const limpio = (nombre: string) => nombre.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

const esOtroComprador = (documento: DocumentoParaLigar, venta: VentaPorComparar) =>
  !documento.delCliente && limpio(documento.cliente) !== limpio(venta.cliente);

/** El mismo número en otra moneda es otro monto, como lo compara el servidor. */
const esOtroMonto = ({ total, moneda }: DocumentoParaLigar, venta: VentaPorComparar) =>
  total !== null && !!venta.precioTotal && (Number(total) !== Number(venta.precioTotal) || moneda !== venta.moneda);

const conMonto = (cliente: string, monto: string | null | undefined, moneda: string | null | undefined) =>
  monto ? `${cliente} por ${formatearMonto(monto, moneda ?? undefined)}` : cliente;

/** Lo que se pregunta antes de ligar un documento de otro comprador o de otro monto; `null` si coinciden. */
export function preguntaSiNoCoincide(edicion: EdicionDeLiga, venta: VentaPorComparar): string | null {
  const documento = elegidoDe(edicion);
  if (!documento || !(esOtroComprador(documento, venta) || esOtroMonto(documento, venta))) return null;
  const delDocumento = conMonto(documento.cliente, documento.total, documento.moneda);
  const deLaVenta = conMonto(venta.cliente, documento.total && venta.precioTotal, venta.moneda);
  return `${NOMBRE_DEL_DOCUMENTO[edicion.modulo]} de ${delDocumento}. La venta es a ${deLaVenta}. ¿Es la correcta?`;
}

const elegidoDe = ({ documentos, elegido }: EdicionDeLiga) =>
  documentos.find((documento) => documento.referencia === elegido);

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeLiga(edicion: EdicionDeLiga): Record<string, string> {
  const errores: Record<string, string> = {};
  if (elegidoDe(edicion)) return errores;
  const referencia = edicion.referencia.trim();
  if (!referencia) errores.referencia = 'Escriba el dato con que se encuentra el documento.';
  else if (referencia.length > 60) errores.referencia = 'Lleva hasta 60 letras.';
  if (edicion.modulo === 'cuentas-por-cobrar' && !edicion.fecha.trim())
    errores.fecha = 'Escriba la fecha de esa venta: con ella se encuentra en Ventas y cobros.';
  return errores;
}

/** Lo que se manda al servidor; `null` si aún falta algo. La fecha solo viaja (y es obligatoria) en Ventas y cobros. */
export function datosDeLiga(edicion: EdicionDeLiga): DatosDeLigaDeVenta | null {
  if (Object.keys(erroresDeLiga(edicion)).length) return null;
  const elegido = elegidoDe(edicion);
  if (elegido) {
    const fecha = edicion.modulo === 'cuentas-por-cobrar' ? elegido.fecha : null;
    return { modulo: edicion.modulo, referencia: elegido.referencia, fecha };
  }
  return {
    modulo: edicion.modulo,
    referencia: edicion.referencia.trim(),
    fecha: edicion.modulo === 'cuentas-por-cobrar' ? textoONulo(edicion.fecha) : null,
  };
}
