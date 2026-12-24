import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { ConsultaDeDocumentos, DocumentoEnLista, TipoDeDocumento } from '../../servicios/documentos.api';
import type { DatosDeRetencionInformada, ReglaInformable } from '../../servicios/retenciones.api';
import { NOMBRES_DE_REGLAS_INFORMABLES } from '../../textos-de-retenciones';
import { aCentavos } from '../comunes/dinero';
import { fechaDe } from '../documentos/edicion-de-documento';
import { FACTURAS_POR_BUSQUEDA } from '../documentos/busqueda-de-facturas';

export const MAXIMO_DE_LA_REFERENCIA = 60;
export const MAXIMO_DE_LA_NOTA = 300;

export type OrigenDeLaInformada = 'documento' | 'saldo_inicial';

/** Lo que se escribe al informar una retención; la regla vacía es «todavía no escogió». */
export interface EdicionDeRetencionInformada {
  abierta: boolean;
  origen: OrigenDeLaInformada;
  clienteId: string;
  documentoId: string | null;
  referencia: string;
  fecha: string;
  regla: ReglaInformable | '';
  base: string;
  monto: string;
  porcentaje: string;
  motivo: string;
}

export const edicionInformadaVacia = (): EdicionDeRetencionInformada => ({
  abierta: false,
  origen: 'documento',
  clienteId: '',
  documentoId: null,
  referencia: '',
  fecha: '',
  regla: '',
  base: '',
  monto: '',
  porcentaje: '',
  motivo: '',
});

export const edicionInformadaAbierta = (): EdicionDeRetencionInformada => ({
  ...edicionInformadaVacia(),
  abierta: true,
});

/** Las reglas por nombre, para el selector. */
export const opcionesDeRegla = (): { valor: ReglaInformable; texto: string }[] =>
  (Object.entries(NOMBRES_DE_REGLAS_INFORMABLES) as [ReglaInformable, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));

const SIN_RETENCION: readonly TipoDeDocumento[] = [
  'nota_de_credito',
  'nota_de_abono',
  'recibo',
  'factura_especial_recibida',
];

/** Se ofrecen las facturas y las notas de débito; el servidor revisa cada caso. */
export const admiteRetencionInformada = (tipo: TipoDeDocumento): boolean => !SIN_RETENCION.includes(tipo);

/** Los documentos vigentes del cliente; `texto` busca serie o número. */
export function consultaDeDocumentosDelCliente(clienteId: string, texto: string): ConsultaDeDocumentos {
  const buscado = texto.trim();
  return { estado: 'vigente', clienteId, limite: FACTURAS_POR_BUSQUEDA, ...(buscado ? { texto: buscado } : {}) };
}

export const documentosQueAdmiten = (documentos: readonly DocumentoEnLista[]): DocumentoEnLista[] =>
  documentos.filter((documento) => admiteRetencionInformada(documento.tipo));

/** El documento ya escogido se conserva aunque la búsqueda nueva no lo traiga: el selector no queda en blanco. */
export function conElDocumentoEscogido(
  anteriores: readonly DocumentoEnLista[],
  nuevos: DocumentoEnLista[],
  escogidoId: string | null,
): DocumentoEnLista[] {
  const previo = anteriores.find((documento) => documento.id === escogidoId);
  return previo && !nuevos.some((documento) => documento.id === previo.id) ? [previo, ...nuevos] : nuevos;
}

/** Cambiar el cliente borra el documento escogido: era de otro. */
export function conClienteInformado(edicion: EdicionDeRetencionInformada, clienteId: string) {
  return { ...edicion, clienteId, documentoId: null };
}

const esImporte = (texto: string): boolean => aCentavos(texto) !== null;

function erroresDelOrigen(edicion: EdicionDeRetencionInformada, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.clienteId) errores.clienteId = 'Escoja el cliente que retuvo.';
  if (edicion.origen === 'documento') {
    if (!edicion.documentoId) errores.documentoId = 'Escoja el documento sobre el que retuvo.';
    return errores;
  }
  if (!edicion.referencia.trim()) errores.referenciaDeSaldoInicial = 'Escriba la serie y el número de la factura.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la factura.';
  else if (edicion.fecha > hoy) errores.fecha = 'La fecha de la factura no puede ser posterior a hoy.';
  return errores;
}

function errorDelMonto(texto: string, base: number | null): string | null {
  const monto = aCentavos(texto);
  if (monto === null || monto < 0) return 'Escriba el monto que retuvo el cliente, por ejemplo 150.00.';
  return base !== null && monto > base ? 'El monto retenido no puede pasar de la base.' : null;
}

function erroresDeLosMontos(edicion: EdicionDeRetencionInformada): Record<string, string> {
  const errores: Record<string, string> = {};
  const base = aCentavos(edicion.base);
  if (base === null || base <= 0) errores.base = 'Escriba la base de la retención, por ejemplo 1000.00.';
  const monto = errorDelMonto(edicion.monto, base);
  if (monto) errores.monto = monto;
  if (edicion.porcentaje.trim() && !esImporte(edicion.porcentaje)) {
    errores.porcentaje = 'Escriba solo el número, por ejemplo 15.';
  }
  return errores;
}

/** Revisa lo que se puede saber sin el servidor; cada mensaje dice cómo corregirlo. */
export function erroresDeRetencionInformada(
  edicion: EdicionDeRetencionInformada,
  hoy: string = fechaDe(new Date()),
): Record<string, string> {
  const errores = { ...erroresDelOrigen(edicion, hoy), ...erroresDeLosMontos(edicion) };
  if (!edicion.regla) errores.regla = 'Escoja qué retuvo el cliente.';
  if (edicion.motivo.trim().length > MAXIMO_DE_LA_NOTA)
    errores.motivo = `La nota no puede pasar de ${MAXIMO_DE_LA_NOTA} letras.`;
  return errores;
}

const sinComa = (texto: string): string => sinMiles(texto.trim());

/** Lo que se manda al servidor: de un documento va solo el documento; de un saldo inicial, el cliente y los datos de la factura. */
export function datosDeRetencionInformada(edicion: EdicionDeRetencionInformada): DatosDeRetencionInformada {
  const deDocumento = edicion.origen === 'documento';
  return {
    documentoId: deDocumento ? edicion.documentoId : null,
    clienteId: deDocumento ? null : edicion.clienteId,
    referenciaDeSaldoInicial: deDocumento ? null : edicion.referencia.trim(),
    fecha: deDocumento ? null : edicion.fecha,
    regla: edicion.regla as ReglaInformable,
    base: sinComa(edicion.base),
    monto: sinComa(edicion.monto),
    porcentaje: edicion.porcentaje.trim() ? sinComa(edicion.porcentaje) : null,
    motivo: edicion.motivo.trim() || null,
  };
}
