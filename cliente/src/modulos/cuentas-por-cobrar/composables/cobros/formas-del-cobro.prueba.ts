import { describe, expect, it } from 'vitest';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';
import {
  avisoDelCobro,
  ayudaDeRetenciones,
  formaInicial,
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

  it('sin Bancos y con Libro de ventas solo retenciones, con aviso', () => {
    expect(valores(sinBancos)).toEqual(['solo_retenciones']);
    expect(formaInicial(entorno(sinBancos))).toBe('solo_retenciones');
    expect(avisoDelCobro(entorno(sinBancos))).toBe(
      'Aquí solo puede anotar retenciones. Para anotar el dinero que paga un cliente hace falta el módulo Bancos.',
    );
  });

  it('sin Bancos ni Libro de ventas no hay ninguna forma y sale el aviso', () => {
    const nada = entorno({ ...sinBancos, ...sinLibro });
    expect(formasDisponibles(nada)).toEqual([]);
    expect(formaInicial(nada)).toBeNull();
    expect(avisoDelCobro(nada)).toBe(
      'Todavía no se pueden anotar cobros aquí. Para anotar el dinero que paga un cliente hace falta el módulo Bancos; para descontar una retención, Libro de ventas.',
    );
  });

  it('con la caja encendida y sin Bancos manda a Cobro en caja', () => {
    const caja = { ...sinBancos, cajaEncendida: true };
    const enLaCaja = 'El dinero que paga un cliente se anota en Cobro en caja, con un turno abierto';
    expect(avisoDelCobro(entorno(caja))).toBe(`Aquí solo puede anotar retenciones. ${enLaCaja}.`);
    expect(avisoDelCobro(entorno({ ...caja, ...sinLibro }))).toBe(
      `Todavía no se pueden anotar cobros aquí. ${enLaCaja}. Para descontar una retención hace falta el módulo Libro de ventas.`,
    );
  });

  it('el directo pide su permiso y cómo obtener la autorización de una segunda persona', () => {
    expect(valores({ puedeCobrarDirecto: true })).toEqual(['deposito', 'solo_retenciones']);
    const directo = { puedeCobrarDirecto: true, hayAutorizacionDeCaja: true };
    expect(valores(directo)).toEqual(['deposito', 'directo', 'solo_retenciones']);
    expect(avisoDelCobro(entorno({ ...directo, ...sinBancos }))).toBeNull();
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
