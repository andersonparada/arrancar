import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let otraLocalidadId: string;
let contador = 0;

const alta = (cambios: Record<string, unknown> = {}) => ({
  arete: `ENL${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-02-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevoLote = async (cambios: Record<string, unknown> = {}) => {
  const lote = {
    codigo: `LE-${++contador}`,
    nombre: `Lote de alta ${contador}`,
    localidadId,
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-01-15',
    pesoMetaKg: null,
    gdpMetaKg: null,
    fechaObjetivo: null,
    observaciones: null,
    ...cambios,
  };
  const creado = await cuenta.propietario.post('/api/ganaderia/lotes', lote);
  expect(creado.estado).toBe(201);
  return creado.cuerpo as { id: string; codigo: string };
};

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Alta en lote', usuario: 'propietarioenlote', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'ENL-1');
  otraLocalidadId = await crearLocalidadDePrueba(cuenta.propietario, 'ENL-2');
});

describe('animales: alta directo en un lote', () => {
  it('el animal queda en el lote desde su fecha de alta y el lote lo cuenta', async () => {
    const lote = await nuevoLote();

    const creado = await cuenta.propietario.post(RUTA, alta({ loteId: lote.id }));
    const ficha = await cuenta.propietario.get(`/api/ganaderia/lotes/${lote.id}`);

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.animal.loteId).toBe(lote.id);
    expect(ficha.cuerpo).toMatchObject({ cabezas: 1 });
    expect(ficha.cuerpo.animales[0]).toMatchObject({ desde: '2026-02-01' });
  });

  it('rechaza un lote de otra finca, de otra especie, cerrado o iniciado después del alta, sin dejar el animal', async () => {
    const deOtraFinca = await nuevoLote({ localidadId: otraLocalidadId });
    const deBufalos = await nuevoLote({ especie: 'bubalino' });
    const posterior = await nuevoLote({ fechaDeInicio: '2026-03-01' });
    const cerrado = await nuevoLote();
    expect(
      (await cuenta.propietario.post(`/api/ganaderia/lotes/${cerrado.id}/cierre`, { fecha: '2026-02-10' })).estado,
    ).toBe(200);
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo.length;

    for (const { id } of [deOtraFinca, deBufalos, posterior, cerrado]) {
      const respuesta = await cuenta.propietario.post(RUTA, alta({ loteId: id }));
      expect(respuesta.estado, id).toBeGreaterThanOrEqual(400);
      expect(respuesta.estado).toBeLessThan(500);
    }

    expect((await cuenta.propietario.get(RUTA)).cuerpo.length).toBe(antes);
  });

  it('la pertenencia del alta no es historia: se corrige la fecha de alta y se elimina el animal', async () => {
    const lote = await nuevoLote();
    const { id } = (await cuenta.propietario.post(RUTA, alta({ loteId: lote.id }))).cuerpo.animal;
    const edicion = { especie: 'bovino', sexo: 'macho', categoria: 'toro', fechaDeAlta: '2026-01-20' };

    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, { ...edicion, fechaDeNacimiento: '2022-03-01' });
    const ficha = await cuenta.propietario.get(`/api/ganaderia/lotes/${lote.id}`);
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(corregido.estado).toBe(200);
    expect(ficha.cuerpo.animales[0]).toMatchObject({ desde: '2026-01-20' });
    expect(eliminado.estado).toBe(204);
  });

  it('un lote que no existe es un 404', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, alta({ loteId: '00000000-0000-4000-8000-000000000000' }));

    expect(respuesta.estado).toBe(404);
  });
});

describe('animales: Excel con la columna de lote', () => {
  it('el lote se elige por su código y el animal queda en él', async () => {
    const lote = await nuevoLote();
    await cuenta.propietario.post(RUTA, alta({ loteId: lote.id }));
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ArrayBuffer);
    const hoja = libro.worksheets[0]!;
    const columnas = (hoja.getRow(1).values as string[]).map(String);
    const columnaDe = (titulo: string) => columnas.indexOf(titulo);
    hoja.eachRow((fila, numero) => {
      if (numero === 1) return;
      fila.getCell(columnaDe('Arete')).value = `XLE${numero}`;
      for (const vacia of ['DIIO', 'Arete de la madre', 'Arete del padre']) fila.getCell(columnaDe(vacia)).value = null;
      const celdaDeLote = fila.getCell(columnaDe('Lote'));
      if (celdaDeLote.value) celdaDeLote.value = lote.codigo;
    });
    const archivo = Buffer.from(await libro.xlsx.writeBuffer());

    const importado = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=false`, {
      nombreArchivo: 'animales.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: archivo,
    });
    const hato = (await cuenta.propietario.get(RUTA)).cuerpo as { arete: string; loteId: string | null }[];

    expect(columnaDe('Lote')).toBeGreaterThan(0);
    expect(importado.cuerpo).toMatchObject({ guardado: true });
    expect(hato.filter((a) => a.arete.startsWith('XLE') && a.loteId === lote.id)).not.toHaveLength(0);
  });

  it('un animal que ya entró y salió de un lote tiene historia: no se corrige su alta ni se elimina', async () => {
    const lote = await nuevoLote();
    const creado = await cuenta.propietario.post(RUTA, alta({ loteId: lote.id }));
    const animal = creado.cuerpo.animal as { id: string };
    const salida = await cuenta.propietario.post(`/api/ganaderia/lotes/${lote.id}/animales/salidas`, {
      animalIds: [animal.id],
      fecha: '2026-02-10',
    });
    expect(salida.estado).toBe(200);

    const edicion = await cuenta.propietario.put(`${RUTA}/${animal.id}`, {
      ...alta(),
      arete: creado.cuerpo.animal.arete,
      fechaDeAlta: '2026-02-20',
      loteId: undefined,
    });
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${animal.id}`);

    expect(edicion.cuerpo.error?.codigo).toBe('animal_con_historia');
    expect(eliminado.cuerpo.error?.codigo).toBe('animal_con_historia');
  });
});
