import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { Concepto } from '../../servicios/conceptos.api';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/** Los registros que se ofrecen en un selector: los que sirven más el que ya estaba elegido, por nombre. */
export function opcionesVigentes<T extends { id: string }>(
  registros: T[],
  datos: { sirve: (registro: T) => boolean; nombre: (registro: T) => string; elegido: string | null },
  requerido = true,
) {
  const lista = registros
    .filter((r) => datos.sirve(r) || r.id === datos.elegido)
    .sort((a, b) => datos.nombre(a).localeCompare(datos.nombre(b), 'es'));
  return opcionesDeRegistros(lista, datos.nombre, requerido);
}

/** Un grupo sirve si está activo y, si es de una localidad, es la de la cuadrilla. */
export const grupoSirve = (localidadId: string | null) => (grupo: GrupoDePago) =>
  grupo.activo && (grupo.localidadId === null || grupo.localidadId === localidadId);

/** Con qué se pagan las tareas: un ingreso activo por unidad. */
export const conceptoSirve = (concepto: Concepto): boolean =>
  concepto.activo && concepto.tipo === 'ingreso' && concepto.formaDeCalculo === 'por_unidad';
