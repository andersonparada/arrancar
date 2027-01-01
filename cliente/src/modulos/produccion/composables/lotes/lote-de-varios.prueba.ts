import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import {
  conMateria,
  conPropuestaDeVarios,
  cuadreDe,
  datosDeVarios,
  faltaDeVarios,
  pendientesDeVarios,
  productoExtra,
  quedaPoco,
} from './lote-de-varios';
import { pedidoDe } from './pedido-de-propuesta';
import { textoDelCuadre, tituloDeAprovechamiento } from './textos-de-varios';

const libra = { unidadId: 'lb', unidadNombre: 'Libra' };
const opcion = (articuloId: string, cantidad: string, librasPorUnidad: string | null = '1') => ({
  ...{ articuloId, articuloNombre: articuloId, cantidad, principal: true, librasPorUnidad, ...libra },
});
const producto = (articuloId: string, clase: 'principal' | 'subproducto' = 'principal') => ({
  ...{ articuloId, articuloNombre: articuloId, clase, ...libra, librasPorUnidad: '1' },
  ...{ llevaVencimiento: false, venceEl: null },
});

const PROPUESTA: PropuestaDeLote = {
  ...{ recetaId: 'r', rinde: 'varios', fecha: '2026-12-31', preparada: '480.0000', rendimiento: '480.0000' },
  ...{ unidadNombre: 'Libra', preparacion: null, gastos: null, pideCodigoDeLote: false, llevaVencimiento: false },
  venceEl: null,
  ingredientes: [{ renglonId: 'base', nombre: 'Canal', esBase: true, opciones: [opcion('canal', '480.0000')] }],
  productos: [producto('lomo'), producto('hueso', 'subproducto')],
  enBodega: [{ articuloId: 'canal', cantidad: '480.0000' }],
  otrosArticulos: [
    { articuloId: 'lengua', articuloNombre: 'Lengua', ...libra, llevaVencimiento: false, librasPorUnidad: '1' },
  ],
};

function lote(usada = '480'): EdicionDeLote {
  const base = { ...loteNuevo('clave', '2026-12-31'), recetaId: 'r', bodegaDeInsumosId: 'b', bodegaDeProductoId: 'b' };
  return conMateria(conPropuestaDeVarios(base, PROPUESTA, null), 'base', usada);
}

const conPesos = (edicion: EdicionDeLote, pesos: Record<string, string>): EdicionDeLote => ({
  ...edicion,
  productos: edicion.productos.map((p) => ({ ...p, buena: pesos[p.articuloId] ?? p.buena })),
});

describe('lote de varios productos', () => {
  // Las cifras se escriben con el formato de la empresa de la sesión.
  beforeEach(() => setActivePinia(createPinia()));

  it('la lista viene puesta y la materia prima y los pesos vacíos', () => {
    const base = { ...loteNuevo('clave', '2026-12-31'), recetaId: 'r' };

    const edicion = conPropuestaDeVarios(base, PROPUESTA, null);

    expect(edicion.preparada).toBe('');
    expect(edicion.filas[0]!.cantidad).toBe('');
    expect(edicion.productos.map((p) => [p.articuloId, p.buena])).toEqual([
      ['lomo', ''],
      ['hueso', ''],
    ]);
  });

  it('al volver a pedir la propuesta conserva lo escrito y lo agregado', () => {
    const escrito = conPesos(lote(), { lomo: '45' });
    const conExtra = { ...escrito, productos: [...escrito.productos, productoExtra(PROPUESTA.otrosArticulos![0]!)] };

    const nueva = conPropuestaDeVarios(conExtra, PROPUESTA, PROPUESTA);

    expect(nueva.preparada).toBe('480');
    expect(nueva.productos.map((p) => [p.articuloId, p.buena])).toEqual([
      ['lomo', '45'],
      ['hueso', ''],
      ['lengua', ''],
    ]);
  });

  it('manda lo usado y lo que salió, sin cantidades generales', () => {
    const datos = datosDeVarios(conPesos(lote(), { lomo: '45', hueso: '85' }), PROPUESTA);

    expect(datos).toMatchObject({ cantidadPreparada: null, cantidadProducida: null, venceEl: null });
    expect(datos.consumos).toMatchObject([{ renglonId: 'base', usada: '480', perdida: '0' }]);
    expect(datos.productos).toEqual([
      expect.objectContaining({ articuloId: 'lomo', cantidadBuena: '45', clase: null }),
      expect.objectContaining({ articuloId: 'hueso', cantidadBuena: '85' }),
    ]);
  });

  it('pide la materia prima, un principal y la causa de lo dañado', () => {
    expect(faltaDeVarios(lote(''), PROPUESTA)?.campo).toBe('preparada');
    expect(faltaDeVarios(conPesos(lote(), { hueso: '85' }), PROPUESTA)?.campo).toBe('productos');
    const bien = conPesos(lote(), { lomo: '45' });
    expect(faltaDeVarios(bien, PROPUESTA)).toBeNull();
    const danado = { ...bien, productos: bien.productos.map((p) => ({ ...p, danada: '1' })) };
    expect(faltaDeVarios(danado, PROPUESTA)?.mensaje).toBe('Elija por qué se dañó «lomo».');
  });

  it('cuadra entró contra salió y avisa si salió de más', () => {
    const cuadre = cuadreDe(conPesos(lote(), { lomo: '370', hueso: '85' }), PROPUESTA)!;

    expect(textoDelCuadre(cuadre)).toBe('Entró 480.00 · Salió 455.00 (libras) · Merma y lo que se botó 25.00 (5.21 %)');
    expect(cuadreDe(conPesos(lote(), { lomo: '492' }), PROPUESTA)).toMatchObject({ exceso: true });
  });

  it('con materia que no se pesa dice cuánta lleva una unidad del principal', () => {
    const leche = {
      ...PROPUESTA,
      ingredientes: [{ ...PROPUESTA.ingredientes[0]!, opciones: [opcion('canal', '100', null)] }],
    };
    const edicion = conPesos(lote('100'), { lomo: '28' });
    const sinPeso = conPropuestaDeVarios(edicion, leche, PROPUESTA);

    expect(cuadreDe(sinPeso, leche)).toMatchObject({ forma: 'materia', unidad: 'Libra' });
  });

  it('avisa de lo poco que quedaría en bodega, no de una canal entera', () => {
    expect(quedaPoco(lote('470'), PROPUESTA)).toBe('10');
    expect(quedaPoco(lote('200'), PROPUESTA)).toBeNull();
    expect(quedaPoco(lote('480'), PROPUESTA)).toBeNull();
  });

  it('«se perdió o dañó» no se da por contestado sin decir qué', () => {
    const por = { ingredientes: [], rendimiento: true };
    const edicion = { ...conPesos(lote(), { lomo: '45' }), respuestaDelRendimiento: 'perdio' as const };

    expect(pendientesDeVarios(edicion, por)).toBe(true);
    const danado = { ...edicion, productos: edicion.productos.map((p) => ({ ...p, danada: '1' })) };
    expect(pendientesDeVarios(danado, por)).toBe(false);
  });

  it('pide de nuevo la propuesta al cambiar la bodega aunque lo usado esté vacío', () => {
    const edicion = { ...lote(''), bodegaDeInsumosId: 'otra' };

    expect(pedidoDe(edicion, PROPUESTA)).toMatchObject({ preparada: undefined, bodega: 'otra' });
  });

  it('pregunta por lo aprovechado en palabras', () => {
    const porcentaje = { forma: 'porcentaje' as const, obtenido: 88.04, normal: 95 };

    expect(tituloDeAprovechamiento(porcentaje, { unidad: '', materia: '', unidadDeProducto: '', producto: '' })).toBe(
      'Aprovechó 88.04 %; lo normal es 95.00 %',
    );
  });
});
