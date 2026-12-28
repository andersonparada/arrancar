import type { Lote } from '../../../dominio/lote.js';
import type { Traslado } from '../../../dominio/traslado.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

/**
 * Un lote que cambia de finca deja su instalación: queda en la auditoría del traslado cuál era. Se llama antes de
 * moverlo. Sin instalación no anota nada.
 */
export async function auditarInstalacionQueSeDeja(
  { instalaciones, auditoria }: Pick<DependenciasDeTraslados, 'instalaciones' | 'auditoria'>,
  traslado: Traslado,
  lote: Lote | null,
): Promise<void> {
  const instalacionId = lote?.instantanea().instalacionId;
  if (!lote || !instalacionId) return;
  const { nombre: instalacion } = await instalaciones.obtener(instalacionId);
  await auditoria.registrar({
    recurso: 'ganaderia.traslados',
    registroId: traslado.id.valor,
    accion: 'quitar',
    anterior: { loteId: lote.id.valor, instalacionId, instalacion },
  });
}
