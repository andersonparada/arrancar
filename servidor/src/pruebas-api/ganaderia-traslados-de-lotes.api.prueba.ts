import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba, cuerpoDeParcela, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const TRASLADOS = '/api/ganaderia/traslados';
const LOTES = '/api/ganaderia/lotes';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let fincaDelEncargado: string;
let contador = 0;

const altaDeAnimal = (localidadId: string, cambios: Record<string, unknown> = {}) => ({
  arete: `TL${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2025-03-01',
  fechaDeAlta: '2026-02-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevaFinca = () => crearLocalidadDePrueba(cuenta.propietario, `TL-F${++contador}`);

const nuevoAnimal = async (localidadId: string): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, altaDeAnimal(localidadId));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const nuevoLote = async (localidadId: string, fechaDeInicio = '2026-02-01'): Promise<string> => {
  const n = ++contador;
  const cuerpo = { codigo: `TL${n}`, nombre: `Lote ${n}`, localidadId, especie: 'bovino', finalidad: 'levante' };
  const creado = await cuenta.propietario.post(LOTES, { ...cuerpo, fechaDeInicio });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
};

const meter = async (loteId: string, animalIds: string[], fecha: string) =>
  expect((await cuenta.propietario.post(`${LOTES}/${loteId}/animales`, { animalIds, fecha })).estado).toBe(200);

const trasladar = (cuerpo: Record<string, unknown>) =>
  cuenta.propietario.post(TRASLADOS, { fecha: '2026-03-10', ...cuerpo });

const anular = (id: string) =>
  cuenta.propietario.post(`${TRASLADOS}/${id}/anulacion`, { motivo: 'Error de digitación' });

const datosDelAnimal = async (id: string) => (await cuenta.propietario.get(`${ANIMALES}/${id}`)).cuerpo;
const fincaDelLote = async (id: string) => (await cuenta.propietario.get(`${LOTES}/${id}`)).cuerpo.localidadId;

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Lotes y traslados', usuario: 'propietariotl', modulos });
  const permisos = [
    'ganaderia.traslados.ver',
    'ganaderia.traslados.crear',
    'ganaderia.traslados.anular',
    'ganaderia.animales.ver',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Lotes', permisos });
  fincaDelEncargado = await crearLocalidadDePrueba(encargado, 'TL-E1');
});

describe('animales en lotes: correcciones', () => {
  it('con el animal en un lote no se corrige la especie ni se mueve el alta', async () => {
    const finca = await nuevaFinca();
    const animalId = await nuevoAnimal(finca);
    await meter(await nuevoLote(finca), [animalId], '2026-02-10');
    const base = {
      especie: 'bovino',
      sexo: 'hembra',
      categoria: 'vaca',
      fechaDeNacimiento: '2025-03-01',
      fechaDeAlta: '2026-02-01',
    };

    const especie = await cuenta.propietario.put(`${ANIMALES}/${animalId}`, { ...base, especie: 'bubalino' });
    const alta = await cuenta.propietario.put(`${ANIMALES}/${animalId}`, { ...base, fechaDeAlta: '2026-02-20' });

    expect(especie.estado).toBe(422);
    expect(alta.estado).toBe(422);
  });
});

describe('traslados y lotes', () => {
  it('no traslada entre fincas con fecha anterior a la entrada del animal a su lote', async () => {
    const [origen, destino] = [await nuevaFinca(), await nuevaFinca()];
    const animalId = await nuevoAnimal(origen);
    await meter(await nuevoLote(origen), [animalId], '2026-03-10');

    const respuesta = await trasladar({ animalIds: [animalId], localidadDeDestinoId: destino, fecha: '2026-03-05' });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.codigo).toBe('fecha_anterior_a_la_vigente');
    expect((await datosDelAnimal(animalId)).localidadId).toBe(origen);
  });

  it('no traslada un lote antes de que empiece', async () => {
    const [origen, destino] = [await nuevaFinca(), await nuevaFinca()];
    const loteId = await nuevoLote(origen, '2026-03-20');
    await meter(loteId, [await nuevoAnimal(origen)], '2026-03-20');

    const respuesta = await trasladar({ loteId, localidadDeDestinoId: destino, fecha: '2026-03-10' });

    expect(respuesta.cuerpo.error.codigo).toBe('fecha_anterior_a_la_vigente');
    expect(await fincaDelLote(loteId)).toBe(origen);
  });

  it('mueve un lote completo a otra finca y la anulación lo devuelve con sus animales', async () => {
    const [origen, destino] = [await nuevaFinca(), await nuevaFinca()];
    const loteId = await nuevoLote(origen);
    const animales = [await nuevoAnimal(origen), await nuevoAnimal(origen)];
    await meter(loteId, animales, '2026-02-10');

    const hecho = await trasladar({ loteId, localidadDeDestinoId: destino });

    expect(hecho.estado).toBe(201);
    expect(await fincaDelLote(loteId)).toBe(destino);
    for (const id of animales) expect(await datosDelAnimal(id)).toMatchObject({ localidadId: destino, loteId });

    expect((await anular(hecho.cuerpo.traslado.id)).estado).toBe(200);
    expect(await fincaDelLote(loteId)).toBe(origen);
    for (const id of animales) expect(await datosDelAnimal(id)).toMatchObject({ localidadId: origen, loteId });
  });

  it('no anula el traslado de un lote si después entró otro animal a él', async () => {
    const [origen, destino] = [await nuevaFinca(), await nuevaFinca()];
    const loteId = await nuevoLote(origen);
    await meter(loteId, [await nuevoAnimal(origen)], '2026-02-10');
    const hecho = await trasladar({ loteId, localidadDeDestinoId: destino });
    const nuevo = await nuevoAnimal(destino);
    await meter(loteId, [nuevo], '2026-03-15');

    const respuesta = await anular(hecho.cuerpo.traslado.id);

    expect(respuesta.cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
    expect(await fincaDelLote(loteId)).toBe(destino);
  });

  it('no anula si un animal entró y salió después de un lote de la finca de destino', async () => {
    const [origen, destino] = [await nuevaFinca(), await nuevaFinca()];
    const animalId = await nuevoAnimal(origen);
    const hecho = await trasladar({ animalIds: [animalId], localidadDeDestinoId: destino });
    const loteDeDestino = await nuevoLote(destino, '2026-03-01');
    await meter(loteDeDestino, [animalId], '2026-03-15');
    const salida = { animalIds: [animalId], fecha: '2026-03-20' };
    expect((await cuenta.propietario.post(`${LOTES}/${loteDeDestino}/animales/salidas`, salida)).estado).toBe(200);

    const respuesta = await anular(hecho.cuerpo.traslado.id);

    expect(respuesta.cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
    expect((await datosDelAnimal(animalId)).localidadId).toBe(destino);
  });

  it('traslada un lote de potrero dentro de la finca y la anulación lo devuelve', async () => {
    const finca = await nuevaFinca();
    const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
    const potrero = await cuenta.propietario.post(
      '/api/parcelas/parcelas',
      cuerpoDeParcela({ localidadId: finca, tipoId }, { codigo: `TLP${++contador}`, nombre: 'Potrero lote' }),
    );
    const loteId = await nuevoLote(finca);
    const animalId = await nuevoAnimal(finca);
    await meter(loteId, [animalId], '2026-02-10');

    const interno = { loteId, localidadDeDestinoId: finca, parcelaDeDestinoId: potrero.cuerpo.id };
    const hecho = await trasladar(interno);

    expect(hecho.cuerpo.traslado.clase).toBe('interno');
    expect(await datosDelAnimal(animalId)).toMatchObject({ parcelaId: potrero.cuerpo.id, loteId });
    expect((await anular(hecho.cuerpo.traslado.id)).estado).toBe(200);
    expect(await datosDelAnimal(animalId)).toMatchObject({ parcelaId: null, loteId });
  });

  it('al anular el traslado de un animal suelto vuelve a su lote', async () => {
    const finca = await nuevaFinca();
    const loteId = await nuevoLote(finca);
    const animalId = await nuevoAnimal(finca);
    await meter(loteId, [animalId], '2026-02-10');
    const hecho = await trasladar({ animalIds: [animalId], localidadDeDestinoId: await nuevaFinca() });
    expect((await datosDelAnimal(animalId)).loteId).toBeNull();

    expect((await anular(hecho.cuerpo.traslado.id)).estado).toBe(200);

    expect(await datosDelAnimal(animalId)).toMatchObject({ localidadId: finca, loteId });
    const ficha = await cuenta.propietario.get(`${LOTES}/${loteId}`);
    expect(ficha.cuerpo.cabezas).toBe(1);
  });

  it('no anula el traslado de un animal suelto si su lote ya se cerró', async () => {
    const finca = await nuevaFinca();
    const loteId = await nuevoLote(finca);
    const animalId = await nuevoAnimal(finca);
    await meter(loteId, [animalId], '2026-02-10');
    const hecho = await trasladar({ animalIds: [animalId], localidadDeDestinoId: await nuevaFinca() });
    expect((await cuenta.propietario.post(`${LOTES}/${loteId}/cierre`, { fecha: '2026-03-20' })).estado).toBe(200);

    const respuesta = await anular(hecho.cuerpo.traslado.id);

    expect(respuesta.cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
    expect((await datosDelAnimal(animalId)).loteId).toBeNull();
  });

  it('quien ve solo la finca de origen no anula: la política de escritura lo detiene y el traslado sigue vigente', async () => {
    const animalId = await nuevoAnimal(fincaDelEncargado);
    const hecho = await trasladar({ animalIds: [animalId], localidadDeDestinoId: await nuevaFinca() });
    const id = hecho.cuerpo.traslado.id as string;

    expect((await encargado.get(`${TRASLADOS}/${id}`)).estado).toBe(200);
    const respuesta = await encargado.post(`${TRASLADOS}/${id}/anulacion`, { motivo: 'No me corresponde' });

    expect(respuesta.cuerpo.error.codigo).toBe('localidad_fuera_de_alcance');
    expect((await cuenta.propietario.get(`${TRASLADOS}/${id}`)).cuerpo.estado).toBe('vigente');
    expect((await datosDelAnimal(animalId)).localidadId).not.toBe(fincaDelEncargado);
  });
});
