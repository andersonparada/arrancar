import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Puesto } from '../../../dominio/puesto.js';
import type { AvisosDelPuesto } from '../../avisos-del-puesto.js';
import type { PuestoConAvisos, VistaDelPuesto } from '../../dto/puesto.dto.js';
import type { PreparadorDePuesto } from '../../preparador-de-puesto.js';
import { proyectarMontosDelPuesto } from '../../proyector-de-puestos.js';
import type { ConsultasPuestos } from '../../puertos/consultas-puestos.js';
import type { RepositorioPuestos } from '../../puertos/repositorio-puestos.js';

/** Lo que usan los casos de uso de los puestos. */
export interface DependenciasDePuestos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPuestos;
  consultas: ConsultasPuestos;
  auditoria: Auditoria;
  preparador: PreparadorDePuesto;
  avisos: AvisosDelPuesto;
}

/** Los puestos de la empresa, con la clave del recurso para la auditoría. */
export const RECURSO_DE_PUESTOS = 'planilla.puestos';

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function puestoExistente(repositorio: RepositorioPuestos, id: string): Promise<Puesto> {
  const puesto = await repositorio.buscar(Identificador.desde(id));
  if (!puesto) throw new RecursoNoEncontrado('El puesto');
  return puesto;
}

/** El puesto como lo ve quien pide: sin montos si no los puede ver, y con sus avisos. */
export async function puestoConAvisos(
  dependencias: Pick<DependenciasDePuestos, 'consultas' | 'avisos'>,
  operador: Operador,
  { puestoId, vista }: { puestoId: string; vista: VistaDelPuesto },
): Promise<PuestoConAvisos> {
  const puesto = await dependencias.consultas.obtener(puestoId);
  const avisos = await dependencias.avisos.de(operador, puesto, vista);
  return { ...proyectarMontosDelPuesto(puesto, vista), avisos };
}
