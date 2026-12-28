import { describe, expect, it } from 'vitest';
import { conElPrecioAlVender, rebajaDeLinea } from './precio-al-vender.js';
import type { LineaPedida } from './calculo-de-lineas.js';

const producto = { nombre: 'Maíz, quintal', tipo: 'articulo' as const, precioEnCentavos: 10_000 };
const linea = (cambios: Partial<LineaPedida> = {}): LineaPedida => ({
  productoId: 'p',
  cantidad: '1',
  descuento: null,
  ...cambios,
});
const topes = { sinPermisoEnCentesimas: 0, maximoEnCentesimas: 3000 };

describe('el precio escrito de una línea', () => {
  it('igual al normal deja la línea como cualquiera', () => {
    const resultado = conElPrecioAlVender(producto, linea({ precioAlVender: '100.00' }));
    expect(resultado.referenciaEnCentavos).toBeNull();
  });

  it('distinto cobra el escrito y recuerda el normal', () => {
    const resultado = conElPrecioAlVender(producto, linea({ precioAlVender: '87.35' }));
    expect(resultado).toMatchObject({ producto: { precioEnCentavos: 8735 }, referenciaEnCentavos: 10_000 });
  });

  it('no admite cero, descuento, combo ni menú', () => {
    const intentos = [
      () => conElPrecioAlVender(producto, linea({ precioAlVender: '0' })),
      () => conElPrecioAlVender(producto, linea({ precioAlVender: '90', descuento: { tipo: 'monto', valor: '1.00' } })),
      () => conElPrecioAlVender({ ...producto, tipo: 'combo' }, linea({ precioAlVender: '90' })),
      () => conElPrecioAlVender(producto, linea({ precioAlVender: '90', menuId: 'm' })),
    ];
    intentos.forEach((intento) => expect(intento).toThrow());
  });
});

describe('la rebaja de una línea', () => {
  const rebaja = (referencia: number | null, bruto: number) =>
    rebajaDeLinea({ nombre: 'Maíz', referenciaEnCentavos: referencia, bruto, cantidadEnDiezmilesimas: 20_000 }, topes);

  it('es lo que se deja de cobrar; subir no rebaja', () => {
    expect(rebaja(10_000, 16_000)).toEqual({ enCentavos: 4000, sobreElTope: true });
    expect(rebaja(10_000, 24_000)).toEqual({ enCentavos: 0, sobreElTope: false });
    expect(rebaja(null, 16_000)).toEqual({ enCentavos: 0, sobreElTope: false });
  });

  it('sobre el máximo de la empresa no pasa', () => {
    expect(() => rebaja(10_000, 12_000)).toThrow(/«Maíz».*Q70\.00 por unidad/);
  });

  it('un producto sin precio pide autorización por todo y no tiene máximo', () => {
    expect(rebaja(0, 9000)).toEqual({ enCentavos: 9000, sobreElTope: true });
  });
});

describe('el precio que se pacta en cada venta', () => {
  const res = { nombre: 'Res en pie', tipo: 'bien_sin_existencia' as const, precioEnCentavos: 500_000 };
  const pactado = { ...res, precioPactado: true };

  it('pide escribirlo, y escribirlo igual al menor sigue siendo precio escrito', () => {
    expect(() => conElPrecioAlVender(pactado, linea())).toThrow('Escriba el precio que pactaron por Res en pie.');
    expect(conElPrecioAlVender(pactado, linea({ precioAlVender: '5000.00' }))).toMatchObject({
      referenciaEnCentavos: 500_000,
      pactado: true,
    });
  });

  it('no admite descuento ni menú', () => {
    const conDescuento = linea({ precioAlVender: '5000', descuento: { tipo: 'monto', valor: '1.00' } });
    expect(() => conElPrecioAlVender(pactado, conDescuento)).toThrow();
    expect(() => conElPrecioAlVender(pactado, linea({ precioAlVender: '5000', menuId: 'm' }))).toThrow();
  });
});
