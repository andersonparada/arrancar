import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { RenglonDto } from '../../dto/presupuesto.dto.js';

/** Se audita como renglón y no como su presupuesto, para que el historial no parezca decir que se eliminó este. */
export function auditarRenglonQuitado(auditoria: Auditoria, presupuestoId: string, renglon: RenglonDto): Promise<void> {
  return auditoria.registrar({
    recurso: 'presupuestos.renglones',
    registroId: renglon.id,
    accion: 'eliminar',
    anterior: { ...renglon, presupuestoId },
  });
}
