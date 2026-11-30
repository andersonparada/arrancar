import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { problemaDelDocumento, type ReglasDeDocumento } from '@/modulos/core/utilidades/documentos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeConstancia } from '../../servicios/constancias.api';
import type { ImpuestoRetenido, RetencionRecibida } from '../../servicios/retenciones.api';
import { aCentavos, deCentavos, sumarMontos } from '../comunes/dinero';
import { fechaDe } from '../documentos/edicion-de-documento';

export const MAXIMO_DEL_NUMERO_DE_CONSTANCIA = 40;
export const MAXIMO_DEL_MOTIVO_DEL_PERIODO = 300;

/** Lo que acepta el servidor como archivo de la constancia (la foto se convierte al guardarla). */
export const REGLAS_DEL_ARCHIVO_DE_CONSTANCIA: ReglasDeDocumento = {
  tipos: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  topes: { 'image/jpeg': 15 * 1024 * 1024, 'image/png': 15 * 1024 * 1024, 'image/webp': 15 * 1024 * 1024 },
  porOmision: 10 * 1024 * 1024,
  mensajeDeTipo: 'Solo se aceptan PDF o fotos JPEG, PNG o WebP. Si la foto es HEIC, tómela como JPEG.',
};

/** La ventana de registrar una constancia: las retenciones que ampara y lo que el usuario escribe. */
export interface EdicionDeConstancia {
  abierta: boolean;
  clienteId: string;
  impuesto: ImpuestoRetenido;
  retenciones: RetencionRecibida[];
  numero: string;
  fecha: string;
  total: string;
  /** Se escoge a mano el período (solo si el propuesto ya está declarado). */
  eligePeriodo: boolean;
  /** `AAAA-MM`. */
  periodo: string;
  motivoDelPeriodo: string;
  archivo: File | null;
}

export const edicionDeConstanciaVacia = (): EdicionDeConstancia => ({
  abierta: false,
  clienteId: '',
  impuesto: 'iva',
  retenciones: [],
  numero: '',
  fecha: '',
  total: '',
  eligePeriodo: false,
  periodo: '',
  motivoDelPeriodo: '',
  archivo: null,
});

/** Abre con las retenciones marcadas (todas del mismo cliente e impuesto) y el total ya sumado. */
export function edicionDeConstanciaAbierta(retenciones: readonly RetencionRecibida[]): EdicionDeConstancia {
  const [primera] = retenciones;
  return {
    ...edicionDeConstanciaVacia(),
    abierta: true,
    clienteId: primera?.clienteId ?? '',
    impuesto: primera?.impuesto ?? 'iva',
    retenciones: [...retenciones],
    total: sumarMontos(retenciones.map((retencion) => retencion.monto)),
  };
}

export const sumaDeLasRetenciones = (edicion: Pick<EdicionDeConstancia, 'retenciones'>): string =>
  sumarMontos(edicion.retenciones.map((retencion) => retencion.monto));

/** La diferencia entre lo que dice el papel y la suma, con signo; `null` si cuadra o el total no es un importe. */
export function diferenciaDeLaConstancia(edicion: EdicionDeConstancia): string | null {
  const total = aCentavos(edicion.total);
  const suma = aCentavos(sumaDeLasRetenciones(edicion));
  if (total === null || suma === null || total === suma) return null;
  return deCentavos(total - suma);
}

function errorDelNumero(numero: string): string | null {
  const limpio = numero.trim();
  if (!limpio) return 'Escriba el número que dice la constancia.';
  const tope = MAXIMO_DEL_NUMERO_DE_CONSTANCIA;
  return limpio.length > tope ? `El número no puede pasar de ${tope} caracteres.` : null;
}

function errorDeLaFecha(fecha: string, hoy: string): string | null {
  if (!fecha) return 'Escriba la fecha de la constancia.';
  return fecha > hoy ? `La fecha no puede ser posterior a hoy (${formatearFecha(hoy)}).` : null;
}

function errorDelTotal(texto: string): string | null {
  const total = aCentavos(texto);
  return total === null || total <= 0 ? 'Escriba el total que dice la constancia, por ejemplo 150.00.' : null;
}

/** Revisa lo que se puede saber sin el servidor; cada mensaje dice cómo corregirlo. */
export function erroresDeConstancia(edicion: EdicionDeConstancia, hoy: string = fechaDe(new Date())) {
  const posibles: Record<string, string | null> = {
    numero: errorDelNumero(edicion.numero),
    fecha: errorDeLaFecha(edicion.fecha, hoy),
    total: errorDelTotal(edicion.total),
    archivo: edicion.archivo && problemaDelDocumento(edicion.archivo, REGLAS_DEL_ARCHIVO_DE_CONSTANCIA),
    ...(edicion.eligePeriodo ? erroresDelPeriodo(edicion) : {}),
  };
  return Object.fromEntries(Object.entries(posibles).filter((par): par is [string, string] => Boolean(par[1])));
}

function erroresDelPeriodo(edicion: EdicionDeConstancia): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.periodo) errores.periodoDeAplicacion = 'Escoja el mes en que debe contar.';
  if (!edicion.motivoDelPeriodo.trim()) errores.motivoDelPeriodo = 'Diga por qué se cuenta en ese mes.';
  return errores;
}

/** Lo que se manda al servidor; el período solo va si se escogió a mano. */
export function datosDeConstancia(edicion: EdicionDeConstancia): DatosDeConstancia {
  const aMano = edicion.eligePeriodo;
  return {
    clienteId: edicion.clienteId,
    impuesto: edicion.impuesto,
    numero: edicion.numero.trim(),
    fecha: edicion.fecha,
    total: edicion.total.trim().replace(',', '.'),
    retencionIds: edicion.retenciones.map((retencion) => retencion.id),
    periodoDeAplicacion: aMano ? `${edicion.periodo}-01` : null,
    motivoDelPeriodo: aMano ? edicion.motivoDelPeriodo.trim() : null,
  };
}

/** El servidor dice que el mes de la constancia ya está declarado: hay que ofrecer otro período. */
export const esPeriodoDeclarado = (error: unknown): boolean =>
  error instanceof ErrorApi && error.codigo === 'periodo_de_aplicacion_declarado';
