import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearFecha,
  formatearFechaHora,
  formatearMonto,
  formatearOpcion,
  formatearSiNo,
  formatearTexto,
  formatearNit,
} from '@/modulos/core/utilidades/formato';
import type {
  DocumentoEnLista,
  EstadoDeDocumento,
  FichaDeDocumento,
  LineaDeDocumento,
} from '../../servicios/documentos.api';
import {
  textoDeCausa,
  DESTINOS_DE_DOCUMENTO,
  MOTIVOS_SIN_CREDITO,
  TIPOS_DE_DOCUMENTO,
} from '../../textos-de-documentos';
import { esMonedaExtranjera } from './moneda-del-documento';
import { etiquetaDePeriodo } from './filtros-de-documentos';
import { textoDeLaClaseDeCargo } from './notas-de-debito';

type Identificable = { tipo: DocumentoEnLista['tipo']; serie: string | null; numero: string };

/** «Factura A-123» o «Nota de crédito 45» (sin serie). */
export function tituloDeDocumento({ tipo, serie, numero }: Identificable): string {
  return `${TIPOS_DE_DOCUMENTO[tipo]} ${serie ? `${serie}-${numero}` : numero}`;
}

export const textoDeEstado = (estado: EstadoDeDocumento): string => (estado === 'vigente' ? 'Vigente' : 'Anulado');

export const tonoDeEstado = (estado: EstadoDeDocumento): 'campo' | 'rojo' => (estado === 'vigente' ? 'campo' : 'rojo');

const DIA = 86_400_000;

/** «Sin factura hace 38 días» en un recibo vigente que la espera; nulo en lo demás. */
export function textoSinFactura(documento: DocumentoEnLista, hoy: Date = new Date()): string | null {
  if (documento.tipo !== 'recibo' || documento.estado !== 'vigente' || documento.factura) return null;
  const [anio, mes, dia] = documento.fechaEmision.split('-').map(Number);
  const hoySinHora = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const dias = Math.max(0, Math.round((hoySinHora - Date.UTC(anio!, mes! - 1, dia)) / DIA));
  if (dias === 0) return 'Sin factura desde hoy';
  return `Sin factura hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

/** Los datos de una tarjeta de la lista, con formato. */
export function detallesDeTarjeta(documento: DocumentoEnLista): DetalleDeRegistro[] {
  const enOtraMoneda = esMonedaExtranjera(documento.moneda)
    ? [{ etiqueta: 'Total en su moneda', valor: formatearMonto(documento.totalEnMoneda, documento.moneda) }]
    : [];
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(documento.fechaEmision) },
    ...enOtraMoneda,
    {
      etiqueta: esMonedaExtranjera(documento.moneda) ? 'Total en quetzales' : 'Total',
      valor: formatearMonto(documento.total),
    },
    { etiqueta: 'Retenido', valor: formatearMonto(documento.retenido) },
    { etiqueta: 'Neto a pagar', valor: formatearMonto(documento.netoAPagar) },
  ];
}

/** Los datos del encabezado de la ficha; lo que no se llenó se omite. */
export function detallesDeEncabezado(ficha: FichaDeDocumento): DetalleDeRegistro[] {
  const motivoDeLaFactura = ficha.motivoDeLaFactura ? MOTIVOS_SIN_CREDITO[ficha.motivoDeLaFactura] : null;
  const detalles: [string, string | null][] = [
    ['Emisor', ficha.nombreEmisor],
    ['NIT del emisor', ficha.nitEmisor && formatearNit(ficha.nitEmisor)],
    ['Tipo', TIPOS_DE_DOCUMENTO[ficha.tipo]],
    ['Código SAT', ficha.tipoDte ?? null],
    ['Serie', ficha.serie],
    ['Número', ficha.numero],
    ['Autorización FEL', ficha.autorizacionFel],
    ['NIT del receptor', ficha.nitReceptor && formatearNit(ficha.nitReceptor)],
    ['Fecha de emisión', formatearFecha(ficha.fechaEmision)],
    ['Moneda', esMonedaExtranjera(ficha.moneda) ? ficha.moneda : null],
    ['Fecha de recepción', formatearFecha(ficha.fechaRecepcion)],
    ['Período del libro', etiquetaDePeriodo(ficha.periodo)],
    ['Destino', formatearOpcion(DESTINOS_DE_DOCUMENTO, ficha.destino)],
    ['Se muestra en reportes SAT', formatearSiNo(ficha.muestraEnReportesSat)],
    ['Clase de cargo', textoDeLaClaseDeCargo(ficha.claseDeCargo)],
    ['Motivo de la factura', motivoDeLaFactura],
    ['Observaciones', ficha.observaciones],
  ];
  return detalles
    .filter(([, valor]) => valor !== null && valor !== '')
    .map(([etiqueta, valor]) => ({ etiqueta, valor: formatearTexto(valor) }));
}

/** Los datos de la anulación de un registro anulado. */
export function detallesDeAnulacion(ficha: FichaDeDocumento): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Anulado el', valor: formatearFechaHora(ficha.anuladoEn) },
    { etiqueta: 'Causa', valor: ficha.causaDeAnulacion ? textoDeCausa(ficha.causaDeAnulacion, ficha.tipo) : '—' },
    { etiqueta: 'Motivo', valor: formatearTexto(ficha.motivoDeAnulacion) },
    {
      etiqueta: 'Anulado por',
      valor: ficha.anuladoPorNombre ?? (ficha.anuladoPor ? 'Usuario no disponible' : '—'),
    },
  ];
}

const aCentavos = (monto: string): number => Math.round(Number(monto) * 100);

/** La suma de montos en texto, sin errores de redondeo. */
export const sumarMontos = (montos: string[]): string =>
  (montos.reduce((suma, monto) => suma + aCentavos(monto), 0) / 100).toFixed(2);

/** Lo retenido en total, para el resumen de totales. */
export const totalRetenido = (ficha: Pick<FichaDeDocumento, 'retenciones'>): string =>
  sumarMontos(ficha.retenciones.map((retencion) => retencion.monto));

/** Cómo se llama el concepto de una línea: su nombre si se conoce; si no, la descripción. */
export function nombreDeLinea(linea: LineaDeDocumento, conceptos: Map<string, string>): string {
  const concepto = conceptos.get(linea.conceptoId);
  if (concepto && linea.descripcion) return `${concepto}: ${linea.descripcion}`;
  return concepto ?? linea.descripcion ?? 'Concepto';
}

/** Los montos de una línea; IDP, exento y otros impuestos solo si los hay. */
export function cifrasDeLinea(linea: LineaDeDocumento): { etiqueta: string; valor: string }[] {
  const opcionales = [
    { etiqueta: linea.idpEscrito ? 'IDP (el de la factura)' : 'IDP', valor: linea.idp },
    { etiqueta: 'Exento', valor: linea.exento },
    { etiqueta: 'Otros impuestos', valor: linea.otrosImpuestos },
  ].filter(({ valor }) => aCentavos(valor) !== 0);
  return [
    { etiqueta: 'Total', valor: linea.total },
    { etiqueta: 'Base (sin IVA)', valor: linea.base },
    { etiqueta: 'IVA', valor: linea.iva },
    { etiqueta: 'IVA no acreditable', valor: linea.ivaNoAcreditable },
    ...opcionales,
    { etiqueta: 'Costo', valor: linea.costo },
  ];
}
