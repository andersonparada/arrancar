import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { FormaDeLabor, EnlacesDeLabores, Labor, PrecioRige } from '../../servicios/labores.tipos';
import { NOMBRES_DE_ACTIVIDAD, NOMBRES_DE_FORMA, nombreDeDestino } from './opciones-de-labor';

/** Cómo se escribe el dinero y las fechas; lo da la pantalla con los formatos de la empresa. */
export interface Formatos {
  precio: (valor: string) => string;
  fecha: (valor: string) => string;
}

/** «Por caja · 2 sacos», «Por día · monte alto». */
export function tituloDeForma(forma: Pick<FormaDeLabor, 'forma' | 'unidad' | 'variante'>): string {
  const base = forma.forma === 'destajo' && forma.unidad ? `Por ${forma.unidad}` : NOMBRES_DE_FORMA[forma.forma];
  return forma.variante ? `${base} · ${forma.variante}` : base;
}

/** El general primero; las localidades, por nombre. */
export function ordenarPrecios(precios: readonly PrecioRige[]): PrecioRige[] {
  const nombre = (precio: PrecioRige) => (precio.localidadId === null ? '' : (precio.localidadNombre ?? ''));
  return [...precios].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
}

export const lugarDelPrecio = (localidadId: string | null, localidadNombre: string | null): string =>
  localidadId === null ? 'Todas las localidades' : (localidadNombre ?? 'Una localidad que no tiene asignada');

export const faltaPrecio = (forma: FormaDeLabor): boolean =>
  forma.activo &&
  !forma.usaJornalDeLaPersona &&
  forma.preciosVigentes.length === 0 &&
  forma.preciosProximos.length === 0;

/** Sin precio hoy: desde cuándo lo tendrá, si ya hay uno cargado. */
function resumenDeLoQueViene(forma: FormaDeLabor, formatos: Formatos): string {
  const [primero] = [...forma.preciosProximos].sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde));
  return primero ? `Con precio desde el ${formatos.fecha(primero.vigenteDesde)}` : 'Sin precio';
}

/** El precio en pocas palabras para la lista: el general y cuántas localidades tienen el suyo. */
export function resumenDePrecio(forma: FormaDeLabor, formatos: Formatos): string {
  if (forma.usaJornalDeLaPersona) return 'El jornal de cada persona';
  if (forma.preciosVigentes.length === 0) return resumenDeLoQueViene(forma, formatos);
  const general = forma.preciosVigentes.find((p) => p.localidadId === null);
  const propios = forma.preciosVigentes.length - (general ? 1 : 0);
  const lugares = propios === 1 ? '1 localidad' : `${propios} localidades`;
  if (!general) return `Con precio en ${lugares}`;
  const monto = general.precio === null ? 'Con precio' : formatos.precio(general.precio);
  return propios > 0 ? `${monto} · ${lugares} con el suyo` : monto;
}

/** En la lista solo se dice el destino de las labores de los animales, para distinguirlas de las de siembra. */
const destinoEnLaTarjeta = ({ destinoDelCosto }: Labor, conGanado: boolean): DetalleDeRegistro[] =>
  conGanado && destinoDelCosto === 'produccion'
    ? [{ etiqueta: 'Destino', valor: nombreDeDestino(destinoDelCosto, conGanado) }]
    : [];

function formasEnLaTarjeta(labor: Labor, formatos: Formatos): DetalleDeRegistro[] {
  const activas = labor.formas.filter((forma) => forma.activo);
  if (activas.length === 0) return [{ etiqueta: 'Cómo se paga', valor: 'Falta decirlo', largo: true }];
  return activas.map((forma) => ({ etiqueta: tituloDeForma(forma), valor: resumenDePrecio(forma, formatos) }));
}

export const detallesDeLaTarjeta = (labor: Labor, formatos: Formatos, conGanado = false): DetalleDeRegistro[] => [
  ...formasEnLaTarjeta(labor, formatos),
  ...destinoEnLaTarjeta(labor, conGanado),
];

export function detallesDeLaFicha(labor: Labor, conGanado = false): DetalleDeRegistro[] {
  const { destinoDelCosto } = labor;
  const destino = destinoDelCosto ? nombreDeDestino(destinoDelCosto, conGanado) : 'El de la persona';
  const actividad = labor.actividad ? NOMBRES_DE_ACTIVIDAD[labor.actividad] : 'La de la persona';
  return [
    { etiqueta: 'Destino', valor: destino },
    { etiqueta: 'Actividad', valor: actividad },
    { etiqueta: 'Peligrosa', valor: labor.peligrosa ? 'Sí' : 'No' },
    ...(labor.construccionOMejora ? [{ etiqueta: 'Construcción o mejora', valor: 'Sí' }] : []),
  ];
}

const sinTildes = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Las labores que coinciden con lo buscado, por nombre. */
export function filtrarLabores(labores: readonly Labor[], texto: string, conInactivas: boolean): Labor[] {
  const buscado = sinTildes(texto.trim());
  return labores
    .filter((labor) => (conInactivas || labor.activo) && sinTildes(labor.nombre).includes(buscado))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Lo que se resalta en la tarjeta: primero, que nadie ha dicho en qué se trabaja (y su costo no llega a la siembra). */
export function insigniaDeLaLabor(labor: Labor, enlaces: EnlacesDeLabores | null): string | undefined {
  const sinResponder =
    enlaces?.preguntar &&
    labor.activo &&
    labor.destinoDelCosto === null &&
    !enlaces.enlazadas.some(({ laborId }) => laborId === labor.id);
  if (sinResponder) return 'Falta decir en qué se trabaja';
  return labor.peligrosa ? 'Peligrosa' : undefined;
}
