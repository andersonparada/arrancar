import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/traslados';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let fincaDelEncargado: string;
let fincaAjena: string;
let contador = 0;

const nuevoAnimal = async (localidadId: string): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `TR${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const traslado = (animalIds: string[], localidadDeDestinoId: string, cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-03-01',
  animalIds,
  localidadDeDestinoId,
  ...cambios,
});

const estadoDe = async (id: string) =>
  (await comoPropietario<{ estado: string }>('select estado from ganaderia.traslados where id = $1', [id]))[0]?.estado;

const cuantos = async () =>
  (await comoPropietario<{ n: string }>('select count(*) n from ganaderia.traslados', []))[0]?.n;

const localidadDelAnimal = async (animalId: string) =>
  (await cuenta.propietario.get(`/api/ganaderia/animales/${animalId}`)).cuerpo.localidadId;

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Traslados', usuario: 'propietariotraslados', modulos });
  const permisos = [
    'ganaderia.traslados.ver',
    'ganaderia.traslados.crear',
    'ganaderia.traslados.anular',
    'ganaderia.animales.ver',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Traslado', permisos });
  fincaDelEncargado = await crearLocalidadDePrueba(encargado, 'TRA-1');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'TRA-2');
});

describe('traslados por API', () => {
  it('traslada entre fincas, avisa de la guía y se anula restituyendo el animal', async () => {
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `TRA-D${++contador}`);
    const animalId = await nuevoAnimal(fincaAjena);

    const hecho = await cuenta.propietario.post(RUTA, traslado([animalId], destino));
    const id = hecho.cuerpo.traslado.id as string;

    expect(hecho.estado).toBe(201);
    expect(hecho.cuerpo.traslado).toMatchObject({ clase: 'entre_fincas', numero: expect.any(Number) });
    expect(hecho.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('guia_de_movilizacion_faltante');
    expect(await localidadDelAnimal(animalId)).toBe(destino);

    const anulado = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, { motivo: 'Error de digitación' });
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado' });
    expect(await localidadDelAnimal(animalId)).toBe(fincaAjena);
    expect((await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, { motivo: 'Otra vez más' })).estado).toBe(400);
  });

  it('agrega, lista y quita la guía de movilización de un traslado, y exige sus permisos', async () => {
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `TRA-G${++contador}`);
    const animalId = await nuevoAnimal(fincaAjena);
    const id = (await cuenta.propietario.post(RUTA, traslado([animalId], destino))).cuerpo.traslado.id as string;
    const guia = { clase: 'guia_de_movilizacion', numero: 'G-1', fecha: '2026-03-01', emitidoPor: 'MAGA' };

    const agregada = await cuenta.propietario.post(`${RUTA}/${id}/documentos`, guia);
    const lista = await cuenta.propietario.get(`${RUTA}/${id}/documentos`);
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Guia',
      permisos: [],
    });
    const rechazada = await sinPermiso.post(`${RUTA}/${id}/documentos`, guia);
    const quitada = await cuenta.propietario.delete(`${RUTA}/${id}/documentos/${agregada.cuerpo.id}`);

    expect(agregada.estado).toBe(201);
    expect(lista.cuerpo).toHaveLength(1);
    expect(rechazada.estado).toBe(403);
    expect(quitada.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}/documentos`)).cuerpo).toHaveLength(0);
  });

  it('no anula si después un animal entró a un lote de la finca de destino', async () => {
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `TRA-L${++contador}`);
    const animalId = await nuevoAnimal(fincaAjena);
    const id = (await cuenta.propietario.post(RUTA, traslado([animalId], destino))).cuerpo.traslado.id as string;
    const lote = await cuenta.propietario.post('/api/ganaderia/lotes', {
      codigo: `LT${++contador}`,
      nombre: 'Lote destino',
      localidadId: destino,
      especie: 'bovino',
      finalidad: 'levante',
      fechaDeInicio: '2026-03-01',
    });
    const entrada = { animalIds: [animalId], fecha: '2026-03-05' };
    expect((await cuenta.propietario.post(`/api/ganaderia/lotes/${lote.cuerpo.id}/animales`, entrada)).estado).toBe(
      200,
    );

    const respuesta = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, { motivo: 'Error de digitación' });

    expect(respuesta.cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
    expect(await localidadDelAnimal(animalId)).toBe(destino);
    expect(await estadoDe(id)).toBe('vigente');
  });

  it('al anular no devuelve al lote a un animal que se sacó de él el mismo día del traslado', async () => {
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `TRA-S${++contador}`);
    const animalId = await nuevoAnimal(fincaAjena);
    const lote = await cuenta.propietario.post('/api/ganaderia/lotes', {
      codigo: `LS${++contador}`,
      nombre: 'Lote de origen',
      localidadId: fincaAjena,
      especie: 'bovino',
      finalidad: 'levante',
      fechaDeInicio: '2026-02-15',
    });
    const rutaLote = `/api/ganaderia/lotes/${lote.cuerpo.id}/animales`;
    await cuenta.propietario.post(rutaLote, { animalIds: [animalId], fecha: '2026-02-20' });
    expect(
      (await cuenta.propietario.post(`${rutaLote}/salidas`, { animalIds: [animalId], fecha: '2026-03-10' })).estado,
    ).toBe(200);
    const hecho = await cuenta.propietario.post(RUTA, traslado([animalId], destino, { fecha: '2026-03-10' }));
    expect(hecho.estado).toBe(201);

    const anulado = await cuenta.propietario.post(`${RUTA}/${hecho.cuerpo.traslado.id}/anulacion`, { motivo: 'Error' });

    expect(anulado.estado).toBe(200);
    expect(await localidadDelAnimal(animalId)).toBe(fincaAjena);
    const ficha = (await cuenta.propietario.get(`/api/ganaderia/animales/${animalId}`)).cuerpo;
    expect(ficha.loteId).toBeNull();
    const abiertas = await comoPropietario(
      'select 1 from ganaderia.animales_en_lotes where animal_id = $1 and hasta is null',
      [animalId],
    );
    expect(abiertas).toHaveLength(0);
  });

  it('no anula un traslado si sus animales ya se movieron de nuevo, aunque el operador no los vea', async () => {
    const intermedia = await crearLocalidadDePrueba(encargado, `TRA-I${++contador}`);
    const lejana = await crearLocalidadDePrueba(cuenta.propietario, `TRA-L${++contador}`);
    const animalId = await nuevoAnimal(fincaDelEncargado);
    const primero = (await cuenta.propietario.post(RUTA, traslado([animalId], intermedia))).cuerpo.traslado
      .id as string;
    const segundo = await cuenta.propietario.post(RUTA, traslado([animalId], lejana, { fecha: '2026-03-05' }));

    const dePropietario = await cuenta.propietario.post(`${RUTA}/${primero}/anulacion`, { motivo: 'Ya se movió' });
    const deEncargado = await encargado.post(`${RUTA}/${primero}/anulacion`, { motivo: 'Ya se movió' });

    expect(segundo.estado).toBe(201);
    expect(dePropietario.cuerpo.error?.codigo).toBe('traslado_no_es_el_ultimo');
    expect(deEncargado.cuerpo.error?.codigo).toBe('traslado_no_es_el_ultimo');
    expect(await estadoDe(primero)).toBe('vigente');
    expect(await localidadDelAnimal(animalId)).toBe(lejana);
  });

  it('con el permiso de una sola finca no traslada a la otra y no deja filas', async () => {
    const animalId = await nuevoAnimal(fincaDelEncargado);
    const antes = await cuantos();

    const respuesta = await encargado.post(RUTA, traslado([animalId], fincaAjena));

    expect(respuesta.estado).toBe(404);
    expect(await cuantos()).toBe(antes);
    expect(await localidadDelAnimal(animalId)).toBe(fincaDelEncargado);
  });

  it('el encargado no anula el traslado de una finca que no ve y el traslado sigue vigente', async () => {
    const destino = await crearLocalidadDePrueba(cuenta.propietario, `TRA-E${++contador}`);
    const animalId = await nuevoAnimal(fincaAjena);
    const id = (await cuenta.propietario.post(RUTA, traslado([animalId], destino))).cuerpo.traslado.id as string;

    const respuesta = await encargado.post(`${RUTA}/${id}/anulacion`, { motivo: 'No me corresponde' });

    expect([403, 404]).toContain(respuesta.estado);
    expect(await estadoDe(id)).toBe('vigente');
  });

  it('dentro de la finca exige el potrero y rechaza más de 1,000 animales o animales y lote juntos', async () => {
    const animalId = await nuevoAnimal(fincaAjena);
    const ids = Array.from({ length: 1001 }, () => crypto.randomUUID());
    const juntos = traslado([animalId], fincaAjena, { loteId: crypto.randomUUID() });

    expect((await cuenta.propietario.post(RUTA, traslado([animalId], fincaAjena))).estado).toBeGreaterThanOrEqual(400);
    expect((await cuenta.propietario.post(RUTA, traslado(ids, fincaAjena))).estado).toBe(400);
    expect((await cuenta.propietario.post(RUTA, juntos)).estado).toBe(400);
  });

  it('la anulación pide un motivo y el permiso de anular', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lector',
      permisos: ['ganaderia.traslados.ver'],
    });
    const otro = `${RUTA}/${crypto.randomUUID()}/anulacion`;

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(otro, { motivo: 'Quiero anular' })).estado).toBe(403);
    expect((await cuenta.propietario.post(otro, {})).estado).toBe(400);
  });

  it('la auditoría de los traslados es permanente', async () => {
    const filas = await comoPropietario(
      "select 1 from core.recursos_de_auditoria_permanente where recurso = 'ganaderia.traslados'",
      [],
    );

    expect(filas).toHaveLength(1);
  });
});
