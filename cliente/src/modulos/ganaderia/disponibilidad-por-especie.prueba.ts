import { describe, expect, it } from 'vitest';
import { avisoDeEspecie, avisoDeLote, type Especie } from './composables/especies';
import { categoriasDeLotes, categoriasPara, propositosPara } from './composables/animales/textos-de-animales';
import { pestanasDeLaFicha } from './composables/animales/pestanas-de-la-ficha';
import { finalidadesPara } from './composables/lotes/edicion-de-lote';
import { actividadesDisponibles } from './composables/reproduccion/actividades-de-manga';
import { textosDelPadre } from './composables/textos-por-especie';
import { moduloGanaderia } from './modulo';

const rutasDelMenu = (especies: Especie[] | null): string[] =>
  moduloGanaderia
    .menu!.flatMap((grupo) => grupo.entradas)
    .filter(
      (entrada) =>
        entrada.disponible?.({
          moduloActivo: () => true,
          puede: () => true,
          config: <T>(_clave: string, predeterminado: T) => (especies ?? predeterminado) as T,
        }) ?? true,
    )
    .map((entrada) => entrada.ruta);

const DE_HATO = ['/ganaderia/hato', '/ganaderia/animales', '/ganaderia/manga', '/ganaderia/fierros'];
const DE_LECHE = ['/ganaderia/ordeno', '/ganaderia/reportes/balance-de-leche'];

describe('el menú según las especies de la empresa', () => {
  it('con bovinos y búfalos, o sin el dato, ofrece lo de siempre', () => {
    const rutas = rutasDelMenu(['bovino', 'bubalino']);

    expect(rutas).toEqual(rutasDelMenu(null));
    expect(rutas).toEqual(expect.arrayContaining([...DE_HATO, ...DE_LECHE, '/ganaderia/potreros']));
    expect(rutas).not.toContain('/ganaderia/muertes');
  });

  it('a una granja de aves no le ofrece hato, ordeño, potreros ni indicadores reproductivos', () => {
    const rutas = rutasDelMenu(['ave']);

    for (const ruta of [
      ...DE_HATO,
      ...DE_LECHE,
      '/ganaderia/potreros',
      '/ganaderia/reportes/indicadores-reproductivos',
    ])
      expect(rutas).not.toContain(ruta);
    expect(rutas).toContain('/ganaderia/muertes');
  });

  it('a una de cerdos le deja el hato, sin ordeño', () => {
    const rutas = rutasDelMenu(['porcino']);

    expect(rutas).toEqual(expect.arrayContaining(['/ganaderia/hato', '/ganaderia/muertes']));
    for (const ruta of DE_LECHE) expect(rutas).not.toContain(ruta);
  });
});

describe('cerdos y aves en las pantallas', () => {
  it('tienen sus categorías: las de lote no se ofrecen a un animal', () => {
    expect(categoriasPara('porcino', 'hembra')).toEqual(['cerda', 'primeriza']);
    expect(categoriasPara('ave', 'hembra')).toEqual([]);
    expect(categoriasDeLotes(['porcino'])).toEqual(expect.arrayContaining(['lechon', 'destetado', 'verraco']));
    expect(categoriasDeLotes(['ave'])).toContain('pollo_de_engorde');
    expect(categoriasDeLotes(['bovino'])).not.toContain('lechon');
  });

  it('no se les ofrece ordeño', () => {
    expect(finalidadesPara('ave')).not.toHaveProperty('ordeno');
    expect(finalidadesPara('bovino')).toHaveProperty('ordeno');
    expect(propositosPara('porcino')).not.toHaveProperty('leche');
    expect(propositosPara('bovino')).toHaveProperty('doble_proposito');
  });

  it('una cerda lleva su reproducción; en la manga no se desteta, porque su destete es de la camada', () => {
    const pestanas = pestanasDeLaFicha({ puede: () => true, animal: { sexo: 'hembra', especie: 'porcino' } });
    const actividades = actividadesDisponibles(() => true, ['porcino']).map((actividad) => actividad.valor);

    expect(pestanas.map((pestana) => pestana.clave)).toContain('reproduccion');
    expect(actividades).toEqual(['pesaje', 'servicios', 'palpacion', 'aretear']);
  });

  it('habilitar cerdos y aves no cambia cómo se le dice al padre en una finca de bovinos', () => {
    expect(textosDelPadre(['bovino', 'porcino', 'ave'])).toEqual(textosDelPadre(['bovino']));
  });

  it('el padre se llama según la especie de la hembra; aves no cuentan', () => {
    expect(textosDelPadre(['porcino']).delHato).toBe('Verraco del hato (opcional)');
    expect(textosDelPadre(['bovino', 'ave'])).toEqual(textosDelPadre(['bovino']));
  });

  it('dice lo que todavía no se lleva de cada una', () => {
    expect(avisoDeEspecie('ave')).toContain('huevos');
    expect(avisoDeEspecie('porcino')).toBe('');
    expect(avisoDeLote('porcino')).toContain('registre cada una como animal');
    expect(avisoDeEspecie('bovino')).toBe('');
  });
});
