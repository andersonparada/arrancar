/** A quien ya no trabaja aquí y sin Bancos, lo de su embargo se le entrega en efectivo con recibo firmado. */

export const vaEnEfectivo = (edicion: { seLePagaAparte: boolean; porBancos: boolean }): boolean =>
  edicion.seLePagaAparte && !edicion.porBancos;

export const errorDelRecibido = (recibidoPor: string): Record<string, string> =>
  recibidoPor.trim().length < 3 ? { recibidoPor: 'Escriba quién firma de recibido el efectivo.' } : {};

export const datosEnEfectivo = (recibidoPor: string) => ({
  forma: 'efectivo' as const,
  recibidoPor: recibidoPor.trim(),
});

export const comoSaleEnEfectivo = (recibidoPor: string): string =>
  `Se le paga en efectivo y firma de recibido ${recibidoPor.trim()}. Después imprima la constancia.`;
