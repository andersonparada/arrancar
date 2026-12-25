import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const RUTA = '/api/ganaderia/pesajes';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const alta = (cambios: Record<string, unknown> = {}) => ({
  arete: `PE${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevoAnimal = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, alta(cambios));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const pesaje = (animalId: string, cambios: Record<string, unknown> = {}) => ({
  animalId,
  fecha: '2026-10-01',
  pesoKg: '412.50',
  metodo: 'bascula',
  condicionCorporal: '3.5',
  ...cambios,
});

const abrirJornada = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const datos = { fecha: '2026-10-01', localidadId, actividad: 'pesaje', responsable: 'Don Pedro', ...cambios };
  return (await cuenta.propietario.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
};

const auditadas = (recurso: string, accion: string, registroId?: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = $1 and accion = $2 and ($3::text is null or registro_id = $3::text)`,
    [recurso, accion, registroId ?? null],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pesajes', usuario: 'propietariopesajes', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenapes', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'PES-1');
});

describe('pesajes por API', () => {
  it('se registran, se listan y salen en el historial del animal con su ganancia diaria', async () => {
    const animalId = await nuevoAnimal();
    const primero = await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2026-10-01', pesoKg: '300' }));
    await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2026-10-11', pesoKg: '310' }));

    const historial = await cuenta.propietario.get(`${ANIMALES}/${animalId}/pesos`);
    const lista = await cuenta.propietario.get(`${RUTA}?animalId=${animalId}`);

    expect(primero.estado).toBe(201);
    expect(primero.cuerpo).toMatchObject({
      repetido: false,
      pesaje: { animalId, pesoKg: '300.00', metodo: 'bascula' },
    });
    expect(historial.cuerpo.pesajes.map((p: { gananciaDiariaKg: number | null }) => p.gananciaDiariaKg)).toEqual([
      null,
      1,
    ]);
    expect(historial.cuerpo.gananciaRecienteKg).toBe(1);
    expect(lista.cuerpo.map((p: { fecha: string }) => p.fecha)).toEqual(['2026-10-11', '2026-10-01']);
  });

  it('rechaza peso inválido, fecha futura, fecha anterior al alta, un día repetido y campos de más', async () => {
    const animalId = await nuevoAnimal();
    await cuenta.propietario.post(RUTA, pesaje(animalId));

    const invalido = await cuenta.propietario.post(RUTA, pesaje(animalId, { pesoKg: '0', fecha: '2026-10-02' }));
    const futuro = await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2999-01-01' }));
    const antes = await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2026-08-31' }));
    const repetido = await cuenta.propietario.post(RUTA, pesaje(animalId, { pesoKg: '500' }));
    const extra = await cuenta.propietario.post(RUTA, { ...pesaje(animalId, { fecha: '2026-10-03' }), extra: 1 });

    expect(invalido.cuerpo.error.codigo).toBe('pesaje_invalido');
    expect(futuro.cuerpo.error.codigo).toBe('fecha_futura');
    expect(antes.cuerpo.error.codigo).toBe('evento_fuera_de_la_vida');
    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.codigo).toBe('pesaje_ya_registrado');
    expect(extra.estado).toBe(400);
  });

  it('la otra cuenta no ve el animal ni sus pesajes', async () => {
    const animalId = await nuevoAnimal();
    const { cuerpo } = await cuenta.propietario.post(RUTA, pesaje(animalId));

    expect((await otraCuenta.propietario.post(RUTA, pesaje(animalId))).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${RUTA}/${cuerpo.pesaje.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${ANIMALES}/${animalId}/pesos`)).estado).toBe(404);
    expect((await otraCuenta.propietario.delete(`${RUTA}/${cuerpo.pesaje.id}`)).estado).toBe(404);
  });
});

describe('la clave de captura por API', () => {
  it('el reintento devuelve el mismo pesaje (200) y la misma clave con otro peso es un conflicto', async () => {
    const animalId = await nuevoAnimal();
    const claveDeCaptura = crypto.randomUUID();
    const cuerpo = pesaje(animalId, { claveDeCaptura });

    const primero = await cuenta.propietario.post(RUTA, cuerpo);
    const reintento = await cuenta.propietario.post(RUTA, cuerpo);
    const distinto = await cuenta.propietario.post(RUTA, { ...cuerpo, pesoKg: '999' });

    expect(primero.estado).toBe(201);
    expect(reintento.estado).toBe(200);
    expect(reintento.cuerpo).toMatchObject({ repetido: true, pesaje: { id: primero.cuerpo.pesaje.id } });
    expect(distinto.estado).toBe(409);
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect(sinIdentificadores(distinto.cuerpo)).not.toContain('412');
    expect((await cuenta.propietario.get(`${RUTA}?animalId=${animalId}`)).cuerpo).toHaveLength(1);
  });

  it('la misma clave de otra persona no devuelve su pesaje: es un conflicto', async () => {
    const vaquero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Vaquero',
      apellidos: 'Clave',
      permisos: [
        'ganaderia.pesajes.ver',
        'ganaderia.pesajes.crear',
        'ganaderia.animales.ver',
        'ganaderia.animales.crear',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(vaquero, 'PES-V');
    const animalId = (await vaquero.post(ANIMALES, alta({ localidadId: suya }))).cuerpo.animal.id as string;
    const cuerpo = pesaje(animalId, { claveDeCaptura: crypto.randomUUID() });
    expect((await vaquero.post(RUTA, cuerpo)).estado).toBe(201);

    const respuesta = await cuenta.propietario.post(RUTA, cuerpo);

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
  });
});

describe('pesajes en serie por API', () => {
  it('guardan toda la serie dentro de una jornada y reenviarla no duplica', async () => {
    const jornadaId = await abrirJornada();
    const [a, b] = [await nuevoAnimal(), await nuevoAnimal()];
    const serie = {
      jornadaId,
      pesajes: [a, b].map((animalId) => ({ ...pesaje(animalId), claveDeCaptura: crypto.randomUUID() })),
    };

    const creada = await cuenta.propietario.post(`${RUTA}/serie`, serie);
    const reenviada = await cuenta.propietario.post(`${RUTA}/serie`, serie);
    const enLaJornada = await cuenta.propietario.get(`${RUTA}?jornadaId=${jornadaId}`);

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo.pesajes).toHaveLength(2);
    expect(reenviada.cuerpo.pesajes.every((p: { repetido: boolean }) => p.repetido)).toBe(true);
    expect(enLaJornada.cuerpo).toHaveLength(2);
  });

  it('si una fila falla no se guarda ninguna y el mensaje dice cuál', async () => {
    const [a, b] = [await nuevoAnimal(), await nuevoAnimal()];
    const serie = { jornadaId: null, pesajes: [pesaje(a), pesaje(b, { pesoKg: '-3' })] };

    const respuesta = await cuenta.propietario.post(`${RUTA}/serie`, serie);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.mensaje).toContain('Pesaje 2 de la serie');
    expect((await cuenta.propietario.get(`${RUTA}?animalId=${a}`)).cuerpo).toHaveLength(0);
  });

  it('rechaza más de 1,000 pesajes, una serie vacía y una jornada cerrada', async () => {
    const animalId = await nuevoAnimal();
    const demasiados = Array.from({ length: 1001 }, () => pesaje(animalId));
    const jornadaId = await abrirJornada();
    await cuenta.propietario.post(`/api/ganaderia/jornadas/${jornadaId}/cierre`, {});

    expect((await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId: null, pesajes: demasiados })).estado).toBe(400);
    expect((await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId: null, pesajes: [] })).estado).toBe(400);
    const cerrada = await cuenta.propietario.post(`${RUTA}/serie`, { jornadaId, pesajes: [pesaje(animalId)] });
    expect(cerrada.cuerpo.error.codigo).toBe('jornada_cerrada');
    expect((await cuenta.propietario.get(`${RUTA}?animalId=${animalId}`)).cuerpo).toHaveLength(0);
  });
});

describe('corregir y eliminar pesajes por API', () => {
  it('corrigen con su auditoría y piden el permiso de cada acción', async () => {
    const animalId = await nuevoAnimal();
    const id = (await cuenta.propietario.post(RUTA, pesaje(animalId))).cuerpo.pesaje.id as string;
    const solo = (permiso: string) => ({
      nombres: `Solo${permiso}`,
      apellidos: 'Pesajes',
      permisos: [`ganaderia.pesajes.${permiso}`],
    });
    const crear = await crearUsuarioConPermisos(entorno, cuenta, solo('crear'));
    const cambios = { fecha: '2026-10-01', pesoKg: '420', metodo: 'cinta', condicionCorporal: null };

    expect((await crear.put(`${RUTA}/${id}`, cambios)).estado).toBe(403);
    expect((await crear.delete(`${RUTA}/${id}`)).estado).toBe(403);
    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, cambios);
    const sinCambio = await cuenta.propietario.put(`${RUTA}/${id}`, cambios);

    expect(corregido.cuerpo).toMatchObject({ pesoKg: '420.00', metodo: 'cinta', condicionCorporal: null });
    expect(sinCambio.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(await auditadas('ganaderia.pesajes', 'corregir', id)).toHaveLength(1);
  });

  it('eliminar deja la auditoría', async () => {
    const animalId = await nuevoAnimal();
    const id = (await cuenta.propietario.post(RUTA, pesaje(animalId))).cuerpo.pesaje.id as string;

    expect((await cuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.pesajes', 'eliminar', id)).toHaveLength(1);
  });

  it('corregir hacia un día que ya tiene pesaje es un conflicto', async () => {
    const animalId = await nuevoAnimal();
    await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2026-10-01' }));
    const id = (await cuenta.propietario.post(RUTA, pesaje(animalId, { fecha: '2026-10-02' }))).cuerpo.pesaje.id;

    const cambios = { fecha: '2026-10-01', pesoKg: '413', metodo: 'bascula', condicionCorporal: null };
    const respuesta = await cuenta.propietario.put(`${RUTA}/${id}`, cambios);

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error.mensaje).toContain('ya tiene un pesaje');
  });
});

describe('eliminar una jornada con pesajes', () => {
  it('lleva los pesajes con su auditoría y exige el permiso de eliminar pesajes', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SoloJornadas',
      apellidos: 'Eliminar',
      permisos: [
        'ganaderia.jornadas.ver',
        'ganaderia.jornadas.crear',
        'ganaderia.jornadas.eliminar',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'PES-J');
    const datos = { fecha: '2026-10-01', localidadId: suya, actividad: 'pesaje', responsable: 'Don Pedro' };
    const jornadaId = (await encargado.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
    const animalId = await nuevoAnimal({ localidadId: suya });
    const id = (await cuenta.propietario.post(RUTA, pesaje(animalId, { jornadaId }))).cuerpo.pesaje.id as string;

    expect((await encargado.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(403);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(200);
    expect((await cuenta.propietario.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.pesajes', 'eliminar', id)).toHaveLength(1);
    expect(await auditadas('ganaderia.jornadas', 'eliminar', jornadaId)).toHaveLength(1);
  });
});
