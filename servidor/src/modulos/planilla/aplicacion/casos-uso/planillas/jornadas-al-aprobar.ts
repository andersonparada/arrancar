import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { JornadasSinRepartir, RepartoSinCalcular } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import { pagaDias } from '../../../dominio/datos-de-planilla.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/**
 * Lo que una planilla no paga de sus cuadrillas detiene la aprobación (§39.12). Un finiquito no paga días: no se revisa.
 * Lo anterior al período solo se avisa en la ficha.
 * Con `avisar` se aprueba solo con un motivo escrito, que queda en la auditoría con la lista.
 * @throws RepartoSinCalcular o JornadasSinRepartir (según `planilla.cuadrillas.jornadas_sin_repartir_al_aprobar`).
 */
export async function exigirJornadasRepartidas(
  { jornadas, auditoria }: Pick<DependenciasDeCalculo, 'jornadas' | 'auditoria'>,
  operador: Operador,
  { planilla, motivo }: { planilla: Readonly<PropiedadesDePlanilla>; motivo?: string | null },
): Promise<void> {
  if (!pagaDias(planilla.tipo)) return;
  const planillaId = planilla.id.valor;
  const pendientes = await jornadas.pendientes(planillaId);
  const sinCalcular = pendientes.filter((j) => j.pendiente === 'sin_calcular');
  if (sinCalcular.length > 0) throw new RepartoSinCalcular(sinCalcular);
  const sinRepartir = pendientes.filter((j) => j.pendiente === 'sin_repartir');
  if (sinRepartir.length === 0) return;
  const alAprobar = await jornadas.alAprobarSinRepartir(operador);
  const escrito = motivoValido(motivo);
  if (alAprobar === 'bloquear' || escrito === null) throw new JornadasSinRepartir(sinRepartir, alAprobar);
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planillaId,
    accion: 'confirmar',
    anterior: { jornadasSinRepartir: sinRepartir, motivo: escrito },
  });
}
