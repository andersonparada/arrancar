import { describe, expect, it } from 'vitest';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';
import {
  avisoDelCobro,
  ayudaDeEfectivo,
  ayudaDeRetenciones,
  formaInicial,
  formasDelCobro,
  SIN_PERMISO_DE_DIRECTO,
  formasDisponibles,
  mediosDeLaForma,
  type EntornoDelCobro,
} from './formas-del-cobro';

describe('formas del cobro', () => {
  const entorno = (cambios: Partial<EntornoDelCobro> = {}): EntornoDelCobro => ({
    bancosActivo: true,
    libroDeVentasActivo: true,
    puedeCobrarDirecto: false,
    ...cambios,
  });
  const valores = (cambios: Partial<EntornoDelCobro>) => formasDisponibles(entorno(cambios)).map(({ valor }) => valor);
  const sinBancos = { bancosActivo: false };
  const sinLibro = { libroDeVentasActivo: false };

  it('con Bancos y Libro de ventas ofrece depósito y solo retenciones, sin aviso', () => {
    expect(valores({})).toEqual(['deposito', 'solo_retenciones']);
    expect(formaInicial(entorno())).toBe('deposito');
    expect(avisoDelCobro(entorno())).toBeNull();
  });

  it('con Bancos y sin Libro de ventas solo el depósito, sin aviso arriba', () => {
    expect(valores(sinLibro)).toEqual(['deposito']);
    expect(formaInicial(entorno(sinLibro))).toBe('deposito');
    expect(avisoDelCobro(entorno(sinLibro))).toBeNull();
  });

  it('sin Bancos y sin permiso del directo solo retenciones, y dice que falta el permiso', () => {
    expect(valores(sinBancos)).toEqual(['solo_retenciones']);
    expect(formaInicial(entorno(sinBancos))).toBe('solo_retenciones');
    expect(avisoDelCobro(entorno(sinBancos))).toBe(`Aquí solo puede anotar retenciones. ${SIN_PERMISO_DE_DIRECTO}`);
    const caja = entorno({ ...sinBancos, cajaEncendida: true });
    expect(avisoDelCobro(caja)).toContain('Cobro en caja');
  });

  it('el directo sale con Bancos y la caja apagada, o sin Bancos; con las dos cosas, no', () => {
    const directo = { puedeCobrarDirecto: true };
    expect(valores(directo)).toEqual(['deposito', 'directo', 'solo_retenciones']);
    expect(valores({ ...directo, cajaEncendida: true })).toEqual(['deposito', 'solo_retenciones']);
    expect(valores({ ...directo, ...sinBancos, ...sinLibro })).toEqual(['directo']);
    expect(valores({ ...directo, ...sinBancos, cajaEncendida: true })).toEqual(['directo', 'solo_retenciones']);
    expect(avisoDelCobro(entorno({ ...directo, ...sinBancos }))).toBeNull();
  });

  it('sin permiso, el directo se ve apagado y no cuenta como forma de cobrar', () => {
    const solo = entorno({ ...sinBancos, ...sinLibro });
    expect(formasDelCobro(solo)).toEqual([
      expect.objectContaining({ valor: 'directo', apagada: SIN_PERMISO_DE_DIRECTO }),
    ]);
    expect(formasDisponibles(solo)).toEqual([]);
    expect(formaInicial(solo)).toBeNull();
    expect(avisoDelCobro(solo)).toContain(SIN_PERMISO_DE_DIRECTO);
  });

  it('los medios del directo dependen de la caja y de Bancos; con caja, se dice dónde va el efectivo', () => {
    const medios = (cambios: Partial<EntornoDelCobro>) =>
      mediosDeLaForma('directo', entorno(cambios)).map(({ valor }) => valor);
    expect(medios({})).toEqual(['efectivo']);
    expect(medios({ ...sinBancos, cajaEncendida: true })).not.toContain('efectivo');
    expect(medios(sinBancos)).toHaveLength(4);
    expect(ayudaDeEfectivo(entorno({ ...sinBancos, cajaEncendida: true }), 'directo')).toContain('Cobro en caja');
    expect(ayudaDeEfectivo(entorno(sinBancos), 'directo')).toBeNull();
  });

  it('sin Libro de ventas explica las retenciones solo si el cliente debe algo que las admite', () => {
    const factura = { documentoId: null, origen: 'saldo_inicial', tipo: 'factura' } as CargoParaCobrar;
    const otroCargo = { ...factura, tipo: 'otro_cargo' } as CargoParaCobrar;
    expect(ayudaDeRetenciones(entorno(sinLibro), [factura])).toContain('no la perdone como diferencia');
    expect(ayudaDeRetenciones(entorno(sinLibro), [otroCargo])).toBeNull();
    expect(ayudaDeRetenciones(entorno(), [factura])).toBeNull();
    expect(ayudaDeRetenciones(entorno({ ...sinLibro, ...sinBancos }), [factura])).toBeNull();
  });

  it('los medios salen por nombre y solo retenciones no tiene', () => {
    expect(mediosDeLaForma('directo').map(({ texto }) => texto)).toEqual([
      'Cheque',
      'Efectivo',
      'Tarjeta',
      'Transferencia',
    ]);
    expect(mediosDeLaForma('deposito').map(({ valor }) => valor)).not.toContain('tarjeta');
    expect(mediosDeLaForma('solo_retenciones')).toEqual([]);
  });
});
