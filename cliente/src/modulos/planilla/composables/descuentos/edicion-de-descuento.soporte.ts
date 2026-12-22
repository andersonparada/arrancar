import type { Descuento } from '../../servicios/descuentos.tipos';
import { edicionNueva, type EdicionDeDescuento } from './edicion-de-descuento';

/** La ventana de un descuento nuevo con lo que se cambie. */
export const nueva = (cambios: Partial<EdicionDeDescuento> = {}): EdicionDeDescuento => ({
  ...edicionNueva({ trabajadorId: 'ana', fecha: '2026-12-15' }),
  ...cambios,
});

/** Un descuento registrado con lo que se cambie. */
export const registrado = (cambios: Partial<Descuento> = {}): Descuento => ({
  id: 'd1',
  trabajadorId: 'ana',
  conceptoId: 'c1',
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  porcentaje: null,
  montoTotal: '500.00',
  descontado: '100.00',
  saldo: '400.00',
  fechaDeInicio: '2026-11-01',
  juzgado: null,
  expediente: null,
  fechaDeNotificacion: null,
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  enLaLiquidacion: null,
  montoEnLaLiquidacion: null,
  alcanzaIndemnizacion: false,
  subtipoDeDeuda: null,
  constanciaTipo: null,
  constanciaNumero: null,
  constanciaFecha: null,
  abonado: '0.00',
  reintegrado: null,
  periodosMinimosDelPlan: 5,
  estado: 'vigente',
  terminadoPor: null,
  motivo: null,
  formaDePago: null,
  fechaDePago: null,
  pagador: null,
  registradoPor: null,
  pagadoPor: null,
  ...cambios,
});
