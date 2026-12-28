export const NO_SABEMOS_SI_QUEDO =
  'No sabemos si la venta quedó guardada. No cobre de nuevo al cliente. Toque “Comprobar”: si ya estaba, se la mostramos; si no, se guarda una sola vez.';

export const TODAVIA_SIN_CONFIRMAR = 'Todavía no sabemos si esta venta quedó guardada. Compruébelo antes de salir.';

export const yaEstabaGuardada = (numero: string, total: string): string =>
  `Esta venta ya estaba guardada. Es la ${numero}, por ${total}. Sus últimos cambios no se guardaron. Si el trato cambió, anule esa venta y regístrela de nuevo.`;

export const preguntaDeOtraVenta = (numero: string) => ({
  titulo: 'Es otra venta',
  mensaje: `Se registrará una venta más, aparte de la ${numero}. ¿Es otra entrega y otro cobro?`,
  textoConfirmar: 'Sí, es otra',
  textoCancelar: 'Volver',
});
