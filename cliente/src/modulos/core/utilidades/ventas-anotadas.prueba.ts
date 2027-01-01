import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  hayDeOtraCaja,
  avisoDelDia,
  textoDeLaVenta,
  razonParaNoLigar,
  cuadra,
  faltaParaLigar,
  mesDeLasVentas,
  preguntaDe,
  respuestaDeSi,
  sumaElegida,
  tituloDeLaPregunta,
  type LoElegido,
  type VentaPorLigar,
} from './ventas-anotadas';

const venta = (cambios: Partial<VentaPorLigar> = {}): VentaPorLigar => ({
  ventaId: 'a',
  numero: '12',
  fecha: '2027-01-15',
  totalCentavos: 5000,
  condicion: 'contado',
  motivo: null,
  ...cambios,
});

const dos = [venta(), venta({ ventaId: 'b', numero: '13' })];

const elegido = (cambios: Partial<LoElegido> = {}): LoElegido => ({
  ids: ['a'],
  mes: 'corresponde',
  motivo: '',
  hayQueElegir: false,
  ...cambios,
});

// Los montos y las fechas salen con el formato de la empresa de la sesión.
beforeEach(() => setActivePinia(createPinia()));

describe('la pregunta de la venta ya anotada', () => {
  it('solo el rechazo de la pregunta la abre', () => {
    const detalles = { ventas: dos, mas: 1, delDia: null };
    expect(preguntaDe({ codigo: 'factura_de_venta_anotada', detalles })).toMatchObject({ mas: 1, enOtraCaja: 0 });
    expect(preguntaDe({ codigo: 'documento_repetido', detalles })).toBeNull();
    expect(preguntaDe(new Error('sin red'))).toBeNull();
  });

  it('nombra el número cuando solo hay una que se pueda ligar', () => {
    expect(tituloDeLaPregunta([venta(), venta({ ventaId: 'b', motivo: 'con_devolucion' })])).toBe(
      '¿Es la factura de la venta n.º 12?',
    );
    expect(tituloDeLaPregunta(dos)).toBe('¿Es la factura de una venta ya anotada?');
  });

  it('avisa lo del día en singular y plural', () => {
    expect(avisoDelDia({ cuantas: 1, totalCentavos: 2500 })).toContain('hay 1 venta sin factura');
    expect(avisoDelDia({ cuantas: 3, totalCentavos: 2500 })).toContain('hay 3 ventas sin factura');
  });
});

describe('elegir varias ventas', () => {
  it('cuadra solo con la suma exacta', () => {
    expect(sumaElegida(dos, ['a', 'b'])).toBe(10000);
    expect(cuadra(dos, ['a', 'b'], 10000)).toBe(true);
    expect(cuadra(dos, ['a'], 10000)).toBe(false);
    expect(cuadra(dos, [], 0)).toBe(false);
  });
});

describe('el mes del impuesto', () => {
  const meses = mesDeLasVentas(dos, ['a'], '2027-02-03');

  it('solo se pregunta si la entrega fue en un mes anterior', () => {
    expect(meses).toEqual({ clase: 'elegir', entrega: '2027-01', factura: '2027-02' });
    expect(mesDeLasVentas(dos, ['a'], '2027-01-31')).toBeNull();
    const deDos = [venta(), venta({ ventaId: 'b', fecha: '2026-12-20' })];
    expect(mesDeLasVentas(deDos, ['a', 'b'], '2027-02-03')).toEqual({ clase: 'varios' });
  });

  it('lo que corresponde no manda fecha', () => {
    expect(respuestaDeSi(elegido(), meses)).toEqual({ ventasAnotadas: ['a'] });
  });

  it('dejarlo en el mes de la factura pide el motivo y lo manda', () => {
    expect(faltaParaLigar(elegido({ mes: 'factura' }), meses)).toContain('Escriba por qué');
    expect(respuestaDeSi(elegido({ mes: 'factura', motivo: ' se cobró hoy ' }), meses)).toEqual({
      ventasAnotadas: ['a'],
      fechaDelImpuesto: '2027-02-01',
      motivoDelImpuesto: 'se cobró hoy',
    });
  });

  it('cuando el sistema no propone, hay que elegir y el de la factura no pide motivo', () => {
    expect(faltaParaLigar(elegido({ mes: '', hayQueElegir: true }), meses)).toContain('Elija el mes');
    expect(faltaParaLigar(elegido({ mes: 'factura', hayQueElegir: true }), meses)).toBeNull();
    expect(respuestaDeSi(elegido({ mes: 'entrega', hayQueElegir: true }), meses).fechaDelImpuesto).toBe('2027-01-01');
  });

  it('con una venta de otra caja el de la factura pide motivo, aunque haya que elegir', () => {
    const elegidoAsi = elegido({ mes: 'factura', hayQueElegir: true, deOtraCaja: true });

    expect(faltaParaLigar(elegidoAsi, meses)).toContain('Escriba por qué');
    expect(faltaParaLigar({ ...elegidoAsi, motivo: 'Lo dijo el contador' }, meses)).toBeNull();
  });

  it('sin venta elegida no se liga', () => {
    expect(faltaParaLigar(elegido({ ids: [] }), null)).toBe('Elija la venta.');
  });
});

describe('lo de una caja que no ve', () => {
  it('no dice si fue fiada ni el motivo, y el monto del día se calla', () => {
    const ajena = { ventaId: 'v', numero: '7', fecha: '2027-01-03', totalCentavos: 11200 };

    expect(textoDeLaVenta({ ...ajena, condicion: null, motivo: null })).not.toMatch(/fiada|contado/);
    expect(razonParaNoLigar('otra_caja')).toContain('es de una caja que usted no ve');
    expect(hayDeOtraCaja([{ ...ajena, condicion: null, motivo: null }], ['v'])).toBe(true);
    expect(avisoDelDia({ cuantas: 3, totalCentavos: null })).toContain('algunas de cajas que usted no ve');
  });
});
