import { describe, expect, it } from 'vitest';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { diferenciasDelCobro } from '../saldos/diferencia-menor';
import { cargosDeLaFactura, conCargosDeRetencion } from './cargo-de-la-retencion';
import { edicionInicialDeCobro, solicitudDeCobro, type EdicionDeCobro } from './edicion-de-cobro';

const cargo = (id: string, saldo: string): CargoParaCobrar => ({
  id,
  documentoId: 'd',
  origen: 'sin_auxiliar',
  tipo: 'factura',
  serie: null,
  numero: '1',
  fechaEmision: '2026-01-01',
  vencimiento: null,
  total: saldo,
  saldo,
  vencido: false,
});
const retencion = (id: string, monto: string): RetencionPorDescontar => ({
  id,
  documentoId: 'd',
  referenciaDeSaldoInicial: null,
  regla: 'iva_pequeno_contribuyente',
  nombreDeLaRegla: 'IVA',
  monto,
});
const edicion = (cambios: Partial<EdicionDeCobro> = {}): EdicionDeCobro => ({
  ...edicionInicialDeCobro('c'),
  retencionesElegidas: ['r'],
  ...cambios,
});
const cargos = [cargo('a', '100.00'), cargo('b', '180.00')];
const cargosDe = (cambios: Partial<EdicionDeCobro>, retenciones = [retencion('r', '100.00')]) =>
  conCargosDeRetencion(edicion(cambios), retenciones, cargos).cargosDeRetencion;

describe('cargo de cada retención', () => {
  it('propone el más antiguo donde quepa entera, contando lo que ya se le cobra', () => {
    expect(cargosDe({})).toEqual({ r: 'a' });
    expect(cargosDe({ aplicado: { a: '1.00' } })).toEqual({ r: 'b' });
    expect(cargosDe({ aplicado: { a: '1.00' }, forma: 'solo_retenciones' })).toEqual({ r: 'a' });
  });

  it('respeta lo que escogió el usuario y reparte dos retenciones', () => {
    expect(cargosDe({ cargosDeRetencion: { r: 'b' } })).toEqual({ r: 'b' });
    const dos = [retencion('r', '100.00'), retencion('s', '100.00')];
    expect(cargosDe({ retencionesElegidas: ['r', 's'] }, dos)).toEqual({ r: 'a', s: 'b' });
  });

  it('siempre manda el cargo, también con un solo cargo con saldo', () => {
    const uno = [cargo('a', '500.00')];

    const solicitud = solicitudDeCobro(conCargosDeRetencion(edicion(), [retencion('r', '10.00')], uno));

    expect(solicitud.retenciones).toEqual([{ retencionId: 'r', cargoId: 'a' }]);
    expect(cargosDeLaFactura(retencion('r', '10.00'), uno)).toHaveLength(1);
  });

  it('la diferencia menor resta la retención solo en el cargo escogido', () => {
    const escrito = edicion({ aplicado: { a: '99.50', b: '79.50' }, perdonadas: ['a', 'b'] });
    const disponibles = [retencion('r', '100.00')];
    const resuelto = conCargosDeRetencion(escrito, disponibles, cargos);

    expect(diferenciasDelCobro({ edicion: resuelto, disponibles, topeCentavos: 100 }, cargos)).toEqual([
      { cargoId: 'a', monto: '0.50' },
      { cargoId: 'b', monto: '0.50' },
    ]);
  });
});
