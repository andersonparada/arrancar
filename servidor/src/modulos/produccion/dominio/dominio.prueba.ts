import { describe, expect, it } from 'vitest';
import { cantidadQueSale, proporcionDeLaTanda } from './cantidades.js';
import { exigirSinCirculo } from './circulo.js';
import { costoEsperado } from './costo-esperado.js';
import { RecetaCircular, RecetaInvalida, VigenciaInvalida } from './errores.js';
import { versionVigente, type DatosDeVersion, type Version } from './receta.js';
import { revisarBorrador, revisarPublicacion } from './revision-de-version.js';

const datos: DatosDeVersion = {
  rendimiento: '100',
  unidadId: 'unidad',
  manoDeObra: '150.00',
  gastosIndirectos: '60.00',
  diasDeVida: 180,
  preparacion: null,
  rendimientoNormal: null,
  productos: [],
  renglones: [
    {
      nombre: 'Fresa',
      veces: 1,
      seEligeAlVender: false,
      sePuedeQuitar: false,
      esBase: false,
      articulos: [{ articuloId: 'fresa', cantidad: '60', unidadId: 'lb', mermaPorcentaje: '20', principal: true }],
    },
  ],
};

const FORMA = { seHace: 'por_lote' as const, rinde: 'un_producto' as const, articuloId: 'mermelada' };
const AL_VENDER = { ...FORMA, seHace: 'al_vender' as const };

const publicada = (vigenteDesde: string, numero: number): Version => ({
  ...datos,
  id: `v${numero}`,
  recetaId: 'receta',
  numero,
  estado: 'publicada',
  vigenteDesde,
});

describe('lo que sale de la bodega', () => {
  const tanda = { preparada: '100', rendimiento: '100' };

  it('suma la merma del ingrediente', () => {
    expect(cantidadQueSale({ cantidad: '60', veces: 1, mermaPorcentaje: '20' }, tanda)).toBe('75.0000');
  });

  it('crece con las veces y con lo preparado, y redondea una sola vez', () => {
    const bola = { cantidad: '3', veces: 2, mermaPorcentaje: '10' };
    expect(cantidadQueSale(bola, { preparada: '1', rendimiento: '1' })).toBe('6.6667');
    expect(proporcionDeLaTanda(15_000n, { preparada: '50', rendimiento: '100' })).toBe(7_500n);
  });
});

describe('círculos', () => {
  it('rechaza el directo y el indirecto', () => {
    expect(() => exigirSinCirculo('a', ['a'], new Map())).toThrow(RecetaCircular);
    const grafo = new Map([
      ['b', ['c']],
      ['c', ['a']],
    ]);
    expect(() => exigirSinCirculo('a', ['b'], grafo)).toThrow(RecetaCircular);
    expect(() => exigirSinCirculo('a', ['b'], new Map([['b', ['c']]]))).not.toThrow();
  });
});

describe('versiones', () => {
  it('rige la última publicada en la fecha del hecho', () => {
    const versiones = [publicada('2026-01-01', 1), publicada('2026-03-01', 2)];
    expect(versionVigente(versiones, '2026-02-28')?.numero).toBe(1);
    expect(versionVigente(versiones, '2026-03-01')?.numero).toBe(2);
    expect(versionVigente(versiones, '2025-12-31')).toBeNull();
  });

  it('publicar exige principal y una fecha posterior a la anterior', () => {
    const sinPrincipal = {
      ...datos,
      renglones: [{ ...datos.renglones[0]!, articulos: [{ ...datos.renglones[0]!.articulos[0]!, principal: false }] }],
    };
    const pedido = { forma: FORMA, versiones: [publicada('2026-03-01', 1)] };
    expect(() => revisarPublicacion({ ...pedido, borrador: sinPrincipal, vigenteDesde: '2026-04-01' })).toThrow(
      RecetaInvalida,
    );
    expect(() => revisarPublicacion({ ...pedido, borrador: datos, vigenteDesde: '2026-03-01' })).toThrow(
      VigenciaInvalida,
    );
  });

  it('elegir o quitar al vender no va en lo que se hace por lote', () => {
    const conEleccion = { ...datos, renglones: [{ ...datos.renglones[0]!, sePuedeQuitar: true }] };
    expect(() => revisarBorrador(conEleccion, FORMA)).toThrow(RecetaInvalida);
    expect(() => revisarBorrador(conEleccion, AL_VENDER)).not.toThrow();
  });
});

describe('costo esperado', () => {
  it('la mermelada del caso A: 1,300.00 por 100 frascos, 13.00 cada uno', () => {
    const ingredientes = [
      { cantidadBase: '75', costoUnitario: '8' },
      { cantidadBase: '40', costoUnitario: '4.5' },
      { cantidadBase: '500', costoUnitario: '0.12' },
      { cantidadBase: '100', costoUnitario: '2.5' },
    ];
    const tanda = { ingredientes, manoDeObra: '150.00', gastosIndirectos: '60.00', rendimiento: '100' };

    expect(costoEsperado(tanda)).toEqual({ total: '1300.00', porUnidad: '13.00' });
  });
});
