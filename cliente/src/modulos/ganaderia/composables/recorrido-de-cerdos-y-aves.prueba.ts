import { describe, expect, it } from 'vitest';
import { hoyEnIso } from './animales/edicion-de-animal';
import { erroresDeMuertes, muertesNuevas } from './cabezas/edicion-de-muertes';
import { resumenDeLaAccion } from './lotes/usar-acciones-del-lote';
import {
  consecuenciaDeAnularBaja,
  consecuenciaDeAnularCompra,
  consecuenciaDeAnularVenta,
} from './salidas/textos-de-salidas';
import { avisoAlAplicar, ayudaDeCategoria, ayudaDeGananciaDiaria, ayudaDelPadreExterno } from './textos-por-especie';

describe('no anotar más muertes que las cabezas que hay', () => {
  const escrito = (muertes: string, descartes = '', fecha = hoyEnIso()) => ({
    ...muertesNuevas(fecha),
    muertes,
    descartes,
  });

  it('las muertes y los descartes de hoy no pasan de lo que queda', () => {
    expect(erroresDeMuertes(escrito('30'), false, 20).muertes).toContain('Solo hay 20 cabezas');
    expect(erroresDeMuertes(escrito('15', '6'), false, 20).muertes).toContain('no se pueden anotar 21');
    expect(erroresDeMuertes(escrito('15', '5'), false, 20)).toEqual({});
  });

  it('de un día pasado, o sin saber el saldo, decide el servidor', () => {
    expect(erroresDeMuertes(escrito('30', '', '2020-01-01'), false, 20)).toEqual({});
    expect(erroresDeMuertes(escrito('30'), false)).toEqual({});
  });
});

describe('textos según la especie', () => {
  it('el padre de un cerdo no es un toro', () => {
    expect(ayudaDelPadreExterno('porcino')).toContain('verraco');
    expect(ayudaDelPadreExterno('ovino')).toContain('carnero');
    expect(ayudaDelPadreExterno('equino')).toContain('del padre');
    expect(ayudaDelPadreExterno('bovino')).toContain('del toro');
  });

  it('solo a la cerda se le dice que si ya parió elija Cerda', () => {
    expect(ayudaDeCategoria('porcino', 'hembra')).toContain('Cerda');
    expect(ayudaDeCategoria('porcino', 'macho')).toBe('');
    expect(ayudaDeCategoria('bovino', 'hembra')).toBe('');
  });

  it('el ejemplo de ganancia diaria es creíble para la especie y la unidad', () => {
    expect(ayudaDeGananciaDiaria('bovino', 'lb')).toBe('Por animal; por ejemplo 0.8.');
    expect(ayudaDeGananciaDiaria('ave', 'kg')).toBe('Por animal; por ejemplo 0.06.');
    expect(ayudaDeGananciaDiaria('equino', 'lb')).toBe('Por animal.');
  });

  it('al aplicar a aves se dice que el retiro de huevos no se lleva', () => {
    expect(avisoAlAplicar('ave')).toContain('huevos');
    expect(avisoAlAplicar('porcino')).toBe('');
  });
});

describe('cerrar un lote por cabezas', () => {
  it('habla de cabezas y no de moverlas', () => {
    const lote = { id: 'l1', nombre: 'Pollos', cabezas: 18, manejo: 'por_cabezas' as const };
    expect(resumenDeLaAccion('cerrar', lote, { salen: [], entran: [] })).toBe(
      'El lote «Pollos» todavía tiene 18 cabezas: para cerrarlo primero hay que sacarlas.',
    );
  });
});

describe('anular un documento de lotes', () => {
  it('no habla de animales del hato sino de cabezas y sus lotes', () => {
    expect(consecuenciaDeAnularCompra(true)).toContain('salen de sus lotes');
    expect(consecuenciaDeAnularVenta(true)).toContain('vuelven a sus lotes');
    expect(consecuenciaDeAnularBaja(true)).toBe('Las cabezas vuelven a su lote.');
    expect(consecuenciaDeAnularCompra(false)).toContain('se eliminan del hato');
  });
});
