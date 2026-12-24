import type { DescuentoDeCalculo, EntradaDeCalculo } from './entrada.js';
import { entradaDeEjemplo, reciboDe } from './entrada-de-ejemplo.soporte.js';

/* Sueldo de Q4,000.00 menos IGSS 4.83 % (Q193.20): la base embargable es de 380,680 centavos. */

export const descuento = (cambios: Partial<DescuentoDeCalculo> & { id: string }): DescuentoDeCalculo => ({
  conceptoId: 'embargo_judicial',
  clase: 'embargo_comun',
  forma: 'cuota',
  cuota: 100_000,
  porcentaje: null,
  saldo: null,
  descontadoEnElMes: 0,
  fechaDeInicio: '2026-01-01',
  fechaDeNotificacion: '2026-01-10',
  constanciaFecha: null,
  fechaDeEntregaAnterior: null,
  fechaDePago: null,
  registradoEn: '2026-01-10 08:00:00.000000',
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  enLaLiquidacion: null,
  montoEnLaLiquidacion: null,
  alcanzaIndemnizacion: false,
  ...cambios,
});

export const alimentos = (cambios: Partial<DescuentoDeCalculo> & { id: string }) =>
  descuento({ conceptoId: 'embargo_alimentos', clase: 'embargo_alimentos', ...cambios });

export const conEmbargos = (descuentos: DescuentoDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) =>
  reciboDe(entradaDeEjemplo({ descuentos, ...cambios }));

export const lineaDe = (recibo: ReturnType<typeof reciboDe>, descuentoId: string) =>
  recibo.lineas.find((linea) => linea.descuentoProgramadoId === descuentoId)!;

export const configuracionDe = (embargos: Partial<EntradaDeCalculo['configuracion']['embargos']>) => {
  const base = entradaDeEjemplo().configuracion;
  return { ...base, embargos: { ...base.embargos, ...embargos } };
};
