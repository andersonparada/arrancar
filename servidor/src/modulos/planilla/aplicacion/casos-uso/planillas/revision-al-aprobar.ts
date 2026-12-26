import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  LocalidadSinDepartamentoAlAprobar,
  MotivoDiasSinAnotarRequerido,
} from '../../../dominio/errores-de-planilla.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { PoliticaDeAprobacionLeida } from '../../puertos/puertos-de-calculo.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/** El salario mínimo es de ley: sin saber cuál toca, no se aprueba. @throws LocalidadSinDepartamentoAlAprobar */
async function exigirLocalidadesConDepartamento(
  { aprobacion }: Pick<DependenciasDeCalculo, 'aprobacion'>,
  planillaId: string,
): Promise<void> {
  const sinDepartamento = await aprobacion.localidadesSinDepartamento(planillaId);
  if (sinDepartamento.length > 0) throw new LocalidadSinDepartamentoAlAprobar(sinDepartamento);
}

interface AprobacionConDias {
  planilla: Readonly<PropiedadesDePlanilla>;
  politica: PoliticaDeAprobacionLeida;
  motivo?: string | null;
}

/**
 * Con días sin anotar pide un solo motivo para toda la planilla, si la empresa lo exige. La lista queda siempre en la
 * auditoría, con el tipo de pago de cada quien y el motivo; quien aprueba es quien registra la entrada.
 * @throws MotivoDiasSinAnotarRequerido
 */
async function exigirMotivoDeDiasSinAnotar(
  { revision, auditoria }: Pick<DependenciasDeCalculo, 'revision' | 'auditoria'>,
  operador: Operador,
  { planilla, politica, motivo }: AprobacionConDias,
): Promise<void> {
  const dias = await revision.diasSinAnotar(operador, planilla, politica.semanasDeFinDeSemana);
  if (dias.personas.length === 0) return;
  const escrito = motivoValido(motivo);
  if (escrito === null && politica.exigirMotivoDiasSinAnotar) throw new MotivoDiasSinAnotarRequerido();
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { diasSinAnotar: dias, motivo: escrito },
  });
}

/**
 * Lo que la revisión de los días detiene al aprobar: un lugar sin departamento, o días sin anotar sin su motivo.
 * @throws LocalidadSinDepartamentoAlAprobar o MotivoDiasSinAnotarRequerido.
 */
export async function exigirLaRevision(
  dependencias: Pick<DependenciasDeCalculo, 'aprobacion' | 'revision' | 'auditoria'>,
  operador: Operador,
  datos: AprobacionConDias,
): Promise<void> {
  await exigirLocalidadesConDepartamento(dependencias, datos.planilla.id.valor);
  await exigirMotivoDeDiasSinAnotar(dependencias, operador, datos);
}
