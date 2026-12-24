import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DocumentoPorCobrar, EstadoDeDocumento } from '../servicios/tipos';
import { nombreDelTipo, NOMBRES_DE_ORIGEN, numeroDeDocumento } from '../textos';

type Tono = 'campo' | 'trigo' | 'tierra' | 'rojo';

type DocumentoPorNombrar = Pick<DocumentoPorCobrar, 'tipo' | 'serie' | 'numero' | 'reciboDeOrigen'>;

/** «Factura A-123», «Nota de crédito 45» o «Dinero devuelto 12/2026 (recibo CV-88)». */
export function tituloDeDocumento(documento: DocumentoPorNombrar) {
  return `${nombreDelTipo(documento.tipo)} ${numeroDeDocumento(documento)}`;
}

export const textoDeEstado = (estado: EstadoDeDocumento): string =>
  ({ vigente: 'Vigente', anulado: 'Anulado', sustituido: 'Sustituido' })[estado];

export const tonoDeEstado = (estado: EstadoDeDocumento): Tono =>
  ({ vigente: 'campo', anulado: 'rojo', sustituido: 'tierra' })[estado] as Tono;

const fechaODeGuion = (fecha: string | null): string => (fecha ? formatearFecha(fecha) : '—');

/** Los datos que se ven en la tarjeta de la lista. */
export function detallesDeLista(documento: DocumentoPorCobrar): DetalleDeRegistro[] {
  const esCargo = documento.clase === 'cargo';
  return [
    { etiqueta: 'Emisión', valor: fechaODeGuion(documento.fechaEmision) },
    { etiqueta: esCargo ? 'Vence' : 'Clase', valor: esCargo ? fechaODeGuion(documento.vencimiento) : 'A favor' },
    { etiqueta: 'Total', valor: formatearMonto(documento.total) },
    { etiqueta: esCargo ? 'Saldo por cobrar' : 'Libre para aplicar', valor: formatearMonto(documento.saldo) },
  ];
}

/** Los datos de la ficha. */
export function detallesDeFicha(documento: DocumentoPorCobrar): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Cliente', valor: documento.clienteNombre },
    { etiqueta: 'Tipo', valor: nombreDelTipo(documento.tipo) },
    { etiqueta: 'Número', valor: numeroDeDocumento({ serie: documento.serie, numero: documento.numero }) },
    { etiqueta: 'Origen', valor: NOMBRES_DE_ORIGEN[documento.origen] ?? documento.origen },
    { etiqueta: 'Fecha de emisión', valor: fechaODeGuion(documento.fechaEmision) },
    { etiqueta: 'Vencimiento', valor: fechaODeGuion(documento.vencimiento) },
    ...(documento.ingresadoEl
      ? [{ etiqueta: 'Ingresado a la cartera', valor: `el ${formatearFecha(documento.ingresadoEl)}` }]
      : []),
  ];
}

/** En un saldo inicial, lo que ya venía cobrado o aplicado cuando se cargó; sin nada, no sale. */
function detalleDeLoAnterior({ clase, rebajadoAntesDelInicio }: DocumentoPorCobrar): DetalleDeRegistro[] {
  if (!rebajadoAntesDelInicio || rebajadoAntesDelInicio === '0.00') return [];
  const hecho = clase === 'cargo' ? 'Cobrado o rebajado' : 'Aplicado';
  return [{ etiqueta: `${hecho} antes de la fecha de inicio`, valor: formatearMonto(rebajadoAntesDelInicio) }];
}

/** Los montos de la ficha; en un abono, lo «aplicado» es lo que ya repartió entre cargos. */
export function detallesDeMontos(documento: DocumentoPorCobrar): DetalleDeRegistro[] {
  const esCargo = documento.clase === 'cargo';
  return [
    { etiqueta: 'Total', valor: formatearMonto(documento.total) },
    ...detalleDeLoAnterior(documento),
    { etiqueta: esCargo ? 'Cobrado o rebajado' : 'Aplicado a cargos', valor: formatearMonto(documento.aplicado) },
    { etiqueta: esCargo ? 'Saldo por cobrar' : 'Libre para aplicar', valor: formatearMonto(documento.saldo) },
  ];
}

/** La contraseña del cliente, si la hay. */
export function detallesDeContrasena(documento: DocumentoPorCobrar): DetalleDeRegistro[] {
  if (documento.clase !== 'cargo') return [];
  if (!documento.contrasenaDelCliente) return [{ etiqueta: 'Contraseña del cliente', valor: 'Sin contraseña' }];
  return [
    { etiqueta: 'Contraseña del cliente', valor: documento.contrasenaDelCliente },
    { etiqueta: 'Fecha de la contraseña', valor: fechaODeGuion(documento.fechaDeContrasena) },
    { etiqueta: 'Fecha probable de pago', valor: fechaODeGuion(documento.fechaProbableDePago) },
  ];
}
