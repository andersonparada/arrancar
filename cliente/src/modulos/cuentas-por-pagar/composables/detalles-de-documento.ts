import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DocumentoPorPagar, EstadoDeDocumento, FichaDelDocumento } from '../servicios/tipos';
import { nombreDelEstadoDePago } from './pagos/detalles-de-pago';
import { etiquetaDeComprometido, hayMontoPositivo } from './comprometido';
import { detallesDeMonedaDelDocumento } from './moneda-del-documento';
import { CAUSAS_DE_ANULACION, ESTADOS_DE_DOCUMENTO, TIPOS_DE_DOCUMENTO } from '../textos';

type Identificable = Pick<DocumentoPorPagar, 'tipo' | 'serie' | 'numero'>;
type Tono = 'campo' | 'trigo' | 'tierra' | 'rojo';

/** «Factura A-123» o «Nota de crédito 45» (sin serie). */
export function tituloDeDocumento({ tipo, serie, numero }: Identificable): string {
  return `${TIPOS_DE_DOCUMENTO[tipo]} ${serie ? `${serie}-${numero}` : numero}`;
}

export const textoDeEstado = (estado: EstadoDeDocumento): string => ESTADOS_DE_DOCUMENTO[estado];

const TONOS_DE_ESTADO: Record<EstadoDeDocumento, Tono> = {
  pendiente: 'tierra',
  registrado: 'trigo',
  autorizado: 'campo',
  anulado: 'rojo',
};

export const tonoDeEstado = (estado: EstadoDeDocumento): Tono => TONOS_DE_ESTADO[estado];

/** El saldo de una nota de crédito es lo que queda a favor de la empresa. */
export const etiquetaDelSaldo = ({ clase }: Pick<DocumentoPorPagar, 'clase'>): string =>
  clase === 'abono' ? 'Saldo a favor' : 'Saldo';

/** Los datos de una tarjeta de la bandeja: lo necesario para decidir el vencimiento. */
export function detallesDeBandeja(documento: DocumentoPorPagar): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Emisión', valor: formatearFecha(documento.fechaEmision) },
    { etiqueta: 'Recepción', valor: formatearTexto(fechaONulo(documento.fechaRecepcion)) },
    { etiqueta: 'Total', valor: formatearMonto(documento.total, documento.moneda) },
    { etiqueta: 'Neto a pagar', valor: formatearMonto(documento.neto, documento.moneda) },
  ];
}

/** Lo pagado y, si hay un cheque posfechado, lo comprometido con su fecha: solo en un cargo vigente. */
function montosDePago(documento: DocumentoPorPagar): DetalleDeRegistro[] {
  if (documento.clase !== 'cargo' || documento.estado === 'anulado') return [];
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Pagado', valor: formatearMonto(documento.pagado, documento.moneda) },
  ];
  if (hayMontoPositivo(documento.comprometido)) {
    detalles.push({
      etiqueta: etiquetaDeComprometido(documento.comprometidoHasta, documento.chequesPosfechados),
      valor: formatearMonto(documento.comprometido, documento.moneda),
    });
  }
  return detalles;
}

/** El saldo (la deuda) y, si parte está comprometida, lo que todavía se puede pagar. */
function montosDeSaldo(documento: DocumentoPorPagar): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: etiquetaDelSaldo(documento), valor: formatearMonto(documento.saldo, documento.moneda) },
  ];
  if (documento.clase === 'cargo' && hayMontoPositivo(documento.comprometido)) {
    detalles.push({ etiqueta: 'Disponible', valor: formatearMonto(documento.disponible, documento.moneda) });
  }
  return detalles;
}

/** En una tarjeta: solo la moneda y lo que equivale el total en quetzales (el tipo está en la ficha). */
const detallesDeMonedaEnLista = (documento: DocumentoPorPagar): DetalleDeRegistro[] =>
  detallesDeMonedaDelDocumento(documento).filter(({ etiqueta }) => etiqueta !== 'Tipo de cambio');

/** Los datos de una tarjeta de la lista, con lo pagado y el saldo. */
export function detallesDeLista(documento: DocumentoPorPagar): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Emisión', valor: formatearFecha(documento.fechaEmision) },
    { etiqueta: 'Vence', valor: documento.vencimiento ? formatearFecha(documento.vencimiento) : '—' },
    { etiqueta: 'Neto a pagar', valor: formatearMonto(documento.neto, documento.moneda) },
    ...detallesDeMonedaEnLista(documento),
    ...montosDePago(documento),
    ...montosDeSaldo(documento),
  ];
}

const fechaONulo = (fecha: string | null): string | null => (fecha ? formatearFecha(fecha) : null);

const vencimientoEnLaFicha = (ficha: FichaDelDocumento): string | null =>
  ficha.vencimiento ? `${formatearFecha(ficha.vencimiento)}${ficha.vencido ? ' (vencido)' : ''}` : null;

/** Los datos del encabezado de la ficha; el vencimiento de una nota de crédito no se muestra. */
/** «Contraseña 2026-15»: lo que dice la etiqueta de un documento que está en una contraseña vigente. */
export const etiquetaDeContrasena = (contrasena: { numero: string }): string => `Contraseña ${contrasena.numero}`;

export function detallesDeFicha(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Proveedor', valor: ficha.proveedorNombre },
    { etiqueta: 'Tipo', valor: TIPOS_DE_DOCUMENTO[ficha.tipo] },
    { etiqueta: 'Serie y número', valor: ficha.serie ? `${ficha.serie}-${ficha.numero}` : ficha.numero },
    { etiqueta: 'Fecha de emisión', valor: formatearFecha(ficha.fechaEmision) },
  ];
  if (ficha.origen === 'saldo_inicial') {
    detalles.push({ etiqueta: 'Origen', valor: 'Saldo inicial' });
    if (ficha.referencia) detalles.push({ etiqueta: 'Referencia (sistema anterior)', valor: ficha.referencia });
  } else {
    detalles.push({ etiqueta: 'Fecha de recepción', valor: formatearTexto(fechaONulo(ficha.fechaRecepcion)) });
  }
  if (ficha.clase === 'cargo') detalles.push({ etiqueta: 'Vence', valor: formatearTexto(vencimientoEnLaFicha(ficha)) });
  if (ficha.facturaDelRecibo) detalles.push({ etiqueta: 'Con factura', valor: ficha.facturaDelRecibo });
  detalles.push({ etiqueta: 'Estado', valor: textoDeEstado(ficha.estado) });
  if (ficha.estadoDePago)
    detalles.push({ etiqueta: 'Estado de pago', valor: nombreDelEstadoDePago(ficha.estadoDePago) });
  if (ficha.contrasena) detalles.push({ etiqueta: 'Contraseña de pago', valor: ficha.contrasena.numero });
  return detalles;
}

/** Solo en un saldo inicial: lo que se debía al arrancar, lo anterior ya descontado y las retenciones sin practicar. */
function montosAlInicio(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  if (ficha.origen !== 'saldo_inicial') return [];
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Saldo al inicio', valor: formatearMonto(ficha.saldoAlInicio, ficha.moneda) },
  ];
  if (ficha.anterioresAlInicio) {
    detalles.push({
      etiqueta: 'Pagos y notas anteriores a la fecha de inicio',
      valor: formatearMonto(ficha.anterioresAlInicio, ficha.moneda),
    });
  }
  if (ficha.retencionesPorPracticar) {
    detalles.push({
      etiqueta: 'Retenciones por practicar',
      valor: formatearMonto(ficha.retencionesPorPracticar, ficha.moneda),
    });
  }
  return detalles;
}

/** Los montos de la ficha: de dónde sale lo que se debe. */
export function detallesDeMontos(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  return [
    ...detallesDeMonedaDelDocumento(ficha),
    ...montosAlInicio(ficha),
    { etiqueta: 'Total', valor: formatearMonto(ficha.total, ficha.moneda) },
    { etiqueta: 'Retenciones', valor: formatearMonto(ficha.retenciones, ficha.moneda) },
    { etiqueta: 'Neto a pagar', valor: formatearMonto(ficha.neto, ficha.moneda) },
    ...montosAplicadosYAjustados(ficha),
    ...montosDeSaldo(ficha),
  ];
}

/** Lo que le rebajaron las notas y lo que se le pagó; el cheque posfechado se muestra aparte, como comprometido. */
function montosDeUnCargo(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Aplicado (notas de crédito)', valor: formatearMonto(ficha.aplicado, ficha.moneda) },
    ...montosDePago(ficha),
  ];
}

/** En una nota de crédito: aplicado + ajustado + saldo a favor = total; en un cargo, lo que le aplicaron las notas. */
function montosAplicadosYAjustados(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  if (ficha.clase !== 'abono') return montosDeUnCargo(ficha);
  return [
    { etiqueta: 'Aplicado a otros documentos', valor: formatearMonto(ficha.aplicado, ficha.moneda) },
    { etiqueta: 'Ajustado (dado de baja)', valor: formatearMonto(ficha.ajustado, ficha.moneda) },
    { etiqueta: 'Reintegrado por el proveedor', valor: formatearMonto(ficha.reintegrado, ficha.moneda) },
  ];
}

/** Cuándo se completó y se autorizó; lo que aún no pasó se omite. */
export function detallesDeSeguimiento(ficha: FichaDelDocumento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (ficha.registradoEn) detalles.push({ etiqueta: 'Completado el', valor: formatearFechaHora(ficha.registradoEn) });
  if (ficha.autorizadoEn) detalles.push({ etiqueta: 'Autorizado el', valor: formatearFechaHora(ficha.autorizadoEn) });
  if (ficha.autorizacionPropia) {
    detalles.push({ etiqueta: 'Autorización', valor: 'La dio quien lo ingresó o lo completó' });
  }
  return detalles;
}

/** El bloque «Anulación»: causa, motivo, quién y cuándo; vacío si el documento no está anulado. */
export function detallesDeAnulacion(ficha: Pick<FichaDelDocumento, 'anulacion'>): DetalleDeRegistro[] {
  const anulacion = ficha.anulacion;
  if (!anulacion) return [];
  return [
    { etiqueta: 'Causa', valor: formatearTexto(anulacion.causa ? CAUSAS_DE_ANULACION[anulacion.causa] : null) },
    { etiqueta: 'Motivo', valor: formatearTexto(anulacion.motivo) },
    {
      etiqueta: 'Anulado por',
      valor: anulacion.anuladoPorNombre ?? (anulacion.anuladoPor ? 'Usuario no disponible' : '—'),
    },
    { etiqueta: 'Anulado el', valor: anulacion.anuladoEn ? formatearFechaHora(anulacion.anuladoEn) : '—' },
  ];
}
