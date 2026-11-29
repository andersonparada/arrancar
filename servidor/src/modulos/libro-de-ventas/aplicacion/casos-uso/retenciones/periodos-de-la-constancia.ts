import { PeriodoDeAplicacionDeclarado } from '../../../dominio/retenciones/errores-de-retenciones.js';
import { periodoAlAnotarLaConstancia, periodoEscogido } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import { seAplicaEnElMesDeLaConstancia } from '../../../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { avisoDePeriodoDeclarado } from '../../errores.js';
import type { ControlDePeriodosParaVentas } from '../../puertos/puertos-de-documentos.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import { motivoValido } from './ajustar-retencion.js';

/** El período de cada retención al amparar la constancia, y lo que el usuario debe saber. */
export interface PeriodosDeLaConstancia {
  /** Por id de retención. */
  periodos: Map<string, string>;
  /** El que propondría la regla sin la elección del usuario, por id de retención. */
  propuestos: Map<string, string>;
  avisos: string[];
  /** El motivo si el usuario escogió el período a mano (queda en la auditoría `corregir`). */
  motivoManual: string | null;
}

export interface PeriodoEscogidoPorElUsuario {
  periodo?: string | null;
  motivo?: string | null;
}

/**
 * Los períodos de aplicación al anotar una constancia (§3.5, V-2): las de IVA, el mes de la **constancia**; las demás
 * conservan el suyo (y no se revisa: el ISR cuenta desde que es esperado). Si ese mes ya está declarado y el control está encendido, se rechaza
 * (`periodo_de_aplicacion_declarado`); apagado, solo avisa. El usuario puede escoger a mano otro período sin declarar,
 * con su motivo.
 * @throws PeriodoDeAplicacionDeclarado, PeriodoDeclarado (el escogido), PeriodoDeAplicacionInvalido, MotivoDelAjusteObligatorio.
 */
export async function periodosDeLaConstancia(
  control: ControlDePeriodosParaVentas,
  datos: { retenciones: readonly RetencionRecibida[]; fecha: string; escogido: PeriodoEscogidoPorElUsuario },
): Promise<PeriodosDeLaConstancia> {
  const { retenciones, fecha, escogido } = datos;
  const propuestos = new Map(retenciones.map((r) => [r.id, periodoAlAnotarLaConstancia(r, fecha)]));
  if (escogido.periodo) return periodosEscogidos(control, { retenciones, propuestos }, escogido);
  const periodos = propuestos;
  const avisos: string[] = [];
  const quePasanAlMesDeLaConstancia = retenciones.filter((r) => seAplicaEnElMesDeLaConstancia(r.regla));
  for (const periodo of new Set(quePasanAlMesDeLaConstancia.map((r) => propuestos.get(r.id)!))) {
    const estado = await control.estadoDe(periodo, true);
    if (estado.bloquea) throw new PeriodoDeAplicacionDeclarado(periodo);
    if (estado.declarado) avisos.push(avisoDePeriodoDeclarado(periodo));
  }
  return { periodos, propuestos, avisos, motivoManual: null };
}

async function periodosEscogidos(
  control: ControlDePeriodosParaVentas,
  datos: { retenciones: readonly RetencionRecibida[]; propuestos: Map<string, string> },
  escogido: PeriodoEscogidoPorElUsuario,
): Promise<PeriodosDeLaConstancia> {
  const { retenciones, propuestos } = datos;
  const periodo = periodoEscogido(escogido.periodo!);
  const motivoManual = motivoValido(escogido.motivo ?? '');
  const avisos = await revisarElPeriodo(control, periodo);
  const periodos = new Map(
    retenciones.map((r) => [r.id, seAplicaEnElMesDeLaConstancia(r.regla) ? periodo : r.periodoDeAplicacion]),
  );
  return { periodos, propuestos, avisos, motivoManual };
}
