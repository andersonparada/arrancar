import { describe, expect, it } from 'vitest';
import { CalculoDeLineas, type LineaPedida, type ProductoParaVender } from './calculo-de-lineas.js';
import { precioUnitarioDeLaLinea } from './documento-por-certificar.js';
import { DescuentoSobreElMaximo, VentaInvalida } from './errores-de-ventas.js';

const TOPES = { sinPermisoEnCentesimas: 1000, maximoEnCentesimas: 5000 };

const queso = (precioEnCentavos: number, cambios: Partial<ProductoParaVender> = {}): ProductoParaVender => ({
  id: 'queso',
  nombre: 'Queso',
  tipo: 'servicio',
  descarga: 'ninguna',
  articuloId: null,
  precioEnCentavos,
  claseFiscal: 'gravada',
  conceptoDeIngresoId: null,
  activo: true,
  componentes: [],
  ...cambios,
});

const porMonto = (cantidad: string, monto: string, descuento: LineaPedida['descuento'] = null): LineaPedida => ({
  productoId: 'queso',
  cantidad,
  monto,
  descuento,
});

const calcular = (producto: ProductoParaVender, ...lineas: LineaPedida[]) =>
  new CalculoDeLineas({ topes: TOPES, controlaExistencias: false }).calcular(lineas, new Map([['queso', producto]]));

const calcularSinTope = (producto: ProductoParaVender, pedida: LineaPedida) =>
  new CalculoDeLineas({
    topes: { sinPermisoEnCentesimas: 10_000, maximoEnCentesimas: 10_000 },
    controlaExistencias: false,
  }).calcular([pedida], new Map([['queso', producto]]));

describe('venta por monto', () => {
  it('Q25 a Q27.00: la cantidad ya da el monto y no se guarda nada aparte', () => {
    const [linea] = calcular(queso(2700), porMonto('0.9259', '25.00')).lineas;

    expect(linea).toMatchObject({ cantidad: '0.9259', total: '25.00', importePorMonto: null });
  });

  it('con un precio mayor de Q100 ninguna cantidad da el monto: se cobra lo pedido y la línea guarda el importe', () => {
    const resultado = calcular(queso(15_000), porMonto('0.1667', '25.00'));

    expect(resultado.lineas[0]).toMatchObject({ cantidad: '0.1667', total: '25.00', importePorMonto: '25.00' });
    expect(resultado).toMatchObject({ subtotalEnCentavos: 2500, totalEnCentavos: 2500 });
  });

  it('lo exento se cobra igual: el precio ya es el final', () => {
    const [linea] = calcular(queso(15_000, { claseFiscal: 'exenta' }), porMonto('0.1667', '25.00')).lineas;

    expect(linea).toMatchObject({ claseFiscal: 'exenta', total: '25.00' });
  });

  it.each([
    [{ tipo: 'porcentaje', valor: '10' } as const, '1.0289', '2.78'],
    [{ tipo: 'monto', valor: '5.00' } as const, '1.1111', '5.00'],
  ])('con descuento %o se cobra lo pedido y el descuento da más producto', (descuento, cantidad, descontado) => {
    const resultado = calcular(queso(2700), porMonto(cantidad, '25.00', descuento));

    expect(resultado.lineas[0]).toMatchObject({ cantidad, descuento: descontado, total: '25.00' });
    expect(resultado.totalEnCentavos).toBe(2500);
  });

  it('cualquier monto y porcentaje se cobran al centavo, también con precios grandes', () => {
    for (let centavos = 101; centavos <= 900; centavos += 7) {
      const monto = (centavos / 100).toFixed(2);
      const precio = 123_457;
      const descuento = { tipo: 'porcentaje', valor: '33.33' } as const;
      // El bruto que, descontado, da el monto, y su cantidad más cercana: como la pantalla.
      let bruto = centavos;
      while (bruto - Number((BigInt(bruto) * 3333n + 5000n) / 10_000n) < centavos) bruto += 1;
      const diez = Number((BigInt(bruto) * 20_000n + BigInt(precio)) / (BigInt(precio) * 2n));
      const cantidad = (diez / 10_000).toFixed(4);

      expect(calcular(queso(precio), porMonto(cantidad, monto, descuento)).totalEnCentavos).toBe(centavos);
    }
  });

  it('dos renglones por monto en la misma venta suman exacto', () => {
    const resultado = calcular(queso(15_000), porMonto('0.1667', '25.00'), porMonto('0.0667', '10.00'));

    expect(resultado.totalEnCentavos).toBe(3500);
  });

  it('el descuento sobre el máximo se rechaza como en cualquier línea', () => {
    const pedida = porMonto('2.7778', '25.00', { tipo: 'porcentaje', valor: '66.67' });

    expect(() => calcular(queso(2700), pedida)).toThrow(DescuentoSobreElMaximo);
  });

  it.each(['99.99', '99.90', '99.50', '99', '50'])(
    'el monto más grande con %s % de descuento se rechaza sin quedarse calculando',
    (valor) => {
      const pedida = porMonto('1', '999999999999.99', { tipo: 'porcentaje', valor });

      expect(() => calcular(queso(2700), pedida)).toThrow(valor === '50' ? VentaInvalida : DescuentoSobreElMaximo);
      expect(() => calcularSinTope(queso(2700), pedida)).toThrow('demasiado grande');
    },
  );

  it('un monto grande con el descuento casi entero todavía se cobra al centavo', () => {
    const pedida = porMonto('370370370.3704', '1000000.00', { tipo: 'porcentaje', valor: '99.99' });

    expect(calcularSinTope(queso(2700), pedida).totalEnCentavos).toBe(100_000_000);
  });

  it('un descuento en dinero que saca el importe de lo que se puede guardar se rechaza', () => {
    const pedida = porMonto('1', '999999999999.99', { tipo: 'monto', valor: '0.01' });

    expect(() => calcular(queso(2700), pedida)).toThrow('demasiado grande');
  });

  it.each([
    ['una cantidad que no es la del monto', porMonto('1', '25.00')],
    ['un monto de cero', porMonto('1', '0')],
    ['un monto que no alcanza ni para una diezmilésima', porMonto('0.0001', '0.01')],
  ])('rechaza %s', (_caso, pedida) => {
    expect(() => calcular(queso(1_000_000), pedida)).toThrow(VentaInvalida);
  });

  it('la factura electrónica lleva un precio unitario que da lo cobrado', () => {
    const linea = { cantidad: '0.0267', totalCentavos: 2500, descuentoCentavos: 0, precioUnitarioCentavos: 93_500 };

    expect(precioUnitarioDeLaLinea(linea as never)).toBe('936.3295880150');
  });
});
