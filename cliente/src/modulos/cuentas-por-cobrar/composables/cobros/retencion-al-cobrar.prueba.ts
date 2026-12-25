/** Lo recibido se ajusta a la retención de cada factura y se avisa la que se cobra completa sin marcarla. */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { edicionInicialDeCobro, retencionNuevaVacia, type EdicionDeCobro } from './edicion-de-cobro';
import { erroresDelCobro } from './errores-del-cobro';
import { excesoPorRetencion, retenidoPorCargo, textoDelNeto } from './neto-de-retencion';
import { marcarLaRetencion, retencionSinMarcar } from './retencion-sin-marcar';

const cargo = (id: string, saldo: string): CargoParaCobrar => ({
  id,
  documentoId: `doc-${id}`,
  origen: 'libro_de_ventas',
  tipo: 'factura',
  serie: 'A',
  numero: id,
  fechaEmision: '2026-01-01',
  vencimiento: null,
  total: saldo,
  saldo,
  vencido: false,
});

const edicion = (cambios: Partial<EdicionDeCobro> = {}): EdicionDeCobro => ({
  ...edicionInicialDeCobro('cliente-1'),
  medio: 'transferencia',
  cuentaBancariaId: 'cuenta-1',
  ...cambios,
});

const cargos = [cargo('1', '6000.00'), cargo('2', '500.00')];
const informada = { id: 'r1', documentoId: 'doc-1', monto: '300.00' } as RetencionPorDescontar;
const nueva = { ...retencionNuevaVacia('1'), monto: '300.00' };

describe('retención al cobrar', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('solo baja el dinero de la factura retenida', () => {
    const retenidos = retenidoPorCargo(edicion({ retencionesNuevas: [nueva] }), [], cargos);
    expect(retenidos).toEqual({ '1': 30000, '2': 0 });
    expect(textoDelNeto(cargos[0]!, retenidos['1'])).toBe('5700.00');
    expect(textoDelNeto(cargos[1]!, retenidos['2'])).toBe('500.00');
  });

  it('si no cabe, el error va en la factura y reemplaza al del monto recibido', () => {
    const cobro = edicion({ aplicado: { '1': '6000.00' }, monto: '5700.00', retencionesNuevas: [nueva] });
    const errores = erroresDelCobro(cobro, cargos);
    expect(errores['cargo-1']).toContain('en dinero solo faltan');
    expect(errores).not.toHaveProperty('monto');
    expect(excesoPorRetencion('5700.00', cargos[0]!, 30000)).toBeNull();
    expect(excesoPorRetencion('1000.00', cargos[0]!, 30000)).toBeNull();
  });

  it('avisa la factura cobrada completa con su retención sin marcar y la marca', () => {
    const cobro = edicion({ aplicado: { '1': '6000.00' }, monto: '6000.00' });
    const caso = retencionSinMarcar(cobro, [informada], cargos)!;
    expect(caso).toMatchObject({ montoCentavos: 30000, cobradoCentavos: 600000 });
    marcarLaRetencion(cobro, caso, { disponibles: [informada], cargos });
    expect(cobro).toMatchObject({ aplicado: { '1': '5700.00' }, monto: '', retencionesElegidas: ['r1'] });
    expect(retencionSinMarcar(cobro, [informada], cargos)).toBeNull();
  });

  it('un abono parcial no avisa', () => {
    expect(retencionSinMarcar(edicion({ aplicado: { '1': '1000.00' } }), [informada], cargos)).toBeNull();
  });
});
