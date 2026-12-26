import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { Labor } from '../../../dominio/labor.js';
import type { LaborDto, VistaDeLabores } from '../../dto/labor.dto.js';
import { proyectarLabor } from '../../proyector-de-labores.js';
import type * as puertos from '../../puertos/puertos-de-labores.js';
import type { LaboresEnCultivos } from '../../puertos/labores-en-cultivos.js';
import type { SembrarConceptosDeLey } from '../conceptos/sembrar-conceptos-de-ley.js';

export const RECURSO_DE_LABORES = 'planilla.labores';

export interface DependenciasDeLabores {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  modulos: ModulosActivosDeLaCuenta;
  labores: puertos.RepositorioDeLabores;
  consultas: puertos.ConsultasDeLabores;
  precios: puertos.RepositorioDePrecios;
  uso: puertos.UsoDeLabores;
  conceptos: puertos.ConceptosDeFormas;
  localidades: puertos.LocalidadesDeLabores;
  sembrar: Pick<SembrarConceptosDeLey, 'ejecutar'>;
  cultivos: Pick<LaboresEnCultivos, 'enlaces' | 'enlazar'>;
}

export async function conCultivos(dependencias: Pick<DependenciasDeLabores, 'modulos'>, operador: Operador) {
  return (await dependencias.modulos.activosPara(operador.cuentaId)).has('cultivos');
}

/** @throws RecursoNoEncontrado */
export async function laborExistente(
  dependencias: Pick<DependenciasDeLabores, 'labores'>,
  laborId: string,
): Promise<Labor> {
  const labor = await dependencias.labores.bloquear(Identificador.desde(laborId));
  if (!labor) throw new RecursoNoEncontrado('La labor');
  return labor;
}

/** La forma de esa labor, tomada. @throws RecursoNoEncontrado */
export async function formaExistente(
  dependencias: Pick<DependenciasDeLabores, 'labores'>,
  { laborId, formaId }: { laborId: string; formaId: string },
): Promise<FormaDeLabor> {
  const forma = await dependencias.labores.bloquearForma(Identificador.desde(formaId));
  if (!forma || forma.instantanea().laborId.valor !== laborId) throw new RecursoNoEncontrado('La forma de pago');
  return forma;
}

/** Las labores como las ve quien pregunta, con los precios que rigen hoy (una consulta para todas). */
export async function laboresVisibles(
  dependencias: DependenciasDeLabores,
  operador: Operador,
  { labores, vista }: { labores: LaborDto[]; vista: VistaDeLabores },
): Promise<LaborDto[]> {
  const { precios, localidades, reloj } = dependencias;
  const datos = {
    ...vista,
    hoy: await reloj.hoy(operador),
    conCultivos: await conCultivos(dependencias, operador),
    precios: await precios.vigentes(labores.flatMap((labor) => labor.formas.map((forma) => forma.id))),
    localidades: await localidades.visibles(),
  };
  return labores.map((labor) => proyectarLabor(labor, datos));
}

export async function laborVisible(
  dependencias: DependenciasDeLabores,
  operador: Operador,
  { laborId, vista }: { laborId: string; vista: VistaDeLabores },
): Promise<LaborDto> {
  const labor = await dependencias.consultas.obtener(laborId);
  const [visible] = await laboresVisibles(dependencias, operador, { labores: [labor], vista });
  return visible!;
}
