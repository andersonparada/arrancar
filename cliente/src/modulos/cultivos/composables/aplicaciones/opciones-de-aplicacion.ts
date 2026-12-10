import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Labor } from '../../servicios/labores.api';
import type { BodegaParaAplicar, ExistenciaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import { numeroDeLabor } from '../labores/detalles-de-labor';
import { claveDeExistencia } from './edicion-de-aplicacion';

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

/** Las bodegas activas por nombre; si el usuario no puede ver el catálogo, las que usó hace poco. */
export function opcionesDeBodegas(
  bodegas: BodegaParaAplicar[],
  recientes: Array<{ id: string; nombre: string }>,
): OpcionDeRegistro[] {
  const origen = bodegas.length ? bodegas.filter(({ activo }) => activo) : recientes;
  return [
    { valor: null, texto: 'Elija la bodega' },
    ...origen.map(({ id, nombre }) => ({ valor: id, texto: nombre })).sort(porTexto),
  ];
}

/** El texto de una existencia: el insumo, su lote y lo que hay para sacar. */
export function textoDeExistencia(existencia: ExistenciaParaAplicar): string {
  const lote = existencia.loteCodigo ? ` · lote ${existencia.loteCodigo}` : '';
  const hay = formatearCantidad(existencia.cantidad, existencia.unidadBaseNombre, 4);
  return `${existencia.articuloNombre}${lote} (hay ${hay})`;
}

/**
 * Lo que se puede sacar de la bodega, por nombre. Lo que ya está en otro renglón no se ofrece (junte las cantidades en
 * uno) y lo que no tiene cantidad tampoco.
 */
export function opcionesDeInsumos(
  existencias: ExistenciaParaAplicar[],
  yaElegidos: ReadonlyArray<string | null>,
): OpcionDeRegistro[] {
  const disponibles = existencias
    .filter((existencia) => Number(existencia.cantidad) > 0)
    .filter((existencia) => !yaElegidos.includes(claveDeExistencia(existencia)))
    .map((existencia) => ({ valor: claveDeExistencia(existencia), texto: textoDeExistencia(existencia) }));
  return [{ valor: null, texto: 'Elija el insumo' }, ...disponibles.sort(porTexto)];
}

/** Los tipos de labor activos que aplican insumos, por nombre; el rubro de costo va en el texto. */
export function opcionesDeTiposQueAplican(tipos: TipoDeLabor[]): OpcionDeRegistro[] {
  const aplican = tipos.filter(({ activo, aplicaInsumos }) => activo && aplicaInsumos);
  return [
    { valor: null, texto: 'Elija qué se aplica' },
    ...aplican
      .map(({ id, nombre, rubroNombre }) => ({ valor: id, texto: rubroNombre ? `${nombre} (${rubroNombre})` : nombre }))
      .sort(porTexto),
  ];
}

/** Las labores vigentes del ciclo cuyo tipo aplica insumos, la más reciente primero. */
export function opcionesDeLaboresQueAplican(labores: Labor[], tipos: TipoDeLabor[]): OpcionDeRegistro[] {
  const aplican = new Set(tipos.filter(({ aplicaInsumos }) => aplicaInsumos).map(({ id }) => id));
  const lista = labores
    .filter(({ estado, tipoDeLaborId }) => estado === 'vigente' && aplican.has(tipoDeLaborId))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((labor) => ({
      valor: labor.id,
      texto: `${labor.tipoDeLaborNombre} ${numeroDeLabor(labor)} · ${formatearFecha(labor.fecha)}`,
    }));
  return [{ valor: null, texto: 'Ninguna: elegir qué se aplica' }, ...lista];
}

/** El rubro del tipo de labor elegido; `null` si no hay tipo. */
export const rubroDelTipoElegido = (tipos: TipoDeLabor[], tipoId: string | null): string | null =>
  tipos.find(({ id }) => id === tipoId)?.rubroId ?? null;
