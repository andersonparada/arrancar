import { describe, expect, it } from 'vitest';
import {
  CalculoDeLineas,
  type LineaPedida,
  type ProductoParaVender,
  type TopesDeDescuento,
} from './calculo-de-lineas.js';
import {
  DescuentoSobreElMaximo,
  LineaSinPrecio,
  ProductoNoVendible,
  ProductoPorVincular,
  VentaInvalida,
} from './errores-de-ventas.js';
import { RequiereInventarios, RequiereProduccion } from './errores-de-descarga.js';

const TOPES: TopesDeDescuento = { sinPermisoEnCentesimas: 1000, maximoEnCentesimas: 5000 };

const producto = (id: string, cambios: Partial<ProductoParaVender> = {}): ProductoParaVender => ({
  id,
  nombre: `Producto ${id}`,
  tipo: 'servicio',
  descarga: 'ninguna',
  articuloId: null,
  precioEnCentavos: 5000,
  claseFiscal: 'gravada',
  conceptoDeIngresoId: null,
  activo: true,
  componentes: [],
  ...cambios,
});

const pedida = (productoId: string, cantidad = '1', descuento: LineaPedida['descuento'] = null): LineaPedida => ({
  productoId,
  cantidad,
  descuento,
});

const calcular = (
  productos: ProductoParaVender[],
  lineas: LineaPedida[],
  opciones: { controlaExistencias?: boolean } = {},
) =>
  new CalculoDeLineas({ topes: TOPES, controlaExistencias: opciones.controlaExistencias ?? false }).calcular(
    lineas,
    new Map(productos.map((p) => [p.id, p])),
  );

describe('cálculo de las líneas de una venta', () => {
  it('el servidor pone el precio: cantidad por precio, en centavos y con el redondeo del medio hacia arriba', () => {
    const resultado = calcular([producto('a', { precioEnCentavos: 333 })], [pedida('a', '1.5')]);

    expect(resultado.lineas[0]).toMatchObject({ cantidad: '1.5', precioUnitario: '3.33', total: '5.00' });
    expect(resultado.totalEnCentavos).toBe(500);
  });

  it('suma líneas y descuentos en subtotal, descuento y total', () => {
    const resultado = calcular(
      [producto('a'), producto('b', { precioEnCentavos: 1000 })],
      [pedida('a', '2', { tipo: 'monto', valor: '5.00' }), pedida('b', '3')],
    );

    expect(resultado).toMatchObject({ subtotalEnCentavos: 13_000, descuentoEnCentavos: 500, totalEnCentavos: 12_500 });
    expect(resultado.lineas.map((linea) => linea.orden)).toEqual([1, 2]);
  });

  it('un descuento en porcentaje se calcula sobre la línea y avisa si pasa del tope sin permiso', () => {
    const dentro = calcular([producto('a')], [pedida('a', '1', { tipo: 'porcentaje', valor: '10' })]);
    const encima = calcular([producto('a')], [pedida('a', '1', { tipo: 'porcentaje', valor: '10.01' })]);

    expect(dentro.lineas[0]).toMatchObject({ descuento: '5.00', descuentoSobreElTope: false });
    expect(encima.lineas[0]!.descuentoSobreElTope).toBe(true);
    expect(encima.descuentoSobreElTopeEnCentavos).toBe(encima.descuentoEnCentavos);
  });

  it('un descuento sobre el máximo se rechaza, aunque haya permiso', () => {
    const pasa = () => calcular([producto('a')], [pedida('a', '1', { tipo: 'porcentaje', valor: '50.01' })]);

    expect(pasa).toThrow(DescuentoSobreElMaximo);
  });

  it('un descuento nunca deja la línea en cero: una cortesía no es un descuento del 100 %', () => {
    const tope = { sinPermisoEnCentesimas: 10_000, maximoEnCentesimas: 10_000 };
    const cortesia = () =>
      new CalculoDeLineas({ topes: tope, controlaExistencias: false }).calcular(
        [pedida('a', '1', { tipo: 'porcentaje', valor: '100' })],
        new Map([['a', producto('a')]]),
      );

    expect(cortesia).toThrow(DescuentoSobreElMaximo);
  });

  it('rechaza un producto sin precio, una cantidad mal escrita y un descuento mal escrito', () => {
    expect(() => calcular([producto('a', { precioEnCentavos: 0 })], [pedida('a')])).toThrow(LineaSinPrecio);
    expect(() => calcular([producto('a')], [pedida('a', '0')])).toThrow(VentaInvalida);
    expect(() => calcular([producto('a')], [pedida('a', '1.00001')])).toThrow(VentaInvalida);
    expect(() => calcular([producto('a')], [pedida('a', '1', { tipo: 'monto', valor: '-1' })])).toThrow(VentaInvalida);
    expect(() => calcular([producto('a')], [pedida('a', '1', { tipo: 'porcentaje', valor: '101' })])).toThrow(
      VentaInvalida,
    );
  });

  it('un producto que no vino, o inactivo, no se vende', () => {
    expect(() => calcular([], [pedida('a')])).toThrow(ProductoNoVendible);
    expect(() => calcular([producto('a', { activo: false })], [pedida('a')])).toThrow(ProductoNoVendible);
  });

  it('lo que descarga existencias solo se vende si la empresa las controla, y la receta espera a Producción', () => {
    const articulo = producto('a', { tipo: 'articulo', descarga: 'existencia', articuloId: 'x' });
    const platillo = producto('p', { tipo: 'platillo', descarga: 'receta', articuloId: 'x' });

    const conControl = { controlaExistencias: true };

    expect(() => calcular([articulo], [pedida('a')])).toThrow(RequiereInventarios);
    expect(() => calcular([platillo], [pedida('p')], conControl)).toThrow(RequiereProduccion);
    const lineas = calcular([articulo], [{ ...pedida('a'), loteId: 'lote' }], conControl).lineas;
    expect(lineas[0]).toMatchObject({
      ...{ descarga: 'existencia', articuloId: 'x' },
      lotes: [{ loteId: 'lote', cantidad: expect.any(String) }],
    });
  });

  it('un bien sin existencia se vende solo si la empresa no controla existencias', () => {
    const bien = producto('b', { tipo: 'bien_sin_existencia' });

    expect(calcular([bien], [pedida('b')]).totalEnCentavos).toBe(5000);
    expect(() => calcular([bien], [pedida('b')], { controlaExistencias: true })).toThrow(ProductoPorVincular);
  });
});

describe('combos', () => {
  const cafe = producto('cafe', { precioEnCentavos: 800 });
  const pan = producto('pan', { precioEnCentavos: 400 });
  const combo = producto('combo', {
    tipo: 'combo',
    precioEnCentavos: 1000,
    componentes: [
      { producto: cafe, cantidadEnDiezmilesimas: 10_000 },
      { producto: pan, cantidadEnDiezmilesimas: 20_000 },
    ],
  });

  it('solo la línea del combo suma a la venta y sus componentes reparten el total sin perder un centavo', () => {
    const resultado = calcular([combo], [pedida('combo', '1')]);

    expect(resultado.totalEnCentavos).toBe(1000);
    expect(resultado.lineas.map((linea) => [linea.orden, linea.ordenDelCombo, linea.productoId])).toEqual([
      [1, null, 'combo'],
      [2, 1, 'cafe'],
      [3, 1, 'pan'],
    ]);
    const partes = resultado.lineas.slice(1).map((linea) => Number(linea.total.replace('.', '')));
    expect(partes.reduce((suma, parte) => suma + parte, 0)).toBe(1000);
    expect(resultado.lineas[2]).toMatchObject({ cantidad: '2' });
  });

  it('el descuento del combo baja lo que reparten los componentes', () => {
    const resultado = calcular([combo], [pedida('combo', '2', { tipo: 'monto', valor: '4.00' })]);

    expect(resultado.totalEnCentavos).toBe(1600);
    const partes = resultado.lineas.slice(1).map((linea) => Number(linea.total.replace('.', '')));
    expect(partes.reduce((suma, parte) => suma + parte, 0)).toBe(1600);
    expect(resultado.lineas.slice(1).map((linea) => linea.descuento)).toEqual(['0.00', '0.00']);
  });

  it('un combo con un componente que descarga no se vende sin control de existencias', () => {
    const articulo = producto('art', { tipo: 'articulo', descarga: 'existencia', articuloId: 'x' });
    const malo = producto('malo', {
      tipo: 'combo',
      componentes: [{ producto: articulo, cantidadEnDiezmilesimas: 10_000 }],
    });

    expect(() => calcular([malo], [pedida('malo')])).toThrow(RequiereInventarios);
    const lineas = calcular([malo], [pedida('malo')], { controlaExistencias: true }).lineas;
    expect(lineas.map((linea) => linea.descarga)).toEqual(['ninguna', 'existencia']);
  });
});

describe('el bien que no pasa por bodega', () => {
  const bien = { tipo: 'bien_sin_existencia' as const };

  it('con el control encendido se vende y no descarga; sin la casilla sigue por vincular', () => {
    const fuera = producto('a', { ...bien, fueraDeBodega: true });

    expect(calcular([fuera], [pedida('a')], { controlaExistencias: true }).lineas[0]).toMatchObject({
      descarga: 'ninguna',
    });
    expect(() => calcular([producto('a', bien)], [pedida('a')], { controlaExistencias: true })).toThrow(
      ProductoPorVincular,
    );
  });
});
