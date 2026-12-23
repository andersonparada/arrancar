import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RetencionDeFicha } from '../../servicios/tipos-de-cobros';
import { resumenDeQuitarRetencion, retencionesQuitables } from './usar-quitar-retencion';

beforeEach(() => setActivePinia(createPinia()));

const retencion = (cambios: Partial<RetencionDeFicha> = {}): RetencionDeFicha => ({
  id: 'r1',
  cargoId: 'c1',
  documento: 'A-1',
  tipo: 'factura',
  autorizacionFel: null,
  monto: '500.00',
  vigente: true,
  retencionRecibidaId: 'rr1',
  constancia: null,
  ...cambios,
});

describe('quitar una retención ya aplicada', () => {
  it('se ofrece en recibos vigentes y rechazados, no en anulados', () => {
    const con = (estado: 'vigente' | 'anulado' | 'rechazado') =>
      retencionesQuitables({ estado, forma: 'deposito', retenciones: [retencion()] });

    expect([con('vigente'), con('rechazado'), con('anulado')]).toEqual([true, true, false]);
  });

  it('de un recibo de solo retenciones no se quita la última', () => {
    const con = (retenciones: RetencionDeFicha[]) =>
      retencionesQuitables({ estado: 'vigente', forma: 'solo_retenciones', retenciones });

    expect(con([retencion(), retencion({ id: 'r2', vigente: false })])).toBe(false);
    expect(con([retencion(), retencion({ id: 'r2' })])).toBe(true);
  });

  it('con constancia avisa que cobrar ese monto sería cobrarlo dos veces', () => {
    expect(resumenDeQuitarRetencion(retencion())).not.toContain('dos veces');
    expect(resumenDeQuitarRetencion(retencion({ constancia: 'ISR-9' }))).toContain(
      'con la constancia ISR-9. Si le cobra ese monto, se lo estaría cobrando dos veces',
    );
  });
});
