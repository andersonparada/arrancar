import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import {
  datosDelReintegro,
  erroresDeReintegro,
  ofreceConLaPlanilla,
  reintegroNuevo,
  resumenDelReintegro,
  vaEnEfectivo,
} from './reintegro-de-descuento';
import { reintegroDeEmbargo } from './reintegro-de-embargo';

const descuento = { id: 'd1', clase: 'embargo_comun', maximoAReintegrar: '400.00' } as unknown as Descuento;

const resumen = {
  porReintegrar: '400.00',
  autorizadoPorUsted: false,
  retenidoPorOtraOrden: false,
  pendientes: [],
  trabajaAqui: false,
};

const deQuienSeFue = {
  ...reintegroNuevo({ descuento, persona: 'Berta', porBancos: false }),
  seLePagaAparte: true,
  monto: '400',
  motivo: 'Se le retuvo de más',
  recibidoPor: 'Berta',
};

beforeEach(() => setActivePinia(createPinia()));

describe('devolver a quien ya no trabaja aquí', () => {
  it('lo dice el servidor, salvo que todavía le quede el finiquito', () => {
    expect(reintegroDeEmbargo(descuento, resumen).seLePagaAparte).toBe(true);
    expect(reintegroDeEmbargo(descuento, { ...resumen, trabajaAqui: true }).seLePagaAparte).toBe(false);
    const conFiniquito = { ...descuento, seDevuelveConElFiniquito: true };
    expect(reintegroDeEmbargo(conFiniquito, resumen).seLePagaAparte).toBe(false);
  });

  it('sin Bancos va en efectivo, con quien firma, y nunca con la planilla', () => {
    expect(vaEnEfectivo(deQuienSeFue)).toBe(true);
    expect(ofreceConLaPlanilla(deQuienSeFue)).toBe(false);
    expect(datosDelReintegro(deQuienSeFue)).toMatchObject({ forma: 'efectivo', recibidoPor: 'Berta' });
    expect(resumenDelReintegro(deQuienSeFue)).toContain('en efectivo');
    expect(erroresDeReintegro({ ...deQuienSeFue, recibidoPor: '' })).toHaveProperty('recibidoPor');
  });

  it('con Bancos sale por el banco', () => {
    const porBancos = { ...deQuienSeFue, porBancos: true, cuentaBancariaId: 'c1' };

    expect(vaEnEfectivo(porBancos)).toBe(false);
    expect(datosDelReintegro(porBancos).forma).toBe('transferencia');
  });
});
