import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import { avisosDeDevolucion, medioOriginal, mediosDisponibles, type DatosDeLosAvisos } from './medios-de-devolucion';
import { resumenDeAnulacion } from './usar-anulacion-de-cobro';

const guardado = { efectivoPorDepositar: true, medio: 'efectivo' as const };
const transferido = { efectivoPorDepositar: false, medio: 'transferencia' as const };

describe('medios de una devolución', () => {
  it('con Bancos solo ofrece efectivo si todo sale de recibos directos por depositar', () => {
    const empresa = { bancosActivo: true, cajaEncendida: false };
    expect(mediosDisponibles([guardado], empresa)).toEqual(['efectivo', 'cheque', 'nota_de_debito']);
    expect(mediosDisponibles([guardado, transferido], empresa)).toEqual(['cheque', 'nota_de_debito']);
  });

  it('sin Bancos ofrece efectivo, salvo que la caja esté encendida y no salga de lo guardado', () => {
    const sin = { bancosActivo: false, cajaEncendida: false };
    expect(mediosDisponibles([transferido], sin)).toEqual(['efectivo', 'cheque', 'transferencia', 'tarjeta']);
    expect(mediosDisponibles([transferido], { ...sin, cajaEncendida: true })).not.toContain('efectivo');
    expect(mediosDisponibles([guardado], { ...sin, cajaEncendida: true })).toContain('efectivo');
  });

  it('propone el medio original solo si es uno y se admite', () => {
    expect(medioOriginal([guardado], ['efectivo', 'cheque'])).toBe('efectivo');
    expect(medioOriginal([transferido], ['cheque'])).toBeNull();
    expect(medioOriginal([guardado, transferido], ['efectivo', 'transferencia'])).toBeNull();
  });

  const datos = (cambios: Partial<DatosDeLosAvisos> = {}): DatosDeLosAvisos => ({
    bancosActivo: false,
    cajaEncendida: false,
    elegidos: [guardado],
    medio: 'efectivo',
    totalCentavos: 3_000_000,
    avisoDesdeCentavos: 3_000_000,
    ...cambios,
  });

  it('avisa del efectivo grande; 0 lo apaga y otro medio no lo lleva', () => {
    expect(avisosDeDevolucion(datos())).toEqual([expect.stringContaining('monto grande')]);
    expect(avisosDeDevolucion(datos({ avisoDesdeCentavos: 0 }))).toEqual([]);
    expect(avisosDeDevolucion(datos({ medio: 'cheque' }))).toEqual([]);
    expect(avisosDeDevolucion(datos({ totalCentavos: 100 }))).toEqual([]);
  });

  it('con la caja dice de dónde entregarlo o por qué no se puede', () => {
    const caja = { cajaEncendida: true, totalCentavos: 100 };
    expect(avisosDeDevolucion(datos(caja))).toEqual([expect.stringContaining('no de la caja')]);
    const otros = datos({ ...caja, elegidos: [transferido], medio: null });
    expect(avisosDeDevolucion(otros)).toEqual([expect.stringContaining('turno abierto')]);
  });
});

describe('texto al anular un cobro', () => {
  // El monto se formatea con el formato de la sesión.
  beforeEach(() => setActivePinia(createPinia()));

  const cobro = (cambios: Partial<CobroConDetalle>) =>
    ({ numeroImpreso: 'RC-1', clienteNombre: 'Ana', monto: '10.00', movimientoId: 'm', ...cambios }) as CobroConDetalle;

  it('solo el depósito dice que su movimiento se anula; la nota ligada sigue en Bancos', () => {
    expect(resumenDeAnulacion(cobro({ forma: 'deposito' }))).toContain('también se anula');
    const ligada = resumenDeAnulacion(cobro({ forma: 'nota_ligada' }));
    expect(ligada).toContain('sigue en la cuenta');
    expect(ligada).not.toContain('también se anula');
    expect(resumenDeAnulacion(cobro({ forma: 'directo', movimientoId: null }))).not.toContain('Bancos');
  });

  it('al anular avisa que regresar el dinero es devolver', () => {
    expect(resumenDeAnulacion(cobro({ forma: 'deposito' }))).toContain('use Devolver');
    expect(resumenDeAnulacion(cobro({ forma: 'solo_retenciones' }))).not.toContain('use Devolver');
  });
});
