import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/lotes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => ({
  codigo: `L-${++contador}`,
  nombre: `Lote ${contador}`,
  localidadId,
  especie: 'bovino',
  finalidad: 'levante',
  fechaDeInicio: '2026-01-15',
  pesoMetaKg: '450.00',
  gdpMetaKg: '0.850',
  fechaObjetivo: '2026-09-15',
  observaciones: 'Una nota de prueba.',
  ...cambios,
});

const nuevoAnimal = async (cliente: ClienteApi): Promise<string> => {
  const alta = {
    arete: `LO${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  };
  const creado = await cliente.post('/api/ganaderia/animales', alta);
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Lotes', usuario: 'propietariolotes', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'LOT-1');
});

describe('lotes por API', () => {
  it('se registran, se listan y se corrigen sin cambiar finca ni especie', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const { localidadId: _l, especie: _e, ...edicion } = datos({ nombre: 'Corregido' });
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, edicion);

    expect(creado.estado).toBe(201);
    expect(cambiado.cuerpo).toMatchObject({ nombre: 'Corregido', especie: 'bovino', cabezas: 0 });
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toMatchObject({ id, animales: [] });
    expect((await cuenta.propietario.get(RUTA)).cuerpo.map((l: { id: string }) => l.id)).toContain(id);
  });

  it('un código repetido es 409 y una finca ajena es 404', async () => {
    const primero = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.post(RUTA, datos({ codigo: primero.cuerpo.codigo }))).estado).toBe(409);
    expect((await cuenta.propietario.post(RUTA, datos({ localidadId: crypto.randomUUID() }))).estado).toBe(404);
  });

  it('mete y saca animales, y no cierra ni elimina con animales adentro', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;
    const animalId = await nuevoAnimal(cuenta.propietario);
    const entrada = { animalIds: [animalId], fecha: '2026-03-01' };

    const dentro = await cuenta.propietario.post(`${RUTA}/${lote}/animales`, entrada);
    expect(dentro.cuerpo.cabezas).toBe(1);
    expect((await cuenta.propietario.get(`/api/ganaderia/animales/${animalId}`)).cuerpo.loteId).toBe(lote);
    expect((await cuenta.propietario.post(`${RUTA}/${lote}/cierre`, { fecha: '2026-06-01' })).estado).toBe(422);
    expect((await cuenta.propietario.delete(`${RUTA}/${lote}`)).estado).toBe(422);

    const salida = { animalIds: [animalId], fecha: '2026-04-01' };
    const fuera = await cuenta.propietario.post(`${RUTA}/${lote}/animales/salidas`, salida);
    expect(fuera.cuerpo.cabezas).toBe(0);
    const cerrado = await cuenta.propietario.post(`${RUTA}/${lote}/cierre`, { fecha: '2026-06-01' });
    expect(cerrado.cuerpo.estado).toBe('cerrado');
    expect((await cuenta.propietario.post(`${RUTA}/${lote}/reapertura`, {})).cuerpo.estado).toBe('abierto');
  });

  it('el inicio no pasa de la primera entrada ni el cierre es anterior a la última salida', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;
    const animalId = await nuevoAnimal(cuenta.propietario);
    await cuenta.propietario.post(`${RUTA}/${lote}/animales`, { animalIds: [animalId], fecha: '2026-03-01' });
    const { localidadId: _l, especie: _e, ...edicion } = datos();

    const tarde = await cuenta.propietario.put(`${RUTA}/${lote}`, { ...edicion, fechaDeInicio: '2026-03-02' });
    expect(tarde.cuerpo.error.codigo).toBe('lote_invalido');
    await cuenta.propietario.post(`${RUTA}/${lote}/animales/salidas`, { animalIds: [animalId], fecha: '2026-04-10' });
    const cierre = await cuenta.propietario.post(`${RUTA}/${lote}/cierre`, { fecha: '2026-04-05' });
    expect(cierre.cuerpo.error.codigo).toBe('lote_invalido');
    expect((await cuenta.propietario.post(`${RUTA}/${lote}/cierre`, { fecha: '2026-04-10' })).estado).toBe(200);
  });

  it('el inicio no pasa de un traslado del lote', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `LOT-T${++contador}`);
    const animalId = await nuevoAnimal(cuenta.propietario);
    await cuenta.propietario.post(`${RUTA}/${lote}/animales`, { animalIds: [animalId], fecha: '2026-03-01' });
    const hecho = await cuenta.propietario.post('/api/ganaderia/traslados', {
      fecha: '2026-03-10',
      loteId: lote,
      localidadDeDestinoId: destino,
    });
    expect(hecho.estado).toBe(201);
    const { localidadId: _l, especie: _e, ...edicion } = datos({ fechaDeInicio: '2026-03-05' });

    const respuesta = await cuenta.propietario.put(`${RUTA}/${lote}`, edicion);

    expect(respuesta.cuerpo.error.codigo).toBe('lote_invalido');
  });

  it('no entra con una fecha anterior a su alta ni al inicio del lote', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;
    const animalId = await nuevoAnimal(cuenta.propietario);

    const antes = await cuenta.propietario.post(`${RUTA}/${lote}/animales`, {
      animalIds: [animalId],
      fecha: '2026-01-20',
    });

    expect(antes.estado).toBe(400);
    expect(antes.cuerpo.error.codigo).toBe('fecha_anterior_a_la_vigente');
    expect((await cuenta.propietario.get(`/api/ganaderia/animales/${animalId}`)).cuerpo.loteId).toBeNull();
  });

  it('un animal de otra especie no entra', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos({ especie: 'bubalino' }))).cuerpo.id as string;
    const animalId = await nuevoAnimal(cuenta.propietario);

    const respuesta = await cuenta.propietario.post(`${RUTA}/${lote}/animales`, {
      animalIds: [animalId],
      fecha: '2026-03-01',
    });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
  });

  it('limita la solicitud a 1,000 animales', async () => {
    const lote = (await cuenta.propietario.post(RUTA, datos())).cuerpo.id as string;
    const ids = Array.from({ length: 1001 }, () => crypto.randomUUID());

    const respuesta = await cuenta.propietario.post(`${RUTA}/${lote}/animales`, {
      animalIds: ids,
      fecha: '2026-03-01',
    });

    expect(respuesta.estado).toBe(400);
  });

  it('se elimina un lote vacío', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
  });

  it('otra cuenta no los ve', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await otraCuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'lotes.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.lotes.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
  });
});
