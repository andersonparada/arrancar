import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { MotivoParaArmarRequerido } from '../../../dominio/errores-de-inicio.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { avisoDeResueltas } from '../../anulaciones-resueltas.js';
import type { AnulacionesResueltas } from '../../puertos/anulaciones-resueltas.js';

interface Dependencias {
  resueltas: AnulacionesResueltas;
  auditoria: Auditoria;
}

/**
 * Armar otra vez con anulaciones resueltas a mano pide un motivo, que queda en la auditoría del inicio (CT-ORI-h).
 * @throws MotivoParaArmarRequerido
 */
export async function exigirMotivoParaArmar(
  { resueltas, auditoria }: Dependencias,
  { inicio, motivo }: { inicio: InicioContable; motivo: string | null | undefined },
): Promise<void> {
  const casos = await resueltas.listar();
  if (casos.length === 0) return;
  if (!motivo?.trim()) throw new MotivoParaArmarRequerido(avisoDeResueltas(casos));
  const { empresaId, ...anterior } = inicio.instantanea();
  await auditoria.registrar({
    recurso: 'contabilidad.inicio',
    registroId: empresaId.valor,
    accion: 'corregir',
    anterior,
    motivo: motivo.trim(),
  });
}
