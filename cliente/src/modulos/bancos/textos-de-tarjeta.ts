/**
 * Los textos de ayuda de la tarjeta de crédito en un solo lugar, para cotejarlos (diseño de tarjeta, §4 y §11).
 * Los que citan una ley llevan `pendienteDeCotejo` hasta que el contador los coteje (TC-9).
 */
export interface TextoDeTarjeta {
  texto: string;
  /** Cita una norma y falta cotejarla literalmente (§18.3 del diseño). */
  pendienteDeCotejo: boolean;
}

export const TEXTOS_DE_TARJETA = {
  /** Del campo «Número de cuenta» cuando el tipo es tarjeta. */
  numeroDeCuenta: {
    texto:
      'Escriba una referencia que no sea el número completo de la tarjeta (por ejemplo «Visa empresarial»). Los últimos 4 dígitos van en su propio campo.',
    pendienteDeCotejo: false,
  },
  limite: {
    texto: 'Solo avisa: si un cargo pasa el límite, el sistema lo registra y le dice que el emisor puede rechazarlo.',
    pendienteDeCotejo: false,
  },
  diaDeCorte: {
    texto: 'Sirve para proponer la fecha de cada corte. El estado de cuenta del emisor manda.',
    pendienteDeCotejo: false,
  },
  diasParaPagar: {
    texto: 'Días entre el corte y la fecha límite de pago de contado.',
    pendienteDeCotejo: false,
  },
  tarjetaPrincipal: {
    texto:
      'Para una tarjeta con dos monedas: registre una cuenta por moneda y, en la segunda, elija aquí la primera. Una tarjeta personal de un empleado o socio no se registra: sus gastos van por Cuentas por liquidar.',
    pendienteDeCotejo: false,
  },
  /** Ayuda del concepto al pagar la tarjeta (P-1 b del 2026-11-29, texto provisional hasta que el usuario responda). */
  conceptoDelPago: {
    texto:
      'Operación si la tarjeta se paga de contado cada mes; Financiamiento si se usa como crédito (pago mínimo, saldo con intereses). Elija una política y úsela siempre.',
    pendienteDeCotejo: false,
  },
  /** Ayuda de la casilla «En cuotas» de una nota de cargo en tarjeta (V-10 del contador). */
  interesDeLasCuotas:
    'El cargo en cuotas es por el precio de la compra. Si el emisor cobra interés por las cuotas, regístrelo aparte, como un cargo con su propio concepto, cuando lo facture: nunca dentro del total ni repartido en las cuotas.',
  /** Leyenda del flujo de efectivo cuando hay tarjetas. */
  flujoSinTarjetas:
    'Las compras con tarjeta de crédito no son salidas de efectivo: se muestran cuando se paga la tarjeta.',
} as const satisfies Record<string, TextoDeTarjeta | string>;
