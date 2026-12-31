import { MotivoDeComisionRequerido, SinPromedioDeComision } from '../../../dominio/errores-de-comision.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { SolicitudDeAprobacionDto } from '../../dto/recibo.dto.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/** Los avisos con los que el promedio de las comisiones es provisional y pide un motivo (DET-5B). */
const PROVISIONALES: ReadonlySet<string> = new Set(['comision_historia_parcial', 'comision_sin_historia_con_sueldo']);

interface RevisionDeComisiones {
  planilla: Readonly<PropiedadesDePlanilla>;
  solicitud: SolicitudDeAprobacionDto;
}

/** Solo estas pagan promedios de comisiones. */
const PROMEDIAN: ReadonlySet<string> = new Set(['vacaciones', 'finiquito']);
const SIN_HISTORIA: ReadonlySet<string> = new Set(['comision_sin_historia']);

type Lectores = Pick<DependenciasDeCalculo, 'consultasDeRecibos'>;

/** Las personas cuyos recibos traen alguno de esos avisos. */
async function conAviso(
  { consultasDeRecibos }: Lectores,
  { id, tipo }: Readonly<PropiedadesDePlanilla>,
  codigos: ReadonlySet<string>,
) {
  if (!PROMEDIAN.has(tipo)) return [];
  const recibos = await consultasDeRecibos.listar(id.valor);
  return recibos
    .filter(({ avisos }) => avisos.some(({ codigo }) => codigos.has(codigo)))
    .map(({ trabajadorId, nombreDelTrabajador }) => ({ trabajadorId, nombre: nombreDelTrabajador }));
}

/** A quién se le aprueba un promedio provisional de comisiones. */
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
