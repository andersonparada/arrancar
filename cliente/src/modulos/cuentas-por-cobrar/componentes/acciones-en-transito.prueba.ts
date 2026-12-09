import { describe, expect, it } from 'vitest';
import type { Movimiento } from '../servicios/tipos-de-caja';
import { avisoDelDeposito, puedeAceptar, puedeRechazar } from './acciones-en-transito';

const deposito = { tipo: 'deposito' } as Movimiento;
const traslado = { tipo: 'traslado' } as Movimiento;

describe('acciones del dinero en tránsito', () => {
  it('con Bancos activo quien puede confirmar acepta el depósito con su nota, y el traslado siempre', () => {
    const contexto = { puedeConfirmar: true, bancosActivo: true };
    expect(puedeAceptar(deposito, contexto)).toBe(true);
    expect(puedeAceptar(deposito, { puedeConfirmar: false, bancosActivo: true })).toBe(false);
    expect(puedeAceptar(traslado, { puedeConfirmar: false, bancosActivo: true })).toBe(true);
    expect(avisoDelDeposito(deposito, contexto)).toContain('nota de Bancos');
    expect(avisoDelDeposito(traslado, contexto)).toBeNull();
  });

  it('sin Bancos el depósito lo confirma quien tiene el permiso', () => {
    expect(puedeAceptar(deposito, { puedeConfirmar: true, bancosActivo: false })).toBe(true);
    expect(puedeAceptar(deposito, { puedeConfirmar: false, bancosActivo: false })).toBe(false);
    expect(avisoDelDeposito(deposito, { puedeConfirmar: true, bancosActivo: false })).toBeNull();
  });

  it('rechazar depende del permiso, salvo en el traslado', () => {
    expect(puedeRechazar(deposito, { puedeConfirmar: false, bancosActivo: false })).toBe(false);
    expect(puedeRechazar(traslado, { puedeConfirmar: false, bancosActivo: true })).toBe(true);
  });
});
