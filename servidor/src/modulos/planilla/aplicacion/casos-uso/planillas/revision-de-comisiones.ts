import {
  AsuetoDeComisionPorRecalcular,
  MotivoDeComisionRequerido,
  SinPromedioDeComision,
} from '../../../dominio/errores-de-comision.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { SolicitudDeAprobacionDto } from '../../dto/recibo.dto.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/**
 * Los avisos que piden un motivo: el promedio provisional de las comisiones (DET-5B) y el asueto repartido entre pocos
 * días anotados (PL-COM-d).
 */
const PROVISIONALES: ReadonlySet<string> = new Set([
  'comision_historia_parcial',
  'comision_sin_historia_con_sueldo',
  'comision_asueto_pocos_dias',
]);

interface RevisionDeComisiones {
  planilla: Readonly<PropiedadesDePlanilla>;
  solicitud: SolicitudDeAprobacionDto;
}

const SIN_HISTORIA: ReadonlySet<string> = new Set(['comision_sin_historia']);

type Lectores = Pick<DependenciasDeCalculo, 'consultasDeRecibos'>;

/** Las personas cuyos recibos traen alguno de esos avisos. */
async function conAviso(
  { consultasDeRecibos }: Lectores,
  { id }: Readonly<PropiedadesDePlanilla>,
  codigos: ReadonlySet<string>,
) {
  const recibos = await consultasDeRecibos.listar(id.valor);
  return recibos
    .filter(({ avisos }) => avisos.some(({ codigo }) => codigos.has(codigo)))
    .map(({ trabajadorId, nombreDelTrabajador }) => ({ trabajadorId, nombre: nombreDelTrabajador }));
}

/** @throws AsuetoDeComisionPorRecalcular */
export async function exigirAsuetoDeComisionSinPagar(
  { comisionesGuardadas, consultasDeRecibos }: Lectores & Pick<DependenciasDeCalculo, 'comisionesGuardadas'>,
  { id, calculadaEn }: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  const repetidos = new Set(await comisionesGuardadas.conAsuetoPagadoDespues(id.valor, calculadaEn!));
  if (repetidos.size === 0) return;
  const recibos = await consultasDeRecibos.listar(id.valor);
  const nombres = recibos.filter(({ trabajadorId }) => repetidos.has(trabajadorId));
  throw new AsuetoDeComisionPorRecalcular(nombres.map(({ nombreDelTrabajador }) => nombreDelTrabajador));
}

/** A quién se le aprueban comisiones por confirmar. */
export const comisionesProvisionalesDe = (lectores: Lectores, planilla: Readonly<PropiedadesDePlanilla>) =>
  conAviso(lectores, planilla, PROVISIONALES);

/**
 * En vacaciones y finiquito, a quien cobra solo comisión y no tiene historia no se le aprueba; con historia incompleta,
 * solo con un motivo escrito, que queda en la auditoría con las personas.
 * @throws SinPromedioDeComision o MotivoDeComisionRequerido
 */
export async function exigirPromedioDeComisiones(
  dependencias: Lectores & Pick<DependenciasDeCalculo, 'auditoria'>,
  { planilla, solicitud }: RevisionDeComisiones,
): Promise<void> {
  const sinNada = await conAviso(dependencias, planilla, SIN_HISTORIA);
  if (sinNada.length > 0) throw new SinPromedioDeComision(sinNada.map(({ nombre }) => nombre));
  const personas = await comisionesProvisionalesDe(dependencias, planilla);
  if (personas.length === 0) return;
  const motivo = motivoValido(solicitud.motivoComision);
  if (motivo === null) throw new MotivoDeComisionRequerido(personas.map(({ nombre }) => nombre));
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { comisionConHistoriaIncompleta: personas, motivo },
  });
}
