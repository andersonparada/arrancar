import { describe, expect, it } from 'vitest';
import type { ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import {
  conPapel,
  erroresDeArticulosFaltantes,
  erroresDelRenglon,
  datosDeProductos,
  edicionDeProductos,
  renglonesSinArticulo,
  renglonNuevo,
  avisoDeProductosQuitados,
} from './edicion-de-productos';

const tabaco: ProductoDeCultivo = {
  id: 'p-1',
  articuloId: 'a-1',
  articuloNombre: 'Tabaco curado',
  unidadBaseNombre: 'quintal',
  destinoId: 'd-1',
  destinoNombre: 'Venta',
  papel: 'principal',
  precioDeReferencia: '12.50',
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  mermaNormalPct: '3',
};

describe('productos del cultivo', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    const { renglones } = edicionDeProductos([tabaco]);
    expect(datosDeProductos(renglones)).toEqual([
      {
        articuloId: 'a-1',
        destinoId: 'd-1',
        papel: 'principal',
        precioDeReferencia: '12.50',
        costosDeVentaEstimados: null,
        cuentaEnProduccion: true,
        mermaNormalPct: '3',
      },
    ]);
  });

  it('un cultivo sin productos abre con un renglón principal que cuenta en la producción', () => {
    const { abierta, renglones } = edicionDeProductos([]);
    expect(abierta).toBe(true);
    expect(renglones).toHaveLength(1);
    expect(renglones[0]).toMatchObject({ papel: 'principal', cuentaEnProduccion: true, articuloId: null });
  });

  it('los renglones que se agregan son coproductos con llave propia', () => {
    const { renglones } = edicionDeProductos([tabaco]);
    const nuevo = renglonNuevo(renglones);
    expect(nuevo).toMatchObject({ papel: 'coproducto', cuentaEnProduccion: false });
    expect(nuevo.llave).not.toBe(renglones[0]!.llave);
  });

  it('lo que se deja vacío se manda como null', () => {
    const renglon = { ...renglonNuevo([]), articuloId: 'a-2' };
    expect(datosDeProductos([renglon])[0]).toMatchObject({
      precioDeReferencia: null,
      costosDeVentaEstimados: null,
      mermaNormalPct: null,
    });
  });

  it('un subproducto deja de contar en la producción', () => {
    const principal = { ...renglonNuevo([]), cuentaEnProduccion: true };
    expect(conPapel(principal, 'subproducto')).toMatchObject({ papel: 'subproducto', cuentaEnProduccion: false });
    expect(conPapel(principal, 'coproducto').cuentaEnProduccion).toBe(true);
  });

  it('marca los renglones sin artículo por su posición', () => {
    const [primero] = edicionDeProductos([tabaco]).renglones;
    const vacio = renglonNuevo([primero!]);
    expect(renglonesSinArticulo([primero!, vacio])).toEqual([1]);
  });
});

describe('errores por renglón', () => {
  it('reparte los errores del servidor por la posición del renglón', () => {
    const errores = { 'productos.1.precioDeReferencia': 'Falta', 'productos.0.mermaNormalPct': 'Mucho', otro: 'x' };
    expect(erroresDelRenglon(errores, 1)).toEqual({ precioDeReferencia: 'Falta' });
    expect(erroresDelRenglon(errores, 2)).toEqual({});
  });

  it('pide el artículo en cada renglón que no lo tiene', () => {
    const [primero] = edicionDeProductos([]).renglones;
    expect(erroresDeArticulosFaltantes([primero!])).toEqual({ 'productos.0.articuloId': 'Elija el artículo.' });
  });
});

describe('quitar un producto con cosechas en ciclos abiertos', () => {
  const producto = (articuloId: string, conCosechasAbiertas: boolean) =>
    ({ articuloId, articuloNombre: articuloId, conCosechasAbiertas }) as ProductoDeCultivo;
  const productos = [producto('Maíz', true), producto('Frijol', false)];
  const renglon = (articuloId: string) => ({ ...renglonNuevo([]), articuloId });

  it('avisa sin impedirlo, y sin Parcelas no nombra la renta', () => {
    expect(avisoDeProductosQuitados(productos, [renglon('Frijol')], true)).toBe(
      'Maíz: hay cosechas en ciclos abiertos. Esas cosechas siguen contando para la renta y el cierre.',
    );
    expect(avisoDeProductosQuitados(productos, [renglon('Frijol')], false)).not.toContain('renta');
  });

  it('no dice nada si se quita uno sin cosechas o si el cosechado se queda', () => {
    expect(avisoDeProductosQuitados(productos, [renglon('Maíz')], true)).toBeNull();
  });
});
