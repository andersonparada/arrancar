import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/ganaderia/bajas';
const LOTES = '/api/ganaderia/lotes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let contador = 0;

const nuevoLote = async (): Promise<string> => {
  const creado = await cuenta.propietario.post(LOTES, {
    codigo: `SL-${++contador}`,
    nombre: `Lote de salidas ${contador}`,
    localidadId: finca,
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-01-15',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
};

const animalEnLote = async (loteId: string): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `SL${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
    loteId,
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const loteDelAnimal = async (id: string) =>
  (
    await comoPropietario<{ loteId: string | null }>(
      'select lote_id as "loteId" from ganaderia.animales where id = $1',
      [id],
    )
  )[0]?.loteId;

const darDeBaja = (animalId: string, fecha: string) =>
  cuenta.propietario.post(BAJAS, { animalId, fecha, tipo: 'muerte', causa: 'enfermedad' });

const anular = (bajaId: string) =>
  cuenta.propietario.post(`${BAJAS}/${bajaId}/anulacion`, { motivo: 'Fue un error de captura' });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Salidas con lote',
    usuario: 'propietariosalidaslote',
    modulos: ['terceros', 'parcelas', 'ganaderia'],
  });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'SLO-1');
});

describe('anular una baja y el lote del animal', () => {
  it('si el lote sigue abierto, el animal vuelve a él', async () => {
    const lote = await nuevoLote();
    const animal = await animalEnLote(lote);
    const baja = (await darDeBaja(animal, '2026-03-01')).cuerpo.baja.id as string;

    await anular(baja);

    expect(await loteDelAnimal(animal)).toBe(lote);
  });

  it('si el lote se cerró después de la baja, el animal vuelve sin lote', async () => {
    const lote = await nuevoLote();
    const animal = await animalEnLote(lote);
    const baja = (await darDeBaja(animal, '2026-03-01')).cuerpo.baja.id as string;
    const cierre = await cuenta.propietario.post(`${LOTES}/${lote}/cierre`, { fecha: '2026-03-10' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);

    const anulada = await anular(baja);

    expect(anulada.estado).toBe(200);
    expect(await loteDelAnimal(animal)).toBeNull();
    const abiertas = await comoPropietario(
      'select 1 from ganaderia.animales_en_lotes where animal_id = $1 and hasta is null',
      [animal],
    );
    expect(abiertas).toHaveLength(0);
  });

  it('rechaza una baja fechada antes del día en que el animal salió del lote y no lo devuelve al anular otra', async () => {
    const lote = await nuevoLote();
    const animal = await animalEnLote(lote);
    const salida = await cuenta.propietario.post(`${LOTES}/${lote}/animales/salidas`, {
      animalIds: [animal],
      fecha: '2026-03-05',
    });
    expect(salida.estado).toBe(200);

    const antes = await darDeBaja(animal, '2026-03-04');
    const despues = await darDeBaja(animal, '2026-03-05');
    await anular(despues.cuerpo.baja.id as string);

    expect(antes.estado).toBeGreaterThanOrEqual(400);
    expect(await loteDelAnimal(animal)).toBeNull();
  });
});
