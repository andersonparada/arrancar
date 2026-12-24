import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { problemaDelDocumento, type ReglasDeDocumento } from '@/modulos/core/utilidades/documentos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeConstancia } from '../../servicios/constancias.api';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { aCentavos, deCentavos, sumarMontos } from '../comunes/dinero';
import { fechaDe } from '../documentos/edicion-de-documento';
import type { ReglasDelMes } from './mes-de-la-retencion';
import type { EstadoDelMes, MesDeclarado } from './planes-del-mes';
import { erroresDelMes, mesPorEnviar } from './pregunta-del-mes';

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
export interface EdicionDeConstancia extends EstadoDelMes {
  abierta: boolean;
  clienteId: string;
  numero: string;
  total: string;
  archivo: File | null;
}

const SIN_REGLAS: ReglasDelMes = { privados: null, sectorPublico: null };

export const edicionDeConstanciaVacia = (): EdicionDeConstancia => ({
  abierta: false,
  clienteId: '',
  impuesto: 'iva',
  retenciones: [],
  numero: '',
  fecha: '',
  total: '',
  eleccion: null,
  periodo: '',
  motivoDelPeriodo: '',
  declarado: null,
  reglas: SIN_REGLAS,
  archivo: null,
});

/** Abre con las retenciones marcadas (todas del mismo cliente e impuesto) y el total ya sumado. */
export function edicionDeConstanciaAbierta(
  retenciones: readonly RetencionRecibida[],
  reglas: ReglasDelMes,
): EdicionDeConstancia {
  const [primera] = retenciones;
  return {
    ...edicionDeConstanciaVacia(),
    abierta: true,
    clienteId: primera?.clienteId ?? '',
    impuesto: primera?.impuesto ?? 'iva',
    retenciones: [...retenciones],
    reglas,
    total: sumarMontos(retenciones.map((retencion) => retencion.monto)),
  };
}

/** Al cambiar la fecha, lo escogido, el motivo y lo que se sabía de los meses declarados ya no vale. */
export const sinEleccionDelMes = (edicion: EdicionDeConstancia): EdicionDeConstancia => ({
  ...edicion,
  eleccion: null,
  periodo: '',
  motivoDelPeriodo: '',
  declarado: null,
});

/** El servidor preguntó en qué mes restar: queda sin marcar (salvo «otro mes», que dice que hay que reabrirlo). */
export const conMesDeclarado = (edicion: EdicionDeConstancia, declarado: MesDeclarado): EdicionDeConstancia => ({
  ...edicion,
  declarado,
  eleccion: edicion.eleccion === 'otro' ? 'otro' : null,
  motivoDelPeriodo: edicion.eleccion === 'otro' ? edicion.motivoDelPeriodo : '',
});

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
    ...erroresDelMes(edicion),
  };
  return Object.fromEntries(Object.entries(posibles).filter((par): par is [string, string] => Boolean(par[1])));
}

/** Lo que se manda al servidor. */
export function datosDeConstancia(edicion: EdicionDeConstancia): DatosDeConstancia {
  return {
    clienteId: edicion.clienteId,
    impuesto: edicion.impuesto,
    numero: edicion.numero.trim(),
    fecha: edicion.fecha,
    total: sinMiles(edicion.total.trim()),
    retencionIds: edicion.retenciones.map((retencion) => retencion.id),
    ...mesPorEnviar(edicion),
  };
}

/** Los dos meses posibles que manda el servidor cuando el que toca ya está declarado; `null` con otro error. */
export const mesDeclaradoDe = (error: unknown): MesDeclarado | null =>
  error instanceof ErrorApi && error.codigo === 'periodo_de_aplicacion_declarado'
    ? (error.detalles as MesDeclarado)
    : null;
