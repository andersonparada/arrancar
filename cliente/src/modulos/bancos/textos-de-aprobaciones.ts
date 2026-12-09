/** Textos de las aprobaciones de Bancos, en un solo lugar para cotejarlos. Ninguno cita una ley. */
export const TEXTOS_DE_APROBACIONES = {
  noSustituyeFirmas: 'La aprobación en Arrancar no sustituye las firmas registradas en el banco.',
  descripcion:
    'Cheques, notas de débito y transferencias que esperan la aprobación de otra persona antes de registrarse.',
  ayuda:
    'Quien pide un pago no lo aprueba, ni siquiera con todos los permisos. Con dos aprobadores deben ser personas distintas.',
  /** Mismas frases que la ayuda de las variables en el servidor (diseño §3.9). */
  dosAprobadores:
    'Dos aprobadores aplican a los cheques, notas y transferencias que se registran en Bancos. Los pagos de Cuentas por pagar llevan dos personas: una autoriza la factura y otra registra el pago.',
  sinAnticipos: 'Los anticipos de Cuentas por liquidar no pasan por aprobación.',
  sinReferencia:
    'Después de aprobar una nota de débito o una transferencia, registre la referencia que dio el banco para confirmar que se hizo.',
} as const;
