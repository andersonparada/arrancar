import { describe, expect, it } from 'vitest';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { edicionInicialDeCobro, solicitudDeCobro } from './edicion-de-cobro';
import { erroresDelCobro } from './errores-del-cobro';
import { admiteRetencion, cargosPropuestos, retencionesCobrables } from './retenciones-iniciales';

const cargo = (id: string, cambios: Partial<CargoParaCobrar> = {}) =>
  ({
    id,
    documentoId: null,
    origen: 'saldo_inicial',
    tipo: 'factura',
    serie: 'A',
    numero: id,
    ...cambios,
  }) as CargoParaCobrar;
const retencion = (id: string, referencia: string | null, documentoId: string | null = null) =>
  ({ id, documentoId, referenciaDeSaldoInicial: referencia, monto: '5.00' }) as RetencionPorDescontar;

describe('retenciones sobre un saldo inicial', () => {
  it('solo la admiten los documentos del libro y las facturas y notas de débito de la carga', () => {
    expect(admiteRetencion(cargo('1', { tipo: 'nota_de_debito' }))).toBe(true);
    expect(admiteRetencion(cargo('1', { tipo: 'otro_cargo' }))).toBe(false);
    expect(admiteRetencion(cargo('1', { origen: 'venta_de_control' }))).toBe(false);
    expect(admiteRetencion(cargo('1', { origen: 'libro_de_ventas', documentoId: 'd' }))).toBe(true);
  });

  it('propone el documento solo si uno solo coincide con la referencia', () => {
    const cargos = [cargo('1'), cargo('2'), cargo('3', { serie: 'B', numero: '2' })];
    expect(cargosPropuestos([retencion('r', 'a-1'), retencion('s', '2')], cargos)).toEqual({ r: '1' });
  });

  it('no ofrece la de saldo inicial si no queda ningún saldo inicial, ni empareja nulos', () => {
    const libro = cargo('1', { origen: 'libro_de_ventas', documentoId: 'd' });
    expect(retencionesCobrables([retencion('r', 'A-9')], [libro])).toEqual([]);
    expect(retencionesCobrables([retencion('r', 'A-9')], [cargo('1')])).toHaveLength(1);
  });

  it('exige el documento y lo manda con la retención', () => {
    const edicion = { ...edicionInicialDeCobro('c'), forma: 'solo_retenciones' as const, retencionesElegidas: ['r'] };
    const retenciones = [retencion('r', 'A-9')];
    expect(erroresDelCobro(edicion, [cargo('1')], { retenciones })).toHaveProperty('retenciones');
    const elegida = { ...edicion, cargosDeRetencion: { r: '1' } };
    expect(erroresDelCobro(elegida, [cargo('1')], { retenciones })).toEqual({});
    expect(solicitudDeCobro(elegida).retenciones).toEqual([{ retencionId: 'r', cargoId: '1' }]);
  });
});
