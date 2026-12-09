import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ControlLechero } from './control-lechero.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { LecheInvalida } from './errores-de-leche.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const pedido = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-11-20',
  litros: '14.5',
  destino: 'venta' as const,
  retiroForzado: false,
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

describe('el control lechero', () => {
  it('guarda los litros con dos decimales', () => {
    const control = ControlLechero.registrar(empresaId, 'vaca', pedido());

    expect(control.instantanea()).toMatchObject({ litros: '14.50', destino: 'venta', retiroForzado: false });
  });

  it('rechaza litros en cero, negativos o fuera del rango de la columna', () => {
    for (const litros of ['0', '-1', '10000', 'abc'])
      expect(() => ControlLechero.registrar(empresaId, 'vaca', pedido({ litros }))).toThrow(LecheInvalida);
  });

  it('corregir cambia lo dicho y marca si hubo forzado; igual que antes no es un cambio', () => {
    const control = ControlLechero.registrar(empresaId, 'vaca', pedido());

    expect(() =>
      control.corregir({ fecha: '2026-11-20', litros: '14.50', destino: 'venta', retiroForzado: false }),
    ).toThrow(CambioSinEfecto);

    control.corregir({ fecha: '2026-11-20', litros: '14.50', destino: 'venta', retiroForzado: true });

    expect(control.instantanea().retiroForzado).toBe(true);
  });

  it('reconoce el reintento: mismo contenido con otra escritura de los litros coincide, otro destino no', () => {
    const control = ControlLechero.registrar(empresaId, 'vaca', pedido());
    const mismo = { hembraId: 'vaca', fecha: '2026-11-20', litros: '14.5', destino: 'venta' as const, jornadaId: null };

    expect(control.coincideCon(mismo)).toBe(true);
    expect(control.coincideCon({ ...mismo, destino: 'descarte' })).toBe(false);
    expect(control.coincideCon({ ...mismo, hembraId: 'otra' })).toBe(false);
  });
});
