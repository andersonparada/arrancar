import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import {
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  RUTA_DE_PARCELAS,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/instalaciones';
const TRASLADOS = '/api/ganaderia/traslados';
const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let contador = 0;

beforeAll(async () => {
  await e.preparar('Instalaciones reglas', 'duenoreglas');
  e.publicarPermisos();
});

const datos = (cambios: Record<string, unknown> = {}) => ({
  localidadId: e.finca,
  nombre: `Porqueriza ${++contador}`,
  tipo: 'porqueriza',
  capacidad: 50,
  activo: true,
  ...cambios,
});

async function nueva(cambios: Record<string, unknown> = {}): Promise<string> {
  const creada = await e.propietario.post(RUTA, datos(cambios));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const ficha = async (lote: string) => (await e.propietario.get(`${LOTES}/${lote}`)).cuerpo;

async function ponerEn(lote: string, instalacionId: string) {
  const { codigo, nombre, finalidad, fechaDeInicio } = await ficha(lote);
  const base = { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg: null, gdpMetaKg: null };
  const cuerpo = { ...base, fechaObjetivo: null, observaciones: null, instalacionId };
  const puesto = await e.propietario.put(`${LOTES}/${lote}`, cuerpo);
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(200);
}

/** Un lote por animal con una vaca, opcionalmente en una instalación. */
async function loteConAnimal(cambios: Record<string, unknown> = {}): Promise<string> {
  const lote = await e.lote({ especie: 'bovino', manejo: 'por_animal', ...cambios });
  const animal = await e.propietario.post('/api/ganaderia/animales', {
    arete: `REG-${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-01-01',
    origen: 'inventario_inicial',
    localidadId: e.finca,
  });
  expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
  const puesto = await e.propietario.post(`${LOTES}/${lote}/animales`, {
    animalIds: [animal.cuerpo.animal.id],
    fecha: '2026-02-01',
  });
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBeLessThan(300);
  return lote;
}

async function trasladar(loteId: string, cambios: Record<string, unknown> = {}): Promise<string> {
  const cuerpo = { fecha: '2026-03-10', loteId, localidadDeDestinoId: e.otraFinca, claveDeCaptura: randomUUID() };
  const hecho = await e.propietario.post(TRASLADOS, { ...cuerpo, ...cambios });
  expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(201);
  return hecho.cuerpo.traslado.id as string;
}

async function anular(trasladoId: string): Promise<void> {
  const anulado = await e.propietario.post(`${TRASLADOS}/${trasladoId}/anulacion`, { motivo: 'Anotado por error' });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
}

const enLista = async (trasladoId: string) =>
  (await e.propietario.get(TRASLADOS)).cuerpo.find((t: { id: string }) => t.id === trasladoId);

const accionesDe = async (trasladoId: string) => {
  const filas = await comoPropietario<{ accion: string }>(
    'select accion from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en',
    ['ganaderia.traslados', trasladoId],
  );
  return filas.map((fila) => fila.accion);
};

describe('instalaciones: campos', () => {
  it('el nombre repetido marca el campo «Nombre»', async () => {
    await e.propietario.post(RUTA, datos({ nombre: 'Establo único' }));

    const repetida = await e.propietario.post(RUTA, datos({ nombre: 'establo unico' }));

    expect(repetida.estado).toBe(409);
    expect(repetida.cuerpo.error.detalles).toEqual({ campo: 'nombre' });
  });

  it('una capacidad descomunal es un error del campo, no un fallo', async () => {
    const respuestas = [
      await e.propietario.post(RUTA, datos({ capacidad: 1_000_001 })),
      await e.propietario.post(RUTA, datos({ capacidad: 3_000_000_000 })),
    ];

    expect(respuestas.map((r) => r.estado)).toEqual([400, 400]);
    expect(respuestas[0]!.cuerpo.error.detalles).toEqual([
      { campo: 'capacidad', mensaje: 'La capacidad máxima es de 1,000,000 cabezas.' },
    ]);
  });
});

describe('instalaciones: permisos por acción', () => {
  const soloCon = (accion: string, nombres: string) =>
    crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres,
      apellidos: 'Deinstalaciones',
      permisos: [`ganaderia.instalaciones.${accion}`, 'empresas.localidades.ver'],
    });

  const loQueNoPuede = async (usuario: ClienteApi, id: string) => [
    await usuario.put(`${RUTA}/${id}`, datos()),
    await usuario.delete(`${RUTA}/${id}`),
    await usuario.get(`${RUTA}/exportar`),
    await usuario.get(`${RUTA}/plantilla`),
    await usuario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'i.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: Buffer.from('x'),
    }),
  ];

  it('quien solo ve no crea, edita, elimina, importa ni exporta', async () => {
    const id = await nueva();
    const usuario = await soloCon('ver', 'Mirones');

    const respuestas = [await usuario.post(RUTA, datos()), ...(await loQueNoPuede(usuario, id))];

    expect(respuestas.map((r) => r.estado)).toEqual(Array(6).fill(403));
  });

  it('quien solo crea no ve, edita, elimina, importa ni exporta', async () => {
    const id = await nueva();
    const usuario = await soloCon('crear', 'Anotadores');

    const respuestas = [await usuario.get(`${RUTA}/${id}`), ...(await loQueNoPuede(usuario, id))];

    expect(respuestas.map((r) => r.estado)).toEqual(Array(6).fill(403));
  });
});

describe('la llave lotes_instalacion_fk', () => {
  const ponerPorLaBase = (loteId: string, instalacionId: string) =>
    comoPropietario('update ganaderia.lotes set instalacion_id = $2 where id = $1', [loteId, instalacionId]);

  it('rechaza una instalación de otra finca', async () => {
    const [lote, ajena] = [await e.lote(), await nueva({ localidadId: e.otraFinca })];

    await expect(ponerPorLaBase(lote, ajena)).rejects.toThrow('lotes_instalacion_fk');
  });

  it('rechaza una instalación de otra empresa', async () => {
    const modulos = ['terceros', 'parcelas', 'ganaderia'];
    const vecina = await darDeAltaCuenta(entorno, { nombre: 'Vecina reglas', usuario: 'vecinareglas', modulos });
    const localidadId = await crearLocalidadDePrueba(vecina.propietario, 'VEC-R');
    const creada = await vecina.propietario.post(RUTA, datos({ localidadId }));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    await expect(ponerPorLaBase(await e.lote(), creada.cuerpo.id)).rejects.toThrow('lotes_instalacion_fk');
  });
});

describe('anular un traslado y la instalación', () => {
  it('con animales y una puesta en el destino, regresa sin ella y queda anotada', async () => {
    const lote = await loteConAnimal();
    const traslado = await trasladar(lote);
    expect((await enLista(traslado)).conInstalacion).toBe(false);
    await ponerEn(lote, await nueva({ localidadId: e.otraFinca }));
    expect((await enLista(traslado)).conInstalacion).toBe(true);

    await anular(traslado);

    expect(await ficha(lote)).toMatchObject({ localidadId: e.finca, instalacionId: null, cabezas: 1 });
    expect(await accionesDe(traslado)).toEqual(['quitar', 'anular']);
  });

  it('la lista dice que la tenía aunque en el destino no le pusieran otra', async () => {
    const lote = await e.lote({ instalacionId: await nueva() });
    await e.entrada(lote, { cabezas: 4 });

    const traslado = await trasladar(lote);

    expect((await enLista(traslado)).conInstalacion).toBe(true);
  });

  it('dentro de la misma finca el lote la conserva, también al anular', async () => {
    const id = await nueva();
    const lote = await loteConAnimal({ instalacionId: id });
    const tipoId = await tipoDeParcelaDePrueba(e.propietario);
    const potrero = await e.propietario.post(RUTA_DE_PARCELAS, cuerpoDeParcela({ localidadId: e.finca, tipoId }));
    expect(potrero.estado, JSON.stringify(potrero.cuerpo)).toBe(201);

    const traslado = await trasladar(lote, { localidadDeDestinoId: e.finca, parcelaDeDestinoId: potrero.cuerpo.id });

    expect((await ficha(lote)).instalacionId).toBe(id);
    expect((await enLista(traslado)).conInstalacion).toBe(false);
    await anular(traslado);
    expect((await ficha(lote)).instalacionId).toBe(id);
    expect(await accionesDe(traslado)).toEqual(['anular']);
  });
});
