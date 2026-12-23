import type { EstadoDeDeposito, TramoDeAntiguedad } from './servicios/tipos-de-depositos';

/** Nombres de las pantallas del depósito de efectivo cobrado directo. */
export const VENTANAS_DE_DEPOSITOS = {
  boton: 'Depositar efectivo',
  titulo: 'Depósitos de efectivo',
  descripcionDeLaLista: 'El efectivo cobrado directo que ya se llevó al banco, y los recibos que cubrió cada depósito.',
  ficha: 'Depósito de efectivo',
  ventana: 'Depositar efectivo',
  resumenDeLaVentana:
    'Marque los recibos de efectivo que se llevan al banco. Se anota la nota de crédito en la cuenta y los recibos quedan ligados al depósito.',
  anular: 'Anular el depósito',
  resumenDeAnular:
    'Se anula la nota de la cuenta y los recibos vuelven a quedar por depositar. El depósito se conserva a la vista.',
} as const;

export const TEXTO_DE_TRAMO: Record<TramoDeAntiguedad, string> = {
  hasta_2_dias: 'Hasta 2 días',
  de_3_a_7_dias: '3 a 7 días',
  de_8_a_30_dias: '8 a 30 días',
  mas_de_30_dias: 'Más de 30 días',
};

export const NOMBRES_DE_ESTADO_DE_DEPOSITO: Record<EstadoDeDeposito, string> = {
  vigente: 'Vigente',
  anulado: 'Anulado',
};
