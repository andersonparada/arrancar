import { PlanillaConDescuentoCondonado, PlanillaConReintegro } from '../../../dominio/abonos/errores-de-abono.js';
import { DescuentosCambiadosDespuesDeCalcular } from '../../../dominio/errores-de-descuento.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

type Dependencias = Pick<DependenciasDeCalculo, 'descuentos' | 'consultasDeDescuentos' | 'auditoria'>;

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
 * Al aprobar una planilla, los descuentos con monto total que quedaron cubiertos pasan a `terminado`; al anularla,
 * vuelven a vigente. Cada cambio deja su entrada en la auditoría, en la misma transacción.
 */
export async function cerrarDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
  const ids = await dependencias.descuentos.terminarCubiertosPor(planillaId);
  await dejarRastro(dependencias, { ids, accion: 'cerrar', planillaId });
}

/**
 * Al anular, un descuento que otra causa cerró después (condonación, anulación o finiquito) no se reabre ni se pierde sin
 * registro: la anulación se rechaza (§37.14).
 * @throws PlanillaConDescuentoCondonado o PlanillaConReintegro
 */
export async function reabrirDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
  if (await dependencias.descuentos.hayCerradosDespuesDe(planillaId)) throw new PlanillaConDescuentoCondonado();
  if (await dependencias.descuentos.hayReintegrosSinRespaldo(planillaId)) throw new PlanillaConReintegro();
  const ids = await dependencias.descuentos.reabrirCubiertosPor(planillaId);
  await dejarRastro(dependencias, { ids, accion: 'reabrir', planillaId });
}

async function dejarRastro(
  { auditoria, consultasDeDescuentos }: Dependencias,
  datos: { ids: string[]; accion: 'cerrar' | 'reabrir'; planillaId: string },
): Promise<void> {
  for (const id of datos.ids) {
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: id,
      accion: datos.accion,
      anterior: await consultasDeDescuentos.obtener(id),
      motivo: `Planilla ${datos.planillaId}`,
    });
  }
}
