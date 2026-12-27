import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { esCantidadPositiva } from '../compartido/cantidades';
import { errorDelMontoDeNota } from './monto-de-la-nota';
import type { Documento } from '../../servicios/documentos.api';
import type { DatosDeDevolucion, LineaPorRecibir } from '../../servicios/recepciones.api';

/** Lo que entró en una recepción de la factura y se puede devolver al proveedor. */
export interface EntradaDevolvible {
  movimientoId: string;
  articuloNombre: string;
  articuloCodigo: string;
  loteCodigo: string | null;
  bodegaNombre: string | null;
  fecha: string;
  /** Lo que entró, en la unidad base. */
  cantidad: string;
  unidadBaseNombre: string;
  /** Es un renglón del saldo inicial: `cantidad` es lo que queda de él. */
  deSaldoInicial?: boolean;
}

/** Una fila de la devolución: la entrada y cuánto de ella se devuelve (vacío = nada). */
export interface FilaDeDevolucion extends EntradaDevolvible {
  clave: number;
  devolver: string;
}

export interface EdicionDeDevolucion {
  abierta: boolean;
  /** «NC-5 · línea 1», para saber qué nota respalda la devolución. */
  nota: string;
  lineaId: string;
  fecha: string;
  observaciones: string;
  /** Lo que la nota todavía puede cubrir, y cuánto de ella corresponde a lo que sale del saldo inicial. */
  pendiente: string;
  montoDeLaNota: string;
  filas: FilaDeDevolucion[];
}

/** Las entradas de las recepciones vigentes de la factura que corrige la nota, de la más reciente a la más antigua. */
export function entradasDeLaFactura(recepciones: Documento[], facturaId: string | null): EntradaDevolvible[] {
  if (!facturaId) return [];
  return recepciones
    .filter((r) => r.estado === 'vigente' && r.documentoDeCompraId === facturaId)
    .flatMap((recepcion) =>
      recepcion.renglones.map((renglon) => ({
        movimientoId: renglon.movimientoId,
        articuloNombre: renglon.articuloNombre,
        articuloCodigo: renglon.articuloCodigo,
        loteCodigo: renglon.loteCodigo,
        bodegaNombre: recepcion.bodegaNombre,
        fecha: recepcion.fecha,
        cantidad: renglon.cantidad,
        unidadBaseNombre: renglon.unidadBaseNombre,
      })),
    )
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

let siguienteClave = 1;

export const devolucionNueva = (
  nota: LineaPorRecibir,
  entradas: EntradaDevolvible[],
  hoy: string,
): EdicionDeDevolucion => ({
  abierta: true,
  nota: `${nota.documento} · línea ${nota.numeroDeLinea}`,
  lineaId: nota.lineaId,
  fecha: hoy,
  observaciones: '',
  pendiente: nota.pendiente,
  montoDeLaNota: nota.pendiente,
  filas: entradas.map((entrada) => ({ ...entrada, clave: siguienteClave++, devolver: '' })),
});

const filasConCantidad = (edicion: EdicionDeDevolucion) =>
  edicion.filas.filter((fila) => String(fila.devolver ?? '').trim() !== '');

/** Se pide el monto de la nota cuando lo elegido (o todo lo que hay) es del saldo inicial. */
export function pideMontoDeLaNota(edicion: EdicionDeDevolucion): boolean {
  const elegidas = filasConCantidad(edicion);
  return (elegidas.length ? elegidas : edicion.filas).every((fila) => fila.deSaldoInicial);
}

export const datosDeDevolucion = (edicion: EdicionDeDevolucion): DatosDeDevolucion => ({
  fecha: edicion.fecha,
  lineaId: edicion.lineaId,
  observaciones: textoONulo(edicion.observaciones),
  renglones: filasConCantidad(edicion).map((fila) => ({
    movimientoDeEntradaId: fila.movimientoId,
    cantidad: String(fila.devolver).trim(),
    unidadId: null,
  })),
  ...(pideMontoDeLaNota(edicion) ? { montoDeLaNota: String(edicion.montoDeLaNota).trim() } : {}),
});

/** Lo que falta o está mal antes de enviar; el servidor decide lo demás (existencias, meses cerrados, PEPS). */
export function erroresDeDevolucion(edicion: EdicionDeDevolucion): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la devolución.';
  const elegidas = filasConCantidad(edicion);
  if (!elegidas.length) errores.filas = 'Escriba la cantidad que devuelve en al menos una entrada.';
  if (new Set(elegidas.map((fila) => Boolean(fila.deSaldoInicial))).size > 1) {
    errores.filas = 'No mezcle el saldo inicial con lo recibido aquí: haga una devolución por cada uno.';
  }
  const monto = pideMontoDeLaNota(edicion) && errorDelMontoDeNota(edicion.montoDeLaNota, edicion.pendiente);
  if (monto) errores.montoDeLaNota = monto;
  edicion.filas.forEach((fila, indice) => {
    const devolver = String(fila.devolver ?? '').trim();
    if (!devolver) return;
    if (!esCantidadPositiva(devolver)) {
      errores[`filas.${indice}`] = 'Escriba una cantidad mayor que cero, con hasta 4 decimales.';
    } else if (Number(devolver) > Number(fila.cantidad)) {
      errores[`filas.${indice}`] =
        `No puede devolver más de lo que entró (${formatearCantidadDeInventario(fila.cantidad, fila.unidadBaseNombre)}).`;
    }
  });
  return errores;
}

export function resumenDeDevolucion(edicion: EdicionDeDevolucion): string {
  const n = filasConCantidad(edicion).length;
  if (pideMontoDeLaNota(edicion)) {
    return `Saldrá mercadería del saldo inicial a su costo y la nota ${edicion.nota} queda aplicada por ${formatearMonto(edicion.montoDeLaNota)}. La diferencia va al costo de ventas. Si el mes sigue abierto, podrá anularla con un motivo.`;
  }
  return `Saldrá mercadería de ${n === 1 ? '1 entrada' : `${n} entradas`} al costo con que entró; el costo del resto no cambia. La nota ${edicion.nota} queda aplicada por esa devolución. Si el mes sigue abierto, podrá anularla con un motivo.`;
}
