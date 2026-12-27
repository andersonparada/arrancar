import { describe, expect, it } from 'vitest';
import {
  aretesRepetidos,
  compraNueva,
  conFilasAgregadas,
  datosDeCompra,
  erroresDeCompra,
  MAXIMO_DE_ANIMALES_DE_COMPRA,
  resumenDeCompra,
} from './edicion-de-compra';

const enKilos = (texto: string) => Number(texto);
const lista = () => ({ ...compraNueva('bovino', '2026-01-01'), localidadId: 'f1', proveedor: 'Don Luis' });

describe('edición de la compra', () => {
  it('empieza con una fila y agrega hasta el tope', () => {
    const base = compraNueva('bovino');
    expect(base.animales).toHaveLength(1);
    const { edicion, sobran } = conFilasAgregadas(base, MAXIMO_DE_ANIMALES_DE_COMPRA + 5, 'macho');
    expect(edicion.animales).toHaveLength(MAXIMO_DE_ANIMALES_DE_COMPRA);
    expect(sobran).toBe(6);
  });
  it('encuentra los aretes repetidos', () => {
    const { edicion } = conFilasAgregadas(compraNueva('bovino'), 2, 'hembra');
    edicion.animales.forEach((fila) => (fila.arete = '12'));
    expect(aretesRepetidos(edicion.animales)).toEqual(['12']);
    expect(erroresDeCompra({ ...lista(), animales: edicion.animales }, enKilos).animales).toContain('12');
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
    expect(texto).toContain('1 animal (1 hembra) comprados a Don Luis a la finca La Esperanza');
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
    expect(erroresDeCompra(bestia, enKilos).animales).toContain('el arete o el nombre');
    const conNombre = { ...bestia, animales: [{ ...fila!, nombre: ' Canelo ' }] };
    expect(datosDeCompra(conNombre, enKilos)?.animales[0]).toMatchObject({ arete: null, nombre: 'Canelo' });
    const vaca = { ...lista(), animales: [{ ...fila!, nombre: 'Lola' }] };
    expect(datosDeCompra(vaca, enKilos)?.animales[0]?.nombre).toBeNull();
  });
});
