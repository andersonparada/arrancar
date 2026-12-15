import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

type Dependencias = Pick<DependenciasDeCalculo, 'descuentos' | 'consultasDeDescuentos' | 'auditoria'>;

/**
 * Al aprobar una planilla, los descuentos con monto total que quedaron cubiertos pasan a `terminado`; al anularla,
 * vuelven a vigente. Cada cambio deja su entrada en la auditoría, en la misma transacción.
 */
export async function cerrarDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
  const ids = await dependencias.descuentos.terminarCubiertosPor(planillaId);
  await dejarRastro(dependencias, { ids, accion: 'cerrar', planillaId });
}

export async function reabrirDescuentosCubiertos(dependencias: Dependencias, planillaId: string): Promise<void> {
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
