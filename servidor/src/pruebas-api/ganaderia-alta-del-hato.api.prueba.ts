/**
 * ALTA-GANADO por la API: las reglas y textos para cargar el hato. La res sin arete entra con número provisional, la
 * categoría dudosa se pide (formulario y Excel), la medicina puesta antes del alta se explica y quien solo anota muertes
 * no registra bajas.
 */
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let productoId: string;
let contador = 0;

beforeAll(async () => {
  await e.preparar('Alta del hato', 'duenoaltadelhato');
  const producto = { nombre: 'Vacuna', tipo: 'vacuna', diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 8 };
  productoId = (await e.propietario.post('/api/ganaderia/productos-sanitarios', producto)).cuerpo.id as string;
});

const alta = (cambios: Record<string, unknown> = {}) =>
  e.propietario.post(ANIMALES, {
    arete: `SA-${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: null,
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-10',
    localidadId: e.finca,
    ...cambios,
  });

const aplicacion = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-01-15',
  productoId,
  diasDeRetiroDeCarne: 8,
  diasDeRetiroDeLeche: 0,
  claveDeCaptura: randomUUID(),
  ...cambios,
});

describe('arete y categoría al cargar el hato', () => {
  it('sin arete se rechaza y se propone el número provisional', async () => {
    const respuesta = await alta({ arete: null, categoria: 'vaca' });

    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'arete_obligatorio' });
    expect(respuesta.cuerpo.error.mensaje).toContain('número provisional, como SA-001');
  });

  it.each([
    ['hembra', 'novilla', '«Vaca»; si no, «Novilla»'],
    ['macho', 'torete', '«Toro»; si no, «Torete»'],
  ])('un %s grande sin categoría se pide; escrita, pasa', async (sexo, escrita, nombres) => {
    const vacia = await alta({ sexo });
    const conCategoria = await alta({ sexo, categoria: escrita });

    expect(vacia.cuerpo.error).toMatchObject({ codigo: 'categoria_obligatoria' });
    expect(vacia.cuerpo.error.mensaje).toContain(nombres);
    expect(conCategoria.cuerpo.animal?.categoria, JSON.stringify(conCategoria.cuerpo)).toBe(escrita);
  });

  it('una ternera sin categoría se propone', async () => {
    const respuesta = await alta({ fechaDeNacimiento: '2026-08-01' });

    expect(respuesta.cuerpo.animal.categoria).toBe('ternera');
  });

  it('el Excel lo explica en sus instrucciones', async () => {
    const plantilla = await e.propietario.get(`${ANIMALES}/plantilla`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(plantilla.cuerpo as unknown as ArrayBuffer);
    const textos = libro.worksheets.flatMap((hoja) =>
      hoja.getSheetValues().flatMap((fila) => (Array.isArray(fila) ? fila.map(String) : [])),
    );

    expect(textos.join(' ')).toContain('Reses sin arete: escriba un número provisional distinto');
    expect(textos.join(' ')).toContain('Categoría: escríbala siempre en animales grandes.');
  });
});

describe('medicina puesta antes del alta', () => {
  it('en un animal explica cómo anotarla, sin nombrar la bodega si no hay Inventarios', async () => {
    const animal = (await alta({ categoria: 'vaca' })).cuerpo.animal.id as string;

    const respuesta = await e.propietario.post('/api/ganaderia/aplicaciones', aplicacion({ animalId: animal }));

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'evento_fuera_de_la_vida',
    });
    expect(respuesta.cuerpo.error.mensaje).toContain('use la fecha del alta');
    expect(respuesta.cuerpo.error.mensaje).not.toContain('bodega');
  });

  it('en un lote que ese día no tenía cabezas lo explica; si tenía menos, dice cuántas', async () => {
    const lote = await e.lote();
    await e.entrada(lote);

    const antes = await e.propietario.post(`${LOTES}/${lote}/aplicaciones`, aplicacion({ cabezas: 5 }));
    const deMas = await e.propietario.post(
      `${LOTES}/${lote}/aplicaciones`,
      aplicacion({ cabezas: 11, fecha: '2026-02-01' }),
    );

    expect(antes.cuerpo.error, JSON.stringify(antes.cuerpo)).toMatchObject({ codigo: 'saldo_de_lote_insuficiente' });
    expect(antes.cuerpo.error.mensaje).toContain('use la fecha de su entrada');
    expect(deMas.cuerpo.error.mensaje).toBe('El lote tenía 10 cabezas el 01/02/2026.');
  });
});

describe('el caporal', () => {
  it('con solo muertes y ver lotes no registra bajas', async () => {
    const caporal = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Caporal',
      apellidos: 'Delhato',
      permisos: ['ganaderia.muertes.crear', 'ganaderia.lotes.ver'],
    });

    const respuesta = await caporal.post('/api/ganaderia/bajas', {
      animalId: randomUUID(),
      fecha: '2026-09-11',
      tipo: 'muerte',
      causa: 'enfermedad',
    });
    const lotes = await caporal.get(LOTES);

    expect(respuesta.estado).toBe(403);
    expect(lotes.estado).toBe(200);
  });
});
