import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { NumeracionDeControl } from '../../../dominio/numeracion-de-control.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import type {
  AccesoACajas,
  ConsultasNumeraciones,
  ReferenciasDeNumeracion,
  RepositorioNumeraciones,
} from '../../puertos/puertos-de-numeraciones.js';

/** El recurso con alcance de las cajas: quien lo ve completo tiene `cajas.ver-todas`. */
export const RECURSO_DE_CAJAS = 'cuentas-por-cobrar.cajas';

/** Lo que usan los casos de uso de las numeraciones de control. */
export interface DependenciasDeNumeraciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioNumeraciones;
  consultas: ConsultasNumeraciones;
  referencias: ReferenciasDeNumeracion;
  cajas: AccesoACajas;
  correlativos: Correlativos;
  reloj: Reloj;
  auditoria: Auditoria;
}

/** Si quien opera ve todas las cajas (`cajas.ver-todas`). */
export const veTodasLasCajas = (operador: Operador): boolean =>
  operador.recursosAlcanceTotal?.includes(RECURSO_DE_CAJAS) ?? false;

/**
 * Una numeración de caja la configura quien la tiene asignada o ve todas; una general, solo quien ve todas, porque
 * afecta a todas las cajas (§25.9). La tabla no tiene seguridad por caja, así que lo revisa el caso de uso.
 * @throws CajaNoEncontrada si no ve la caja; AccesoDenegado si es general y no ve todas.
 */
export async function exigirAlcanceDeLaCaja(
  { cajas }: Pick<DependenciasDeNumeraciones, 'cajas'>,
  operador: Operador,
  cajaId: string | null,
): Promise<void> {
  if (cajaId === null) {
    if (!veTodasLasCajas(operador)) {
      throw new AccesoDenegado('Una numeración general afecta a todas las cajas: hace falta ver todas las cajas.');
    }
    return;
  }
  if (!(await cajas.existe(cajaId))) throw new CajaNoEncontrada();
  if (veTodasLasCajas(operador)) return;
  if (!(await cajas.asignadasA(operador.usuarioId)).includes(cajaId)) throw new CajaNoEncontrada();
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function numeracionParaActualizar(
  repositorio: RepositorioNumeraciones,
  id: string,
): Promise<NumeracionDeControl> {
  const numeracion = await repositorio.buscarParaActualizar(Identificador.desde(id));
  if (!numeracion) throw new RecursoNoEncontrado('La numeración de control');
  return numeracion;
}
