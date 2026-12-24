import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { ConstanciaDeEntrega, Pago, ReciboDelPago, Retiro } from '../../servicios/pagos.tipos';

/** Los recibos de un pago de un retiro que aún esperan que la persona firme o ponga huella. */
export interface GrupoParaFirmar {
  pagoId: string;
  numero: string;
  retiroId: string;
  pendientes: ReciboDelPago[];
  entregados: number;
}

/** Las constancias elegidas, por recibo. */
export type ConstanciasElegidas = Record<string, ConstanciaDeEntrega>;

/** Los retiros abiertos que lleva este usuario: solo el custodio marca las entregas (el servidor lo vuelve a revisar). */
export function retirosDelCustodio(retiros: readonly Retiro[], usuarioId: string | null): Retiro[] {
  return retiros.filter((r) => r.estado === 'abierto' && usuarioId !== null && r.custodioUsuarioId === usuarioId);
}

const esPendiente = (recibo: ReciboDelPago): boolean => recibo.vigente && recibo.entregadoEn === null;

/** Por pago vigente de esos retiros, quién falta por firmar, por nombre; los pagos ya entregados del todo no salen. */
export function gruposParaFirmar(pagos: readonly Pago[], retirosIds: ReadonlySet<string>): GrupoParaFirmar[] {
  return pagos
    .filter((p) => p.estado === 'vigente' && p.retiroId !== null && retirosIds.has(p.retiroId))
    .map((p) => ({
      pagoId: p.id,
      numero: numeroConAnio(p.numero, p.anio),
      retiroId: p.retiroId as string,
      pendientes: p.recibos
        .filter(esPendiente)
        .sort((a, b) => a.nombreDelTrabajador.localeCompare(b.nombreDelTrabajador, 'es')),
      entregados: p.recibos.filter((r) => r.vigente && r.entregadoEn !== null).length,
    }))
    .filter((grupo) => grupo.pendientes.length > 0);
}

/** Cuántos recibos faltan por entregar en total. */
export const totalPendiente = (grupos: readonly GrupoParaFirmar[]): number =>
  grupos.reduce((suma, grupo) => suma + grupo.pendientes.length, 0);

/** Cuántas entregas de este retiro le faltan por marcar a quien mira; cero si la hoja no es para esa persona. */
export function entregasPorMarcar(
  retiro: Retiro,
  pagos: readonly Pago[],
  quien: { usuarioId: string | null; pagar: boolean },
): number {
  if (!quien.pagar) return 0;
  const suyos = retirosDelCustodio([retiro], quien.usuarioId);
  return totalPendiente(gruposParaFirmar(pagos, new Set(suyos.map((r) => r.id))));
}

/** Marca el recibo con la constancia; tocar la misma otra vez la quita. */
export function elegirConstancia(
  elegidas: ConstanciasElegidas,
  datos: { reciboId: string; constancia: ConstanciaDeEntrega },
): ConstanciasElegidas {
  const { [datos.reciboId]: actual, ...resto } = elegidas;
  return actual === datos.constancia ? resto : { ...resto, [datos.reciboId]: datos.constancia };
}

/** A todos los pendientes se les pone la misma constancia (para cuando todos firman). */
export function elegirParaTodos(
  grupos: readonly GrupoParaFirmar[],
  constancia: ConstanciaDeEntrega,
): ConstanciasElegidas {
  return Object.fromEntries(grupos.flatMap((g) => g.pendientes.map((r) => [r.reciboId, constancia])));
}

/** Las entregas por pago, solo de los recibos que ya tienen constancia elegida. */
export function entregasPorPago(
  grupos: readonly GrupoParaFirmar[],
  elegidas: ConstanciasElegidas,
): { pagoId: string; entregas: { reciboId: string; constancia: ConstanciaDeEntrega }[] }[] {
  return grupos
    .map((grupo) => ({
      pagoId: grupo.pagoId,
      entregas: grupo.pendientes
        .filter((r) => elegidas[r.reciboId])
        .map((r) => ({ reciboId: r.reciboId, constancia: elegidas[r.reciboId] as ConstanciaDeEntrega })),
    }))
    .filter((envio) => envio.entregas.length > 0);
}

/** Lo que se le cuenta al custodio antes de confirmar: cuántos firmaron y cuántos pusieron huella. */
export function resumenDeEntregas(elegidas: ConstanciasElegidas): string {
  const valores = Object.values(elegidas);
  const firmas = valores.filter((c) => c === 'firma').length;
  const huellas = valores.length - firmas;
  const partes = [
    firmas ? `${firmas} ${firmas === 1 ? 'firmó' : 'firmaron'}` : '',
    huellas ? `${huellas} ${huellas === 1 ? 'puso huella' : 'pusieron huella'}` : '',
  ].filter(Boolean);
  return `Va a marcar ${valores.length === 1 ? '1 entrega' : `${valores.length} entregas`} (${partes.join(' y ')}). No se puede deshacer: si se equivoca, hay que anular el pago.`;
}
