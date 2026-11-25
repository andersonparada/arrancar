import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CampoDeFiltro } from './definiciones-de-reportes';

/** Lo elegido en cada filtro por su clave; vacío significa «sin filtrar». */
export type FiltrosDeReporte = Record<string, string>;

export const filtrosVacios = (campos: CampoDeFiltro[]): FiltrosDeReporte =>
  Object.fromEntries(campos.map((campo) => [campo.clave, '']));

/** Solo lo elegido viaja al servidor. */
export function consultaDeFiltros(filtros: FiltrosDeReporte): Consulta {
  return Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor.trim() !== ''));
}

/** Un mensaje por filtro con problema: el intervalo no puede ir al revés. */
export function erroresDeFiltros(filtros: FiltrosDeReporte): Record<string, string> {
  const { desde, hasta } = filtros;
  if (desde && hasta && hasta < desde) return { hasta: 'La fecha final no puede ser anterior a la inicial.' };
  return {};
}

/** Las opciones de una lista cerrada, por nombre, con «Todos» al inicio. */
export function opcionesDeLista(opciones: Record<string, string>): OpcionDeRegistro[] {
  const ordenadas = Object.entries(opciones)
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: '', texto: 'Todos' }, ...ordenadas];
}

/** Las localidades por nombre, con «Todas» al inicio. */
export function opcionesDeLocalidad(localidades: Array<{ id: string; nombre: string }>): OpcionDeRegistro[] {
  const ordenadas = [...localidades].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [{ valor: '', texto: 'Todas' }, ...ordenadas.map(({ id, nombre }) => ({ valor: id, texto: nombre }))];
}

/** Con qué se traducen los valores de los filtros a texto legible. */
export interface TraduccionDeFiltros {
  localidades: OpcionDeRegistro[];
  fecha: (valor: string) => string;
}

function textoDeFiltro(campo: CampoDeFiltro, valor: string, traduccion: TraduccionDeFiltros): string {
  if (campo.tipo === 'fecha') return traduccion.fecha(valor);
  if (campo.tipo === 'localidad') return traduccion.localidades.find((o) => o.valor === valor)?.texto ?? valor;
  return campo.opciones?.[valor] ?? valor;
}

/** Las líneas del encabezado impreso: cada filtro elegido con su texto. */
export function lineasDeFiltros(
  campos: CampoDeFiltro[],
  filtros: FiltrosDeReporte,
  traduccion: TraduccionDeFiltros,
): string[] {
  return campos
    .filter((campo) => filtros[campo.clave])
    .map((campo) => `${campo.etiqueta}: ${textoDeFiltro(campo, filtros[campo.clave] ?? '', traduccion)}`);
}
