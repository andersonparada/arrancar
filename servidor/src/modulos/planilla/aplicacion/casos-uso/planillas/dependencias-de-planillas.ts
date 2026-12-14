import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { OriginalDeLaComplementariaNoVigente } from '../../../dominio/errores-de-planilla.js';
import type { Planilla, PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { RepositorioGruposDePago } from '../../puertos/repositorio-grupos-de-pago.js';
import type { ConsultasDePlanillas, RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';

/** Lo que usan los casos de uso de las planillas. */
export interface DependenciasDePlanillas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Pick<Correlativos, 'siguiente'>;
  planillas: RepositorioDePlanillas;
  consultas: ConsultasDePlanillas;
  grupos: RepositorioGruposDePago;
}

export const RECURSO_DE_PLANILLAS = 'planilla.planillas';

/**
 * Como `planillaExistente`, pero antes toma el candado de la planilla: para los casos de uso que la modifican.
 * @throws RecursoNoEncontrado
 */
export async function planillaParaModificar(repositorio: RepositorioDePlanillas, id: string): Promise<Planilla> {
  await repositorio.bloquear(Identificador.desde(id));
  return planillaExistente(repositorio, id);
}

/** @throws RecursoNoEncontrado si no existe, es de otra empresa o el usuario no ve su grupo. */
export async function planillaExistente(repositorio: RepositorioDePlanillas, id: string): Promise<Planilla> {
  const planilla = await repositorio.buscar(Identificador.desde(id));
  if (!planilla) throw new RecursoNoEncontrado('La planilla');
  return planilla;
}

/** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
export async function grupoExistente(repositorio: RepositorioGruposDePago, id: string): Promise<GrupoDePago> {
  const grupo = await repositorio.buscar(Identificador.desde(id));
  if (!grupo) throw new RecursoNoEncontrado('El grupo de pago');
  return grupo;
}

/**
 * Calcular o aprobar una complementaria exige que su original siga aprobada o pagada; en otras planillas no hace nada.
 * @throws OriginalDeLaComplementariaNoVigente
 */
export async function exigirOriginalVigente(
  repositorio: RepositorioDePlanillas,
  planilla: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  if (planilla.tipo !== 'complementaria' || !planilla.complementaA) return;
  const original = (await planillaExistente(repositorio, planilla.complementaA)).instantanea();
  if (original.estado !== 'aprobada' && original.estado !== 'pagada') throw new OriginalDeLaComplementariaNoVigente();
}
