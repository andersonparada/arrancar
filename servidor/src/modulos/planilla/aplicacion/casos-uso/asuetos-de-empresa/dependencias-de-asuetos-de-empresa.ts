import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LocalidadInactiva } from '../../../dominio/errores.js';
import type { AsuetoDePlanilla } from '../../../dominio/asuetos-de-planilla.js';
import type { AsuetoDeEmpresa } from '../../../dominio/asueto-de-empresa.js';
import type { ConsultasAsuetosDeEmpresa } from '../../puertos/consultas-asuetos-de-empresa.js';
import type { RepositorioAsuetosDeEmpresa } from '../../puertos/repositorio-asuetos-de-empresa.js';

/** Lo que usan los casos de uso de los asuetos de la empresa. */
export interface DependenciasDeAsuetosDeEmpresa {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioAsuetosDeEmpresa;
  consultas: ConsultasAsuetosDeEmpresa;
  auditoria: Auditoria;
  reloj: Reloj;
  /** Los días de la semana que se trabajan (5 o 6): los demás son de descanso. */
  diasDeLaSemana(operador: Operador): Promise<number>;
  /** El calendario de ley del año. */
  asuetosDeLey(anio: number): Promise<AsuetoDePlanilla[]>;
}

/** @throws RecursoNoEncontrado si no existe, o no es de la empresa o de una localidad que el operador ve. */
export async function asuetoDeEmpresaExistente(
  repositorio: RepositorioAsuetosDeEmpresa,
  id: string,
): Promise<AsuetoDeEmpresa> {
  const asuetoDeEmpresa = await repositorio.buscar(Identificador.desde(id));
  if (!asuetoDeEmpresa) throw new RecursoNoEncontrado('El asueto de la empresa');
  return asuetoDeEmpresa;
}

/**
 * Sin localidad (todas) no hay nada que revisar; con ella, debe existir (y verla el operador) y estar activa.
 * @throws RecursoNoEncontrado si no existe o el operador no la ve.
 * @throws LocalidadInactiva si está inactiva.
 */
export async function exigirLocalidadActiva(
  consultas: ConsultasAsuetosDeEmpresa,
  localidadId: string | null,
): Promise<void> {
  if (localidadId === null) return;
  if (!(await consultas.localidadEstaActiva(localidadId))) throw new LocalidadInactiva();
}
