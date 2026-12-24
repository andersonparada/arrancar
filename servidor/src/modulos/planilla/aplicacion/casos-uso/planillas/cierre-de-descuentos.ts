import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import {
  PlanillaConDescuentoCondonado,
  PlanillaConDescuentoEnFiniquito,
  PlanillaConReintegro,
} from '../../../dominio/abonos/errores-de-abono.js';
import { DescuentosCambiadosDespuesDeCalcular, DescuentoSobreElSaldo } from '../../../dominio/errores-de-descuento.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import type { DescuentoCambiado } from '../../puertos/puertos-de-descuentos.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

type Dependencias = Pick<DependenciasDeCalculo, 'descuentos' | 'consultasDeDescuentos' | 'auditoria'>;
type DependenciasDeEmbargos = Dependencias & Pick<DependenciasDeCalculo, 'embargosAlTerminar' | 'politicasDeEmbargos'>;

/**
 * Lo que se calculó debe coincidir con los descuentos de hoy: si alguno se creó, editó, terminó o anuló después de calcular,
 * se retendría lo que ya no vale o se dejaría de retener una orden.
 * @throws DescuentosCambiadosDespuesDeCalcular
 */
export async function exigirDescuentosAlDia(dependencias: Dependencias, planillaId: string): Promise<void> {
  if ((await dependencias.descuentos.cambiadosTrasCalcular(planillaId)) > 0)
    throw new DescuentosCambiadosDespuesDeCalcular(await personasPorResolver(dependencias, planillaId));
}

/** Los nombres de quienes traban la aprobación por una condonación o un reintegro, hasta donde llega el alcance. */
async function personasPorResolver(dependencias: Dependencias, planillaId: string): Promise<string[]> {
  const nombres: string[] = [];
  for (const id of await dependencias.descuentos.conNovedadesSinAlDia(planillaId)) {
    const nombre = await dependencias.consultasDeDescuentos.nombreDelTrabajador(id);
    if (nombre !== null) nombres.push(nombre);
  }
  return nombres;
}

/**
 * Entre todos los recibos de la planilla no se retiene de un descuento más que su saldo, contando lo ya aprobado en otras.
 * Antes hay que bloquear los descuentos (`bloquearLosDeLaPlanilla`): sin eso, dos aprobaciones a la vez no se ven.
 * @throws DescuentoSobreElSaldo
 */
export async function exigirDescuentosDentroDelSaldo(dependencias: Dependencias, planillaId: string): Promise<void> {
  if ((await dependencias.descuentos.sobreElSaldo(planillaId)) > 0) throw new DescuentoSobreElSaldo();
}

/**
 * Al aprobar una planilla, los descuentos con monto total que quedaron cubiertos pasan a `terminado`; al anularla,
 * vuelven a vigente. Cada cambio deja su entrada en la auditoría, en la misma transacción.
 */
export async function cerrarDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
  const cambiados = await dependencias.descuentos.terminarCubiertosPor(planillaId);
  await dejarRastro(dependencias, { cambiados, accion: 'cerrar', planillaId });
}

/**
 * Al anular, un descuento que otra causa cerró después (condonación, anulación o un finiquito) no se reabre ni se pierde sin
 * registro: la anulación se rechaza (§37.14).
 * @throws PlanillaConDescuentoEnFiniquito, PlanillaConDescuentoCondonado o PlanillaConReintegro
 */
export async function reabrirDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
  if (await dependencias.descuentos.hayEnFiniquitoDe(planillaId)) throw new PlanillaConDescuentoEnFiniquito();
  const causa = await dependencias.descuentos.causaDeLoCerradoDespuesDe(planillaId);
  if (causa !== null) throw new PlanillaConDescuentoCondonado(causa);
  if (await dependencias.descuentos.hayReintegrosSinRespaldo(planillaId)) throw new PlanillaConReintegro();
  const cambiados = await dependencias.descuentos.reabrirCubiertosPor(planillaId);
  await dejarRastro(dependencias, { cambiados, accion: 'reabrir', planillaId });
}

/** Al aprobar: termina lo que la planilla cubrió y, en un finiquito, los embargos si la empresa lo pide. */
export async function cerrarLosDescuentos(
  dependencias: DependenciasDeEmbargos,
  datos: { operador: Operador; planilla: Pick<PropiedadesDePlanilla, 'id' | 'numero' | 'tipo'> },
): Promise<void> {
  await cerrarDescuentosCubiertos(dependencias, datos.planilla.id.valor);
  await terminarEmbargosAlFinDeLaRelacion(dependencias, datos);
}

/**
 * Con `planilla.embargos.al_terminar_la_relacion = terminar`, al aprobar un finiquito se terminan los embargos vigentes de
 * quienes se liquidan (salvo con otra relación abierta), cada uno con su entrada en la auditoría. Anular el finiquito los
 * reabre con `reabrirDescuentosCubiertos`: quedan marcados con la planilla que los terminó.
 */
export async function terminarEmbargosAlFinDeLaRelacion(
  dependencias: DependenciasDeEmbargos,
  datos: { operador: Operador; planilla: Pick<PropiedadesDePlanilla, 'id' | 'numero' | 'tipo'> },
): Promise<void> {
  const { operador, planilla } = datos;
  if (planilla.tipo !== 'finiquito') return;
  if ((await dependencias.politicasDeEmbargos.alTerminarLaRelacion(operador)) !== 'terminar') return;
  const planillaId = planilla.id.valor;
  const cambiados = await dependencias.embargosAlTerminar.terminarEmbargosDe(planillaId);
  const motivo = `Fin de la relación laboral; finiquito N.º ${planilla.numero}`;
  await dejarRastro(dependencias, { cambiados, accion: 'cerrar', planillaId, motivo });
}

/** El registro va a la auditoría como estaba antes del cambio, tal como lo devolvió la base (no depende de lo que vea quien aprueba). */
async function dejarRastro(
  { auditoria }: Dependencias,
  datos: { cambiados: DescuentoCambiado[]; accion: 'cerrar' | 'reabrir'; planillaId: string; motivo?: string },
): Promise<void> {
  for (const { id, anterior } of datos.cambiados) {
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: id,
      accion: datos.accion,
      anterior,
      motivo: datos.motivo ?? `Planilla ${datos.planillaId}`,
    });
  }
}
