/** Lo que se dice de una nota que la SAT rechazó y de cada salida. Sin Vue ni red. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DecisionDeNota, NotaRechazada } from '../../servicios/notas-rechazadas.api';

export const tituloDeLaRechazada = ({ debito, documento, total }: NotaRechazada): string =>
  `${debito ? 'Nota de débito' : 'Nota de crédito o de abono'} ${documento} · ${formatearMonto(total)}`;

export interface OpcionDeDecision {
  valor: DecisionDeNota;
  texto: string;
  ayuda: string;
}

function mantener({ debito, origen }: NotaRechazada): Omit<OpcionDeDecision, 'valor'> {
  if (debito) {
    return { texto: 'Mantener el cobro', ayuda: 'El cliente sigue debiendo y el IVA no cambia. Queda sin documento.' };
  }
  const texto = origen === 'devolucion' ? 'Dejar la devolución como está' : 'Mantener el descuento';
  return { texto, ayuda: 'El cliente no cambia. El monto queda por regularizar hasta que se emita otra nota.' };
}

const DESHACER: Record<Exclude<DecisionDeNota, 'mantener'>, Omit<OpcionDeDecision, 'valor'>> = {
  volver_a_cobrar: { texto: 'Volver a cobrar', ayuda: 'El cliente vuelve a deber lo que se le había rebajado.' },
  sin_efecto: {
    texto: 'Dejar el cobro sin efecto',
    ayuda: 'Se quitan el cargo y su IVA. Lo que ya pagó queda a su favor.',
  },
};

export const opcionesDeDecision = (nota: NotaRechazada): OpcionDeDecision[] =>
  nota.decisiones.map((valor) => ({ valor, ...(valor === 'mantener' ? mantener(nota) : DESHACER[valor]) }));

const YA_DECIDIDA: Record<DecisionDeNota, string> = {
  mantener: 'Decidido: se mantiene. Todavía no tiene otra nota que la documente.',
  volver_a_cobrar: 'Decidido: se volvió a cobrar.',
  sin_efecto: 'Decidido: el cobro quedó sin efecto.',
};

export function estadoDeLaRechazada(nota: NotaRechazada): string {
  if (nota.reemplazadaPor) return `La reemplaza la nota ${nota.reemplazadaPor}.`;
  if (nota.enTramite) return 'Se pidió otra: esperando al certificador.';
  if (nota.decision) return YA_DECIDIDA[nota.decision];
  if (nota.debito) return 'Falta decidir qué pasa con ese cobro.';
  return nota.faltaConfirmarElMes
    ? 'Falta decidir. Su mes ya se declaró: sigue rebajando el IVA hasta que alguien decida, y habrá que rectificar.'
    : 'Falta decidir. Ya no rebaja el IVA; el cliente no cambió.';
}

export const motivoIncompleto = (motivo: string): string =>
  motivo.trim().length < 5 ? 'Escriba el motivo (al menos 5 letras).' : '';

export const confirmacionDeEmitirOtra = (nota: NotaRechazada) => ({
  titulo: 'Emitir otra nota',
  mensaje: `Se pedirá al certificador otra por ${formatearMonto(nota.total)}, con la fecha de hoy. No vuelve a cambiar lo que el cliente debe.`,
  textoConfirmar: 'Emitir otra nota',
});
