import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ejecutarUnaVezEnPagos, type ClaveDeOperacion } from '../pagos/dependencias-de-pagos.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import {
  declaracionParaModificar,
  RECURSO_DE_DECLARACIONES,
  RECURSO_DE_ISR,
  type DependenciasDeDeclaraciones,
} from './dependencias-de-declaraciones.js';

type Alcance = Pick<DependenciasDeDeclaraciones, 'consultas' | 'politicas'>;

/** La declaración y el ISR son de toda la empresa: quien ve solo una parte no actúa sobre ellos. */
export class DeclaracionFueraDeAlcance extends AccesoDenegado {
  override readonly codigo = 'declaracion_fuera_de_alcance';

  constructor() {
    super('Para esta acción necesita ver todas las localidades y todos los grupos de pago de la empresa.');
  }
}

/**
 * Si al usuario se le ocultan las cifras y se le niegan las acciones: no ve la empresa entera y la empresa no lo permite.
 * Se llama dentro de la unidad de trabajo, que es la que fija el alcance.
 */
export async function alcanceRestringido({ consultas, politicas }: Alcance, operador: Operador): Promise<boolean> {
  if ((await politicas.conAlcanceParcial(operador)) === 'permitir') return false;
  return !(await consultas.veLaEmpresaEntera());
}

/** @throws DeclaracionFueraDeAlcance */
export async function exigirAlcanceDeDeclaracion(dependencias: Alcance, operador: Operador): Promise<void> {
  if (await alcanceRestringido(dependencias, operador)) throw new DeclaracionFueraDeAlcance();
}

/** La declaración con su candado, solo para quien puede actuar sobre ella. @throws DeclaracionFueraDeAlcance */
export async function declaracionParaActuar(
  dependencias: Alcance & Pick<DependenciasDeDeclaraciones, 'declaraciones'>,
  operador: Operador,
  id: string,
): Promise<DeclaracionDeIgss> {
  await exigirAlcanceDeDeclaracion(dependencias, operador);
  return declaracionParaModificar(dependencias.declaraciones, id);
}

/** Como `ejecutarUnaVezEnPagos`, pero revisa el alcance antes de devolver un resultado ya guardado. */
export function ejecutarUnaVezConAlcance<Resultado>(
  dependencias: Alcance & Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'operaciones'>,
  clave: ClaveDeOperacion,
  accion: () => Promise<Resultado>,
): Promise<Resultado> {
  return dependencias.unidadDeTrabajo.ejecutar(clave.operador, async () => {
    await exigirAlcanceDeDeclaracion(dependencias, clave.operador);
    return ejecutarUnaVezEnPagos(dependencias, clave, accion);
  });
}

/**
 * Los recursos de auditoría con las cifras de toda la empresa que este usuario puede leer con su contenido; un lector de
 * `core.auditoria` se los pasa a `filtroDeAuditoria`, que sin ellos los oculta. Dentro de la unidad de trabajo.
 */
export async function auditoriaDeDeclaracionesVisible(
  dependencias: Alcance,
  operador: Operador,
): Promise<ReadonlySet<string>> {
  const restringido = await alcanceRestringido(dependencias, operador);
  return new Set(restringido ? [] : [RECURSO_DE_DECLARACIONES, RECURSO_DE_ISR]);
}
