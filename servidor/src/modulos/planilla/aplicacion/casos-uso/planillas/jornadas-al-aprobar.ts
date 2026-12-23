import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { JornadasSinRepartir, RepartoSinCalcular } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/**
 * Lo que una planilla no paga de sus cuadrillas detiene la aprobación (§39.12). Un finiquito no paga días: no se revisa.
 * Lo anterior al período solo se avisa en la ficha.
 * @throws RepartoSinCalcular o JornadasSinRepartir (según `planilla.cuadrillas.jornadas_sin_repartir_al_aprobar`).
 */
export async function exigirJornadasRepartidas(
  { jornadas, auditoria }: Pick<DependenciasDeCalculo, 'jornadas' | 'auditoria'>,
  operador: Operador,
  planilla: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  if (planilla.tipo === 'finiquito') return;
  const planillaId = planilla.id.valor;
  const pendientes = await jornadas.pendientes(planillaId);
  const sinCalcular = pendientes.filter((j) => j.pendiente === 'sin_calcular');
  if (sinCalcular.length > 0) throw new RepartoSinCalcular(sinCalcular);
  const sinRepartir = pendientes.filter((j) => j.pendiente === 'sin_repartir');
  if (sinRepartir.length === 0) return;
  if ((await jornadas.alAprobarSinRepartir(operador)) === 'bloquear') throw new JornadasSinRepartir(sinRepartir);
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planillaId,
    accion: 'confirmar',
    anterior: { jornadasSinRepartir: sinRepartir },
  });
}
