import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LaborPorRetirar } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { LaborDelDiaGuardada } from '../../puertos/labores-del-dia.js';
import type { DependenciasDelDia } from './dependencias.js';
import type { LaborRegistrada } from './registrar-nuevas.js';

export interface LaborRetirada extends LaborDelDiaGuardada {
  reemplazadaPor: string | null;
}

/** Anula las labores de las tarjetas que dejaron de valer y deja en la auditoría cómo estaban. */
export async function retirarLabores(
  { labores, consultas, auditoria, reloj }: DependenciasDelDia,
  operador: Operador,
  retiros: LaborPorRetirar[],
): Promise<LaborRetirada[]> {
  if (retiros.length === 0) return [];
  const hoy = await reloj.hoy(operador);
  const vigentes = await labores.vigentes(retiros.map(({ laborDelDiaId }) => laborDelDiaId));
  const retiradas: LaborRetirada[] = [];
  for (const labor of vigentes) {
    const { motivo, reemplazadaPor } = retiros.find((r) => r.laborDelDiaId === labor.laborDelDiaId)!;
    const anterior = await consultas.obtener(labor.id);
    await labores.anular(labor.id, { fecha: hoy < labor.fecha ? labor.fecha : hoy, motivo });
    await auditoria.registrar({
      recurso: 'cultivos.labores',
      registroId: labor.id,
      accion: 'anular',
      anterior,
      motivo,
    });
    retiradas.push({ ...labor, reemplazadaPor });
  }
  return retiradas;
}

/**
 * Las aplicaciones pasan a la labor que reemplaza si es de la misma siembra; las demás se quedan donde está su costo y
 * se devuelven para revisarlas.
 */
export async function moverAplicaciones(
  { labores }: DependenciasDelDia,
  retiradas: LaborRetirada[],
  nuevas: LaborRegistrada[],
): Promise<string[]> {
  if (retiradas.length === 0) return [];
  for (const anterior of retiradas) {
    const nueva = nuevas.find((n) => n.laborDelDiaId === anterior.reemplazadaPor && n.cicloId === anterior.cicloId);
    if (nueva) await labores.pasarAplicaciones(anterior.id, nueva.laborId);
  }
  return labores.aplicacionesDe(retiradas.map(({ id }) => id));
}
