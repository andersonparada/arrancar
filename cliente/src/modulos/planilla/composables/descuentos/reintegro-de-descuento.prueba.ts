import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import {
  avisoAlAnularReintegro,
  datosDelReintegro,
  erroresDeReintegro,
  exitoAlAnularReintegro,
  ofreceConLaPlanilla,
  maximoAReintegrar,
  reintegroNuevo,
  resumenDelReintegro,
  textoDelReintegro,
  verReintegrosDe,
} from './reintegro-de-descuento';

beforeEach(() => setActivePinia(createPinia()));

const descuento = (cambios: Partial<Descuento> = {}): Descuento =>
  ({
    id: 'd1',
    estado: 'vigente',
    descontado: '300.00',
    reintegrado: '50.00',
    saldo: '200.00',
    ...cambios,
  }) as Descuento;

const nuevo = (porBancos = false) => reintegroNuevo({ descuento: descuento(), persona: 'Ana', porBancos });
const permisos = { verMontos: true, reintegrar: true };

describe('reintegros', () => {
  it('lo más que se devuelve es lo descontado sin reintegrar, o lo cobrado de más si ya terminó', () => {
    expect(maximoAReintegrar(descuento())).toBe(250);
    expect(maximoAReintegrar(descuento({ estado: 'terminado', saldo: '0.00' }))).toBe(0);
    expect(maximoAReintegrar(descuento({ estado: 'terminado', saldo: '-25.00' }))).toBe(25);
    expect(maximoAReintegrar(descuento({ estado: 'anulado' }))).toBe(0);
  });

  it('el botón sale si hay algo que devolver o ya se devolvió algo, y nunca sin ver montos', () => {
    const cerrado = descuento({ estado: 'terminado', saldo: '0.00' });
    expect(verReintegrosDe(cerrado, permisos)).toBe(true);
    expect(verReintegrosDe({ ...cerrado, reintegrado: '0.00' }, permisos)).toBe(false);
    expect(verReintegrosDe(descuento(), { verMontos: false, reintegrar: true })).toBe(false);
  });

  it('revisa monto, motivo y el medio solo cuando va por Bancos', () => {
    expect(Object.keys(erroresDeReintegro(nuevo())).sort()).toEqual(['monto', 'motivo']);
    expect(erroresDeReintegro({ ...nuevo(true), monto: '10', motivo: 'Se cobró dos veces' })).toEqual({
      cuentaBancariaId: expect.any(String),
    });
    expect(erroresDeReintegro({ ...nuevo(), monto: '251', motivo: 'Se cobró dos veces' }).monto).toContain('250');
  });

  it('con la planilla no manda medio; por Bancos manda solo el de su forma', () => {
    const base = { ...nuevo(), monto: ' 10,5 ', motivo: 'Se cobró dos veces' };
    expect(datosDelReintegro(base)).toEqual({ monto: '10.5', fecha: null, motivo: 'Se cobró dos veces' });
    const cheque = { ...base, porBancos: true, forma: 'cheque' as const, chequeraId: 'h1', cuentaBancariaId: 'c1' };
    expect(datosDelReintegro(cheque)).toMatchObject({ forma: 'cheque', chequeraId: 'h1', cuentaBancariaId: null });
    expect(resumenDelReintegro(base)).toContain('siguiente planilla');
  });
});

describe('cuando Bancos pide aprobación', () => {
  const base = {
    ...reintegroNuevo({ descuento: descuento(), persona: 'Ana', porBancos: true, cuentaBancariaId: 'c1' }),
    monto: '10',
    motivo: 'Se cobró dos veces',
  };

  it('solo manda «con la planilla» si se elige', () => {
    expect(datosDelReintegro(base)).not.toHaveProperty('conLaPlanilla');
    expect(datosDelReintegro({ ...base, conLaPlanilla: true })).toMatchObject({
      forma: 'transferencia',
      conLaPlanilla: true,
    });
  });

  it('el resumen dice que se paga con la siguiente planilla', () => {
    expect(resumenDelReintegro({ ...base, conLaPlanilla: true })).toContain('con la siguiente planilla');
  });

  it('lo que no se ha pagado se muestra pendiente', () => {
    const reintegro = { fecha: '2026-03-09', monto: '10.00', forma: 'en_planilla' as const };
    expect(textoDelReintegro({ ...reintegro, pendienteDePago: true } as never)).toContain('pendiente');
    expect(textoDelReintegro({ ...reintegro, pendienteDePago: false } as never)).not.toContain('pendiente');
  });
});

describe('con la relación terminada', () => {
  const terminado = {
    ...reintegroNuevo({ descuento: descuento({ relacionTerminada: true }), persona: 'Ana', porBancos: true }),
    monto: '10',
    motivo: 'Se cobró dos veces',
  };

  it('se ofrece devolverlo con el finiquito sin esperar a Bancos', () => {
    expect(ofreceConLaPlanilla(terminado)).toBe(true);
    expect(ofreceConLaPlanilla(nuevo(true))).toBe(false);
  });

  it('al elegirlo no pide forma ni cuenta y lo dice', () => {
    const elegido = { ...terminado, conLaPlanilla: true };
    expect(erroresDeReintegro(elegido)).toEqual({});
    expect(datosDelReintegro(elegido)).toEqual({
      monto: '10',
      fecha: null,
      motivo: 'Se cobró dos veces',
      conLaPlanilla: true,
    });
    expect(resumenDelReintegro(elegido)).toContain('finiquito');
  });
});

describe('anular un reintegro', () => {
  it('uno por pagar dice que no se movió dinero', () => {
    expect(avisoAlAnularReintegro('por_pagar')).toContain('páguelo');
    expect(exitoAlAnularReintegro('por_pagar')).toContain('no se movió dinero');
    expect(exitoAlAnularReintegro('vigente')).toContain('volvió a bajar');
  });
});
