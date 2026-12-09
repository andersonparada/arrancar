import { avisoDePeriodoDePago, type AvisoDePuesto } from './avisos-de-puesto.js';
import type { Periodicidad } from './datos-de-puesto.js';
import type { DatosDeCondicion } from './datos-de-condicion.js';

/** Algo que el usuario debe saber de una condición al guardarla, sin que le impida guardarla. Nunca lleva cifras. */
export type AvisoDeCondicion = AvisoDePuesto;

/** Código de Trabajo, art. 92: el mismo aviso del puesto, ahora con el pago del grupo en que se paga la persona. */
export function avisoDePeriodoDeLaCondicion(
  condicion: Pick<DatosDeCondicion, 'claseDeTrabajo'>,
  periodicidad: Periodicidad | null,
): AvisoDeCondicion | null {
  if (periodicidad === null) return null;
  return avisoDePeriodoDePago({ claseDeTrabajo: condicion.claseDeTrabajo, periodicidad });
}

export const AVISO_SALARIO_BAJO_EL_MINIMO: AvisoDeCondicion = {
  codigo: 'salario_bajo_el_minimo',
  mensaje:
    'El salario queda por debajo del mínimo de ley para su actividad y la circunscripción de su localidad (CT art. 105). Se revisa otra vez al calcular la planilla.',
};

export const AVISO_LOCALIDAD_SIN_DEPARTAMENTO: AvisoDeCondicion = {
  codigo: 'localidad_sin_departamento',
  mensaje:
    'La localidad no tiene departamento: no se puede saber su circunscripción y no se revisa el salario mínimo. Complete la localidad.',
};
