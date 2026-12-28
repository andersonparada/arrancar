import type { Planilla } from '../../../dominio/planilla.js';
import { planillaParaLeerDe } from '../../calculador-de-planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

/**
 * Borra los recibos, libera sus novedades y deja la planilla en borrador, con la calculada como estaba en la auditoría.
 * Va dentro de la unidad de trabajo de quien la llama.
 */
export async function devolverABorrador(
  { planillas, consultas, auditoria, recibos }: DependenciasDeCalculo,
  planilla: Planilla,
  motivo: string,
): Promise<void> {
  const planillaId = planilla.id.valor;
  const anterior = await consultas.obtener(planillaId);
  await recibos.reemplazar(planillaParaLeerDe(planilla.instantanea()), { recibos: [], novedadIds: [] });
  planilla.volverABorrador();
  await planillas.guardar(planilla);
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planillaId,
    accion: 'corregir',
    anterior,
    motivo,
  });
}
