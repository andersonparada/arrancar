import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AyudantesDeSanidad, RUTA_DE_APLICACIONES } from './soporte/ayudantes-de-sanidad.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const RAZAS = '/api/ganaderia/razas';
const CLAVE = '/api/configuracion/ganaderia.especies.habilitadas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinCambios: CuentaDePrueba;
let localidadId: string;
let sanidad: AyudantesDeSanidad;

const alta = (cambios: Record<string, unknown>) => ({
  especie: 'ovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'oveja',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const dar = (cambios: Record<string, unknown>) => cuenta.propietario.post(ANIMALES, alta(cambios));

/** Las opciones de la hoja de instrucciones de la plantilla, en un solo texto. */
async function instruccionesDeLaPlantilla(de: CuentaDePrueba): Promise<string> {
  const plantilla = await de.propietario.get(`${ANIMALES}/plantilla`);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(plantilla.cuerpo as unknown as ArrayBuffer);
  const textos: string[] = [];
  libro.worksheets[1]!.eachRow((fila) => textos.push(String((fila.values as unknown[]).join(' '))));
  return textos.join('\n');
}

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Rebaño', usuario: 'propietariorebano', modulos });
  sinCambios = await darDeAltaCuenta(entorno, { nombre: 'Hato', usuario: 'propietariosolohato', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'OVE-1');
  const valor = ['bovino', 'ovino', 'caprino', 'equino', 'asnal', 'mular'];
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  expect((await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
  sanidad = new AyudantesDeSanidad(cuenta, localidadId);
  sanidad.productoId = await sanidad.crearProducto({ nombre: 'Ivermectina' });
});

describe('ovejas, cabras, caballos, burros y mulas por animal', () => {
  it('se dan de alta con su categoría, y un caballo basta con su nombre', async () => {
    const oveja = await dar({ arete: 'OV1' });
    const caballo = await dar({ especie: 'equino', categoria: 'caballo', sexo: 'macho', nombre: 'Canelo' });
    const sinNada = await dar({ especie: 'equino', categoria: 'yegua' });
    const ovejaSinArete = await dar({ nombre: 'Blanca' });

    expect([oveja.estado, caballo.estado]).toEqual([201, 201]);
    expect(caballo.cuerpo.animal).toMatchObject({ arete: null, nombre: 'Canelo' });
    expect(sinNada.cuerpo.error.codigo).toBe('arete_obligatorio');
    expect(ovejaSinArete.cuerpo.error.codigo).toBe('arete_obligatorio');
  });

  it('las razas de ovejas se siembran al habilitarlas', async () => {
    const razas = (await cuenta.propietario.get(RAZAS)).cuerpo as { especie: string }[];

    expect(razas.filter((r) => r.especie === 'ovino')).toHaveLength(8);
    expect(razas.filter((r) => r.especie === 'mular')).toHaveLength(0);
  });

  it('en una oveja la aplicación pide los días de la etiqueta y un caballo sale por su nombre', async () => {
    const oveja = (await dar({ arete: 'OV2' })).cuerpo.animal.id as string;
    const caballo = (await dar({ especie: 'equino', categoria: 'caballo', sexo: 'macho', nombre: 'Lucero' })).cuerpo
      .animal.id as string;

    const sinDias = await cuenta.propietario.post(RUTA_DE_APLICACIONES, sanidad.aplicacion(oveja));
    const conDias = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      sanidad.aplicacion(caballo, { diasDeRetiroDeCarne: 5 }),
    );

    expect(sinDias.cuerpo.error.codigo).toBe('retiro_sin_confirmar');
    expect(conDias.estado).toBe(201);
    expect(conDias.cuerpo.aplicacion.arete).toBe('Lucero');
  });

  it('la empresa que no cambia nada sigue solo con bovinos y búfalos', async () => {
    const finca = await crearLocalidadDePrueba(sinCambios.propietario, 'HAT-1');
    const oveja = await sinCambios.propietario.post(ANIMALES, alta({ arete: 'X1', localidadId: finca }));
    const suya = await instruccionesDeLaPlantilla(sinCambios);

    expect(oveja.cuerpo.error.codigo).toBe('especie_no_habilitada');
    expect(suya).toContain('Bovino, Búfalo');
    expect(suya).not.toMatch(/Oveja|Caballo|Cordera/);
    expect(await instruccionesDeLaPlantilla(cuenta)).toContain('Cordera');
  });
});
