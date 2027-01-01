import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { asuetosDelRecibo, conAsuetoDistinto } from '../../../dominio/asuetos-de-comision-por-recalcular.js';
import {
  AsuetoDeComisionPorRecalcular,
  MotivoDeComisionRequerido,
  SinPromedioDeComision,
} from '../../../dominio/errores-de-comision.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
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

type LectoresDelAsueto = Lectores & Pick<DependenciasDeCalculo, 'comisionesGuardadas' | 'calculador'>;

/** Las planillas que calculan el asueto de la comisión. */
const CON_ASUETO: ReadonlySet<string> = new Set(['ordinaria', 'complementaria', 'finiquito']);

interface PorRevisar {
  planilla: Readonly<PropiedadesDePlanilla>;
  vista: VistaDeMontos;
}

/** De quienes tuvieron cambios, a los que la cuenta de hoy les da otro asueto que el de su recibo. */
async function conOtroAsueto(
  { comisionesGuardadas, calculador }: LectoresDelAsueto,
  operador: Operador,
  { planilla, vista }: PorRevisar,
): Promise<string[]> {
  const { id, calculadaEn } = planilla;
  const cambios = await comisionesGuardadas.conComisionesCambiadas(id.valor, calculadaEn!);
  const repetidos = cambios.filter(({ mismoAsueto }) => mismoAsueto).map(({ trabajadorId }) => trabajadorId);
  if (cambios.length === repetidos.length) return repetidos;
  const { recibos } = await calculador.calcular(operador, planilla, { verEmbargos: vista.verEmbargos === true });
  const distintos = conAsuetoDistinto(
    await comisionesGuardadas.asuetosDeLaPlanilla(id.valor),
    recibos.flatMap(({ persona, recibo }) => asuetosDelRecibo(persona.trabajadorId, recibo.lineas)),
  );
  const cambiados = new Set(cambios.map(({ trabajadorId }) => trabajadorId));
  return [...repetidos, ...distintos.filter((trabajadorId) => cambiados.has(trabajadorId))];
}

/**
 * Si después de calcular se aprobó o anuló otra planilla de quienes ganan comisión, vuelve a hacer la cuenta: lo que
 * cambia el asueto obliga a recalcular, porque se pagaría dos veces o se quedaría sin pagar (PL-COM-d).
 * @throws AsuetoDeComisionPorRecalcular
 */
export async function exigirAsuetoDeComisionAlDia(
  lectores: LectoresDelAsueto,
  operador: Operador,
  porRevisar: PorRevisar,
): Promise<void> {
  const { id, tipo } = porRevisar.planilla;
  if (!CON_ASUETO.has(tipo)) return;
  const porRecalcular = new Set(await conOtroAsueto(lectores, operador, porRevisar));
  if (porRecalcular.size === 0) return;
  const guardados = await lectores.consultasDeRecibos.listar(id.valor);
  const nombres = guardados.filter(({ trabajadorId }) => porRecalcular.has(trabajadorId));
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
