/** Lo que la pantalla de notas de débito y rebajas arma y dice. Sin Vue ni red. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  NotaDeVenta,
  NotaPedida,
  NotasDeLaVenta,
  RevisionDeNota,
  TipoDeNota,
} from '../../servicios/notas-de-venta.api';

export const MOTIVO_DEL_INTERES = 'Intereses por mora';

export const NOMBRE_DE_LA_NOTA: Record<TipoDeNota, string> = {
  NDEB: 'Nota de débito',
  NCRE: 'Nota de crédito',
  NABN: 'Nota de abono',
};

export const notaNueva = ({ conceptoSugeridoId, conceptos }: NotasDeLaVenta): NotaPedida => ({
  clase: 'debito',
  conceptoDeIngresoId: conceptos.some((c) => c.id === conceptoSugeridoId) ? conceptoSugeridoId! : '',
  monto: '',
  motivo: '',
  interes: false,
  lineaId: null,
  claveDeIdempotencia: crypto.randomUUID(),
});

/** Al marcar el interés se propone todo lo pendiente; la rebaja no lo lleva. */
export function conInteres(nota: NotaPedida, interes: boolean, pendiente: string | null): NotaPedida {
  if (!interes || !pendiente) return { ...nota, interes: false };
  return { ...nota, clase: 'debito', interes: true, monto: pendiente, motivo: nota.motivo || MOTIVO_DEL_INTERES };
}

type ReglasDeLaVenta = Pick<NotasDeLaVenta, 'interesPendiente' | 'lineasPorElegir'>;

/** El interés es de toda la venta: no pide línea. */
const faltaLaLinea = ({ interes, lineaId }: NotaPedida, porElegir: readonly unknown[]) =>
  porElegir.length > 0 && !interes && !lineaId;

export function faltasDeLaNota(nota: NotaPedida, datos: ReglasDeLaVenta): Record<string, string> {
  const { interesPendiente: pendiente, lineasPorElegir } = datos;
  const faltas: Record<string, string> = {};
  if (!(Number(nota.monto) > 0)) faltas.monto = 'Escriba un monto mayor que cero.';
  else if (nota.interes && Number(nota.monto) > Number(pendiente)) {
    faltas.monto = `El interés pendiente es ${formatearMonto(pendiente)}: no puede cobrar más.`;
  }
  if (nota.motivo.trim().length < 5) faltas.motivo = 'Escriba por qué (al menos 5 letras).';
  if (!nota.conceptoDeIngresoId) faltas.conceptoDeIngresoId = 'Elija el concepto de ingreso.';
  if (faltaLaLinea(nota, lineasPorElegir)) faltas.lineaId = 'Elija la línea que corrige.';
  return faltas;
}

const EFECTO = {
  debito: 'El cliente quedará debiendo ese valor.',
  rebaja: 'Se rebaja lo que el cliente debe; lo que ya pagó queda como saldo a favor suyo.',
} as const;

/** El resumen que se confirma antes de pedirla. */
export function confirmacionDeLaNota(nota: NotaPedida, revision: RevisionDeNota) {
  const nombre = NOMBRE_DE_LA_NOTA[revision.tipoDte];
  const partes = [
    `Se pedirá al certificador una ${nombre.toLowerCase()} por ${formatearMonto(revision.total)} (IVA ${formatearMonto(revision.iva)}).`,
    EFECTO[nota.clase],
    'El inventario no cambia. Ya certificada no se puede deshacer aquí.',
    ...revision.avisos,
  ];
  return { titulo: `Pedir la ${nombre.toLowerCase()}`, mensaje: partes.join(' '), textoConfirmar: 'Pedir la nota' };
}

export function estadoDeLaNotaDeVenta({ estado, rechazo, descartable, rechazadaPorLaSat }: NotaDeVenta): string {
  if (rechazadaPorLaSat) return 'La SAT la rechazó después de certificada. Véala abajo.';
  if (estado === 'en_tramite') return 'Esperando al certificador: todavía no cambia nada.';
  if (estado === 'rechazada') {
    const cierre = descartable === false ? ' Ya no pide atención.' : '';
    return `No se emitió${rechazo ? `: ${rechazo}` : ''}. No cambió nada.${cierre}`;
  }
  return 'Certificada';
}

export const hayNotaEnEspera = (datos: NotasDeLaVenta | null): boolean =>
  !!datos?.notas.some((nota) => nota.estado === 'en_tramite');

/** La sección solo aparece si hay algo que ver o que hacer. */
export const hayAlgoDeNotas = (datos: NotasDeLaVenta | null): boolean =>
  !!datos && (datos.puedeCrear || datos.notas.length > 0 || datos.razonParaNo !== null);
