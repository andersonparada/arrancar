import { comparable } from '../../../core/intercambio/aplicacion/ubicar-encabezados.js';
import {
  esMarcaDeAnulado,
  leerAutorizacion,
  leerFechaDeLaSat,
  leerNit,
} from '../../../core/intercambio/aplicacion/valores-de-la-sat.js';
import type { DatosDelDte } from '../../dominio/bandeja/dte-emitido.js';
import type { TipoDeIdentificacion } from '../../dominio/receptor.js';
import { TIPOS_DTE, type TipoDte } from '../../dominio/tipos-de-documento.js';
import type { CampoDelDte } from './mapa-de-encabezados-sat.js';
import { leerMontos, textoDe } from './montos-de-la-fila.js';
import { FilaRechazada, type ColumnasDelArchivo, type OpcionesDeConversion } from './tipos-de-conversion.js';

export { FilaRechazada, type ColumnasDelArchivo, type OpcionesDeConversion };

/** Una fila convertida y si hubo que ajustar el IVA por redondeo. */
export interface FilaConvertida {
  datos: DatosDelDte;
  ivaAjustadoPorRedondeo: boolean;
}

const MAXIMO_DEL_SERIE_Y_NUMERO = 40;
const MAXIMO_DEL_NOMBRE = 200;
/** Lo que guarda `fila_original` (la base exige menos de 16 KB). */
const MAXIMO_DE_LA_FILA_ORIGINAL = 12_000;
const MAXIMO_DEL_VALOR_ORIGINAL = 300;
const MONEDAS_DE_QUETZALES = new Set(['GTQ', 'Q', 'QUETZAL', 'QUETZALES']);
const CONSUMIDOR_FINAL = 'CF';

const NOMBRES_DE_TIPOS = new Map<string, TipoDte>([
  ['factura', 'FACT'],
  ['factura cambiaria', 'FCAM'],
  ['factura pequeno contribuyente', 'FPEQ'],
  ['factura especial', 'FESP'],
  ['nota de credito', 'NCRE'],
  ['nota de debito', 'NDEB'],
  ['nota de abono', 'NABN'],
  ['recibo', 'RECI'],
  ['recibo por donacion', 'RDON'],
]);

/** El código del tipo de DTE, escrito como código («FACT») o como nombre («Factura»); `null` si no tiene familia. */
export function leerTipoDte(texto: string): TipoDte | null {
  const codigo = texto.trim().toUpperCase();
  if ((TIPOS_DTE as readonly string[]).includes(codigo)) return codigo as TipoDte;
  return NOMBRES_DE_TIPOS.get(comparable(texto)) ?? null;
}

const ilegible = (campo: string, valor: string) =>
  new FilaRechazada('dato_ilegible', `${campo}: «${valor.slice(0, 60)}»`);

function exigir<T>(valor: T | null, campo: string, crudo: string): T {
  if (valor === null) throw ilegible(campo, crudo);
  return valor;
}

function codigoCorto(crudo: string, campo: string): string {
  const codigo = crudo.replace(/\s/g, '').toUpperCase();
  if (codigo === '' || codigo.length > MAXIMO_DEL_SERIE_Y_NUMERO) throw ilegible(campo, crudo);
  return codigo;
}

type Celda = (campo: CampoDelDte) => string;

/** La identidad del DTE: qué es, su número y cuándo se emitió; el emisor debe ser la empresa y la moneda, quetzales. */
function leerIdentidad(celda: Celda, opciones: OpcionesDeConversion) {
  const tipoCrudo = celda('tipoDte');
  const tipoDte = leerTipoDte(tipoCrudo);
  if (!tipoDte) throw new FilaRechazada('tipo_sin_familia', `Tipo «${tipoCrudo.slice(0, 60)}»`);
  const nitEmisor = exigir(leerNit(celda('nitEmisor')), 'NIT del emisor', celda('nitEmisor'));
  if (nitEmisor !== opciones.nitDeLaEmpresa) {
    throw new FilaRechazada('nit_emisor_distinto', 'El emisor no es la empresa.');
  }
  const moneda = celda('moneda').toUpperCase();
  if (moneda !== '' && !MONEDAS_DE_QUETZALES.has(moneda)) {
    throw new FilaRechazada('moneda_no_admitida', `Moneda «${moneda.slice(0, 10)}»`);
  }
  const autorizacion = celda('autorizacionFel');
  const fecha = celda('fechaEmision');
  return {
    autorizacionFel: exigir(leerAutorizacion(autorizacion), 'Número de autorización', autorizacion),
    tipoDte,
    serie: codigoCorto(celda('serie'), 'Serie'),
    numero: codigoCorto(celda('numero'), 'Número'),
    fechaEmision: exigir(leerFechaDeLaSat(fecha, opciones.zonaHoraria), 'Fecha de emisión', fecha),
    nitEmisor,
    moneda: 'GTQ',
  };
}

/** Cómo se identificó el receptor: `CF`, un CUI (13 dígitos), un NIT o, si es otra cosa alfanumérica, un extranjero. */
function leerReceptor(celda: Celda) {
  const crudo = celda('nitReceptor');
  const limpio = crudo.replace(/[\s-]/g, '').toUpperCase();
  const identificacion = leerIdentificacion(limpio);
  if (identificacion === null) throw ilegible('ID del receptor', crudo);
  const nombre = celda('nombreReceptor').slice(0, MAXIMO_DEL_NOMBRE);
  const porOmision = identificacion.tipo === 'cf' ? 'Consumidor final' : identificacion.valor;
  return {
    tipoDeIdentificacion: identificacion.tipo,
    nitReceptor: identificacion.valor,
    nombreReceptor: nombre === '' ? porOmision : nombre,
  };
}

function leerIdentificacion(limpio: string): { tipo: TipoDeIdentificacion; valor: string } | null {
  if (limpio === CONSUMIDOR_FINAL) return { tipo: 'cf', valor: CONSUMIDOR_FINAL };
  if (/^\d{13}$/.test(limpio)) return { tipo: 'cui', valor: limpio };
  const nit = leerNit(limpio);
  if (nit) return { tipo: 'nit', valor: nit };
  return /^[A-Z0-9]{3,20}$/.test(limpio) ? { tipo: 'extranjero', valor: limpio } : null;
}

/** El código de establecimiento si es un entero positivo; si no, ninguno. */
function leerEstablecimiento(crudo: string): number | null {
  const numero = /^\d{1,6}$/.test(crudo.trim()) ? Number(crudo) : 0;
  return numero > 0 ? numero : null;
}

/** Anulado si lo dice el estado, la marca o trae fecha de anulación; sin fecha legible se usa la de la carga. */
function leerEstado(celda: Celda, opciones: OpcionesDeConversion) {
  const fechaCruda = celda('fechaDeAnulacion');
  const anulado =
    comparable(celda('estado')) === 'anulado' || esMarcaDeAnulado(celda('marcaDeAnulado')) || fechaCruda !== '';
  if (!anulado) return { estadoSat: 'vigente' as const, anuladoEnLaSatEl: null };
  const fecha = fechaCruda === '' ? null : leerFechaDeLaSat(fechaCruda, opciones.zonaHoraria);
  return { estadoSat: 'anulado' as const, anuladoEnLaSatEl: fecha ?? opciones.hoy };
}

/** Todas las columnas del archivo con valor, con tope de tamaño: lo que el mapa no usa se conserva para el usuario. */
function filaOriginalDe(celdas: readonly string[], encabezados: readonly string[]): Record<string, string> {
  const original: Record<string, string> = {};
  let largo = 0;
  encabezados.forEach((titulo, posicion) => {
    const valor = (celdas[posicion] ?? '').trim().slice(0, MAXIMO_DEL_VALOR_ORIGINAL);
    if (titulo === '' || valor === '' || largo + titulo.length + valor.length > MAXIMO_DE_LA_FILA_ORIGINAL) return;
    original[titulo] = valor;
    largo += titulo.length + valor.length;
  });
  return original;
}

/**
 * Convierte una fila del archivo de la SAT en los datos del DTE de la bandeja.
 * @throws FilaRechazada con el motivo si la fila no puede entrar.
 */
export function convertirFila(
  celdas: readonly string[],
  columnas: ColumnasDelArchivo,
  opciones: OpcionesDeConversion,
): FilaConvertida {
  const celda: Celda = (campo) => textoDe(celdas, columnas.campos[campo]);
  const { ivaAjustadoPorRedondeo, ...montos } = leerMontos(celdas, columnas, opciones);
  const datos: DatosDelDte = {
    ...leerIdentidad(celda, opciones),
    ...leerReceptor(celda),
    codigoDeEstablecimiento: leerEstablecimiento(celda('codigoDeEstablecimiento')),
    ...montos,
    ...leerEstado(celda, opciones),
    filaOriginal: filaOriginalDe(celdas, columnas.encabezados),
  };
  return { datos, ivaAjustadoPorRedondeo };
}
