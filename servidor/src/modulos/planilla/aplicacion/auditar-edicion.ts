import { auditarCambioDeEstado, type Auditoria } from '../../core/compartido/aplicacion/auditoria.js';

interface Registro {
  id: string;
  activo: boolean;
}

interface CambioDeRegistro<T extends Registro> {
  recurso: string;
  antes: T;
  despues: T;
}

/**
 * Deja en la auditoría lo que cambió una edición: la inactivación o reactivación, si la hubo, y una corrección con el
 * antes y el después si cambió cualquier otro dato (lo que se paga o se calcula). Corre en la unidad de trabajo del cambio.
 */
export async function auditarEdicion<T extends Registro>(
  auditoria: Auditoria,
  { recurso, antes, despues }: CambioDeRegistro<T>,
): Promise<void> {
  await auditarCambioDeEstado(auditoria, {
    recurso,
    registroId: antes.id,
    anterior: antes,
    activoAntes: antes.activo,
    activoDespues: despues.activo,
  });
  const { activo: _activoAntes, ...delAntes } = antes;
  const { activo: _activoDespues, ...delDespues } = despues;
  if (JSON.stringify(delAntes) !== JSON.stringify(delDespues)) {
    await auditoria.registrar({
      recurso,
      registroId: antes.id,
      accion: 'corregir',
      anterior: { antes, despues },
    });
  }
}
