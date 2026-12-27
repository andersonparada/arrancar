import { aretesRepetidos, erroresDeLasFilas, sinErroresDeFilas } from './errores-de-las-filas';
import { describe, expect, it } from 'vitest';
import {
  compraNueva,
  conFilasAgregadas,
  datosDeCompra,
  erroresDeCompra,
  filasNuevas,
  MAXIMO_DE_ANIMALES_DE_COMPRA,
  sinClases,
} from './edicion-de-compra';
import { conFilasPedidas } from './filas-pedidas';
import { resumenDeCompra } from './resumen-de-compra';

const enKilos = (texto: string) => Number(texto);
const VACA = { sexo: 'hembra', categoria: 'vaca' } as const;
const lista = () => ({
  ...compraNueva('bovino', '2026-01-01'),
  ...{ localidadId: 'f1', proveedor: 'Don Luis', animales: filasNuevas(1, VACA) },
});

describe('edición de la compra', () => {
  it('empieza con una fila y agrega hasta el tope', () => {
    const base = compraNueva('bovino');
    expect(base.animales).toHaveLength(1);
    const { edicion, sobran } = conFilasAgregadas(base, MAXIMO_DE_ANIMALES_DE_COMPRA + 5, {
      sexo: 'macho',
      categoria: 'toro',
    });
    expect(edicion.animales).toHaveLength(MAXIMO_DE_ANIMALES_DE_COMPRA);
    expect(sobran).toBe(6);
  });
  it('«Agregar varios» aprovecha las filas vacías: pedir 3 da 3', () => {
    const { edicion } = conFilasPedidas(compraNueva('bovino'), 3, VACA);
    expect(edicion.animales).toHaveLength(3);
    expect(edicion.animales.every((fila) => fila.categoria === 'vaca')).toBe(true);
    const toro = { sexo: 'macho', categoria: 'toro' } as const;
    expect(conFilasPedidas(edicion, 2, toro).edicion.animales).toHaveLength(5);
  });
  it('encuentra los aretes repetidos', () => {
    const { edicion } = conFilasAgregadas(compraNueva('bovino'), 2, VACA);
    edicion.animales.forEach((fila) => (fila.arete = '12'));
    expect(aretesRepetidos(edicion.animales)).toEqual(['12']);
    const errores = erroresDeCompra({ ...lista(), animales: edicion.animales }, enKilos);
    expect(errores['animales.0.arete']).toContain('12');
  });
  it('con precio exige decir si incluye IVA', () => {
    expect(erroresDeCompra({ ...lista(), precioTotal: '500' }, enKilos).precioIncluyeIva).toBeDefined();
    expect(erroresDeCompra({ ...lista(), precioTotal: '500', precioIncluyeIva: true }, enKilos)).toEqual({});
  });
  it('sin precio no manda moneda ni IVA', () => {
    const datos = datosDeCompra(lista(), enKilos);
    expect(datos?.moneda).toBeNull();
    expect(datos?.precioIncluyeIva).toBeNull();
  });
  it('el resumen dice los sexos y el vendedor', () => {
    const texto = resumenDeCompra(lista(), { finca: 'La Esperanza', vendedor: null });
    expect(texto).toContain('1 animal (1 hembra) comprado a Don Luis a la finca La Esperanza');
  });
  it('manda el potrero en cada animal y lo exige si la empresa lo pide', () => {
    expect(erroresDeCompra(lista(), enKilos, true).parcelaId).toContain('potrero');
    expect(datosDeCompra(lista(), enKilos, true)).toBeNull();
    const datos = datosDeCompra({ ...lista(), parcelaId: 'p1' }, enKilos, true);
    expect(datos?.animales[0]?.parcelaId).toBe('p1');
    const texto = resumenDeCompra(lista(), { finca: 'La Esperanza', vendedor: null, potrero: 'La Loma' });
    expect(texto).toContain('a la finca La Esperanza, potrero La Loma');
  });
  it('un caballo se compra por su nombre; un bovino no manda nombre', () => {
    const [fila] = lista().animales;
    const bestia = { ...lista(), especie: 'equino' as const };
    expect(erroresDeCompra(bestia, enKilos)['animales.0.arete']).toContain('el arete o el nombre');
    const conNombre = { ...bestia, animales: [{ ...fila!, nombre: ' Canelo ' }] };
    expect(datosDeCompra(conNombre, enKilos)?.animales[0]).toMatchObject({ arete: null, nombre: 'Canelo' });
    const vaca = { ...lista(), animales: [{ ...fila!, nombre: 'Lola' }] };
    expect(datosDeCompra(vaca, enKilos)?.animales[0]?.nombre).toBeNull();
  });
  it('sin decir qué es cada animal no se manda, y al cambiar de especie se elige de nuevo', () => {
    const sinElegir = { ...lista(), animales: filasNuevas(1, null) };
    expect(erroresDeCompra(sinElegir, enKilos)['animales.0.categoria']).toBe('Elija qué es este animal.');
    expect(datosDeCompra(sinElegir, enKilos)).toBeNull();
    expect(sinClases(lista().animales)[0]?.categoria).toBeNull();
  });
  it('manda la categoría con su sexo, y el novillo ya castrado', () => {
    const novillo = { ...lista(), animales: filasNuevas(1, { sexo: 'macho', categoria: 'novillo' }) };
    expect(datosDeCompra(novillo, enKilos)?.animales[0]).toMatchObject({
      ...{ sexo: 'macho', categoria: 'novillo', castrado: true },
    });
    expect(datosDeCompra(lista(), enKilos)?.animales[0]).toMatchObject({ categoria: 'vaca', castrado: false });
  });
});

describe('los errores de cada renglón', () => {
  it('marca solo el renglón sin «Qué es», y sin renglones lo dice en general', () => {
    const filas = [...filasNuevas(1, VACA), ...filasNuevas(1, null)];
    expect(erroresDeLasFilas(filas, false)).toEqual({ 'animales.1.categoria': 'Elija qué es este animal.' });
    expect(erroresDeLasFilas([], false)).toEqual({ animales: 'Agregue al menos un animal.' });
    expect(sinErroresDeFilas({ 'animales.1.arete': 'x', fecha: 'y' })).toEqual({ fecha: 'y' });
  });
});
