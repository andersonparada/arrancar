import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Condonacion, Descuento } from '../../servicios/descuentos.tipos';
import {
  anticipoQuePuedeSerError,
  anulacionPorErrorVacia,
  confirmacionDeMontoMenor,
  datosPorError,
  erroresPorError,
} from './anulacion-por-error';
import { cierreAbierto, datosDeAnulacion, erroresDelCierre } from './cierre-de-descuento';
import {
  filasDeCondonaciones,
  resumenDeAnulacionDeCondonacion,
  verCondonacionesDe,
} from './condonaciones-de-descuento';
import { datosDeConstancia, erroresDeConstancia, constanciaVacia } from './constancia-de-descuento';
import { anticipoNuevo, datosDelPago, erroresDelPago } from './edicion-de-anticipo';
import { datosDelPagoDeReintegro, erroresDelPagoDeReintegro, sinPagoDeReintegro } from './pago-de-reintegro';
import {
  datosDelReintegro,
  maximoAReintegrar,
  reintegroNuevo,
  resumenDelReintegro,
  verReintegrosDe,
} from './reintegro-de-descuento';

const descuento = (datos: Partial<Descuento> = {}): Descuento =>
  ({
    id: 'd1',
    trabajadorId: 't1',
    clase: 'anticipo',
    estado: 'vigente',
    movimientoId: null,
    formaDePago: 'efectivo_sin_banco',
    descontado: '500.00',
    reintegrado: '0.00',
    saldo: '500.00',
    ...datos,
  }) as Descuento;

beforeEach(() => setActivePinia(createPinia()));

describe('el anticipo en efectivo sin banco', () => {
  it('pide la constancia y la manda', () => {
    const pago = { ...anticipoNuevo('t1', 'efectivo_sin_banco'), pagador: 'Ana López' };
    expect(erroresDelPago(pago)).toHaveProperty('constancia');
    expect(datosDelPago({ ...pago, constancia: 'huella' }, 'c').constancia).toBe('huella');
  });

  it('por transferencia no la manda', () => {
    const pago = { ...anticipoNuevo(), constancia: 'firma' as const };
    expect(datosDelPago(pago, 'c')).not.toHaveProperty('constancia');
  });
});

describe('el papel de lo sindical y lo voluntario', () => {
  it('exige número o fecha y manda el tipo de la clase', () => {
    expect(erroresDeConstancia('cuota_sindical', constanciaVacia())).toHaveProperty('constanciaNumero');
    const edicion = { ...constanciaVacia(), constanciaFecha: '2026-12-01' };
    expect(erroresDeConstancia('otro_voluntario', edicion)).toEqual({});
    expect(datosDeConstancia('cuota_sindical', edicion).constanciaTipo).toBe('solicitud_del_sindicato');
    expect(datosDeConstancia('prestamo_de_tercero', edicion).constanciaTipo).toBe('autorizacion_del_trabajador');
    expect(datosDeConstancia('embargo_comun', edicion).constanciaTipo).toBeNull();
  });
});

describe('los reintegros por pagar', () => {
  const nuevo = (puedePagar: boolean) =>
    reintegroNuevo({ descuento: descuento(), persona: 'Juan', porBancos: true, puedePagar });

  it('sin permiso de pagar solo queda por pagar y no manda medio', () => {
    const edicion = { ...nuevo(false), monto: '100', motivo: 'Se descontó dos veces' };
    expect(edicion.forma).toBe('por_banco');
    expect(datosDelReintegro(edicion)).toEqual({
      monto: '100',
      fecha: null,
      motivo: 'Se descontó dos veces',
      forma: 'por_banco',
    });
    expect(resumenDelReintegro(edicion)).toContain('Queda por pagar');
    expect(nuevo(true).forma).toBe('transferencia');
  });

  it('usa el máximo del servidor cuando llega y ofrece verlos si hay por pagar', () => {
    expect(maximoAReintegrar(descuento({ maximoAReintegrar: '125.50' }))).toBe(125.5);
    const sinNada = descuento({ descontado: '0.00', reintegradoPorPagar: '50.00' });
    expect(verReintegrosDe(sinNada, { verMontos: true, reintegrar: false })).toBe(true);
  });

  it('pagarlo pide cuenta o chequera', () => {
    const pago = { ...sinPagoDeReintegro(), id: 'r1' };
    expect(erroresDelPagoDeReintegro(pago)).toHaveProperty('cuentaBancariaId');
    expect(datosDelPagoDeReintegro({ ...pago, forma: 'cheque', chequeraId: 'ch' })).toEqual({
      forma: 'cheque',
      fecha: null,
      chequeraId: 'ch',
    });
  });
});

describe('las condonaciones', () => {
  const condonacion = { id: 'c1', estado: 'anulada', monto: '80.00', tratamiento: 'solo_avisar' } as Condonacion;

  it('solo de anticipos y deudas, nunca por pagar ni anulados por error', () => {
    expect(verCondonacionesDe(descuento())).toBe(true);
    expect(verCondonacionesDe(descuento({ estado: 'por_pagar' }))).toBe(false);
    expect(verCondonacionesDe(descuento({ anuladoPorError: true }))).toBe(false);
    expect(verCondonacionesDe(descuento({ clase: 'embargo_comun' }))).toBe(false);
  });

  it('marca las anuladas y recuerda reversar la partida a mano', () => {
    const [fila] = filasDeCondonaciones([condonacion]);
    expect(fila!.estado).toBe('anulado');
    expect(resumenDeAnulacionDeCondonacion(fila!, 'Juan')).toContain('reversarla');
  });
});

describe('anular por error un anticipo', () => {
  const motivo = 'Se anotó en otra persona';
  const anterior = { trabajadorId: 't1', montoTotal: '500.00' };

  it('solo se ofrece si salió sin Bancos ni retiro', () => {
    expect(anticipoQuePuedeSerError(descuento())).toBe(true);
    expect(anticipoQuePuedeSerError(descuento({ movimientoId: 'm' }))).toBe(false);
    expect(anticipoQuePuedeSerError(descuento({ formaDePago: 'efectivo_de_retiro' }))).toBe(false);
    expect(anticipoQuePuedeSerError(descuento({ estado: 'por_pagar' }))).toBe(false);
  });

  it('pregunta por la caja y manda a otro camino si el dinero sí se movió', () => {
    const base = anulacionPorErrorVacia();
    expect(erroresPorError(base, anterior).dineroDeLaCaja).toContain('Diga');
    expect(erroresPorError({ ...base, dinero: 'lo_devolvio' }, anterior).dineroDeLaCaja).toContain('Abonos');
    expect(erroresPorError({ ...base, dinero: 'no_salio' }, anterior)).toEqual({});
  });

  it('el anticipo correcto es de otra persona y va completo', () => {
    const otro = { ...anulacionPorErrorVacia(), dinero: 'a_otra_persona' as const, trabajadorId: 't1' };
    expect(Object.keys(erroresPorError(otro, anterior)).sort()).toEqual([
      'constancia',
      'monto',
      'pagador',
      'trabajadorId',
    ]);
    const completo = {
      ...otro,
      trabajadorId: 't2',
      monto: '300,5',
      pagador: 'Ana López',
      constancia: 'firma' as const,
    };
    expect(datosPorError(completo).correcto).toMatchObject({ trabajadorId: 't2', monto: '300.5', fecha: null });
  });

  it('el monto del correcto no pasa del registrado y uno menor se confirma', () => {
    const otro = { ...anulacionPorErrorVacia('500.00'), dinero: 'a_otra_persona' as const, trabajadorId: 't2' };
    expect(otro.monto).toBe('500.00');
    expect(erroresPorError({ ...otro, monto: '500.01' }, anterior).monto).toContain('No puede pasar de');
    expect(erroresPorError(otro, anterior).monto).toBeUndefined();
    expect(confirmacionDeMontoMenor(otro, anterior)).toBeNull();
    expect(confirmacionDeMontoMenor({ ...otro, monto: '400' }, anterior)).toContain('100.00 vuelven a la caja');
  });

  it('el cierre lleva la causa y la respuesta solo cuando aplica', () => {
    const edicion = { ...cierreAbierto('anular', descuento(), { persona: 'Juan' }), motivo };
    expect(erroresDelCierre(edicion)).toHaveProperty('causa');
    expect(datosDeAnulacion({ ...edicion, causa: 'condonacion' })).toEqual({ motivo, causa: 'condonacion' });
    const porError = {
      ...edicion,
      causa: 'registro_por_error' as const,
      porError: { ...edicion.porError, dinero: 'no_salio' as const },
    };
    expect(datosDeAnulacion(porError)).toEqual({ motivo, causa: 'registro_por_error', dineroDeLaCaja: 'no_salio' });
  });
});
