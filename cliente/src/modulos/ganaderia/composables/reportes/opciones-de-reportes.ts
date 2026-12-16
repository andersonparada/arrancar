import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Conteo } from '../../servicios/conteos.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import { categoriasDeLasEspecies, nombreDeCategoria } from '../animales/textos-de-animales';
import { tituloDeConteo } from '../conteos/textos-de-conteos';
import { OPCIONES_DE_TIPO_DE_BAJA } from '../salidas/textos-de-salidas';
import { NOMBRES_DE_ESPECIE, type Especie } from '../especies';
import type { CampoDeFiltro, DefinicionDeReporte } from './definiciones-de-reportes';
import type { OpcionesPorCampo } from './lineas-de-filtros';

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

export const OPCIONES_DE_PERIODO: OpcionDeRegistro[] = [
  { valor: 'mes', texto: 'Por mes' },
  { valor: 'quincena', texto: 'Por quincena' },
];

export const OPCIONES_DE_GUIA: OpcionDeRegistro[] = [
  { valor: null, texto: 'Todas' },
  { valor: 'true', texto: 'Solo las que no traen guía' },
];

/** Las especies que la empresa maneja, por nombre; con una sola especie el filtro no hace falta y no se ofrece. */
export function opcionesDeEspecies(habilitadas: readonly Especie[]): OpcionDeRegistro[] {
  const especies = habilitadas.map((valor) => ({ valor: valor as string | null, texto: NOMBRES_DE_ESPECIE[valor] }));
  return [{ valor: null, texto: 'Todas las especies' }, ...especies.sort(porTexto)];
}

export const hayVariasEspecies = (habilitadas: readonly Especie[]): boolean => habilitadas.length > 1;

/** Las categorías de las especies habilitadas, por nombre. */
export function opcionesDeCategorias(habilitadas: readonly Especie[]): OpcionDeRegistro[] {
  const categorias = categoriasDeLasEspecies(habilitadas).map((valor) => ({
    valor: valor as string | null,
    texto: nombreDeCategoria(valor),
  }));
  return [{ valor: null, texto: 'Todas las categorías' }, ...categorias.sort(porTexto)];
}

/** Los lotes con su código, por nombre; los cerrados se señalan (todavía tienen historia de pesos). */
export function opcionesDeLotes(lotes: readonly LoteEnLista[]): OpcionDeRegistro[] {
  const opciones = lotes.map((lote) => ({
    valor: lote.id as string | null,
    texto: `${lote.nombre} (${lote.codigo})${lote.estado === 'cerrado' ? ' — cerrado' : ''}`,
  }));
  return [{ valor: null, texto: 'Todos los lotes' }, ...opciones.sort(porTexto)];
}

/** Los conteos cerrados, del más reciente al más antiguo (así llegan del servidor): el reporte solo existe al cerrar. */
export function opcionesDeConteos(conteos: readonly Conteo[]): OpcionDeRegistro[] {
  return conteos
    .filter((conteo) => conteo.estado === 'cerrado')
    .map((conteo) => ({ valor: conteo.id as string | null, texto: tituloDeConteo(conteo) }));
}

/** Todo lo que los selectores pueden ofrecer, tal como llega de cada fuente. */
export interface FuentesDeOpciones {
  fincas: OpcionDeRegistro[];
  terceros: OpcionDeRegistro[];
  habilitadas: readonly Especie[];
  lotes: readonly LoteEnLista[];
  conteos: readonly Conteo[];
}

const conTodas = (opciones: OpcionDeRegistro[], texto: string): OpcionDeRegistro[] => [
  { valor: null, texto },
  ...opciones.filter((opcion) => opcion.valor !== null),
];

/** Las opciones de cada selector de filtro; las fincas y los terceros ya vienen por nombre del catálogo. */
export function opcionesPorCampo(fuentes: FuentesDeOpciones): OpcionesPorCampo {
  return {
    localidadId: conTodas(fuentes.fincas, 'Todas las fincas'),
    terceroId: conTodas(fuentes.terceros, 'Todos'),
    compradorId: conTodas(fuentes.terceros, 'Todos los compradores'),
    especie: opcionesDeEspecies(fuentes.habilitadas),
    categoria: opcionesDeCategorias(fuentes.habilitadas),
    loteId: opcionesDeLotes(fuentes.lotes),
    conteoId: opcionesDeConteos(fuentes.conteos),
    tipo: OPCIONES_DE_TIPO_DE_BAJA,
    periodo: OPCIONES_DE_PERIODO,
  };
}

/** Lo que el usuario puede ver: sin permiso o sin lista, un filtro de selector no se ofrece. */
export interface Disponibilidad {
  fincas: boolean;
  terceros: boolean;
  habilitadas: readonly Especie[];
  lotes: boolean;
  conteos: boolean;
}

/** ¿Se muestra este filtro? Los de fecha y texto siempre; los de selector, solo si hay con qué llenarlos. */
export function campoDisponible(campo: CampoDeFiltro, d: Disponibilidad): boolean {
  const reglas: Partial<Record<CampoDeFiltro, boolean>> = {
    localidadId: d.fincas,
    terceroId: d.terceros,
    compradorId: d.terceros,
    especie: hayVariasEspecies(d.habilitadas),
    loteId: d.lotes,
    conteoId: d.conteos,
  };
  return reglas[campo] ?? true;
}

/** Lo que el reporte necesita y no hay: el del conteo pide un conteo cerrado y el permiso de ver conteos. */
export function impedimentoDelReporte(
  definicion: Pick<DefinicionDeReporte, 'clave'> | undefined,
  conteos: { puedeVerConteos: boolean; cargando: boolean; hayConteos: boolean },
): string | null {
  if (definicion?.clave !== 'conteo') return null;
  if (!conteos.puedeVerConteos)
    return 'Este reporte también pide el permiso de ver conteos: pídaselo a quien administra los permisos.';
  if (conteos.cargando || conteos.hayConteos) return null;
  return 'Todavía no hay conteos cerrados. Cierre uno en Operación, Conteo, y vuelva a este reporte.';
}
