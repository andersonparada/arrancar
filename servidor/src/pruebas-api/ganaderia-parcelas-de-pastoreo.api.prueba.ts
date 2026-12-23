/** Contra PostgreSQL: qué parcelas cuentan como «de pastoreo» (MOD-VIS-2). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/potreros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; tipoId: string };
let contador = 0;

const nuevaParcela = async () => {
  const n = ++contador;
  const cuerpo = cuerpoDeParcela(base, { codigo: `PP-${n}`, nombre: `Parcela ${n}` });
  const creada = await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpo);
  expect(creada.estado).toBe(201);
  return creada.cuerpo.id as string;
};

const abrirUso = async (parcelaId: string, cuerpo: Record<string, unknown>) =>
  expect((await cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${parcelaId}/usos`, cuerpo)).estado).toBe(201);

const guardarPotrero = async (parcelaId: string, cambios: Record<string, unknown> = {}) => {
  const vacio = { tipoDePasto: null, fuenteDeAgua: null, capacidadUa: null, diasDeDescanso: null, observaciones: null };
  expect((await cuenta.propietario.put(`${RUTA}/${parcelaId}`, { ...vacio, ...cambios })).estado).toBe(200);
};

const esDePastoreo = async (parcelaId: string) =>
  (await cuenta.propietario.get(`${RUTA}/${parcelaId}`)).cuerpo.dePastoreo as boolean;

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pastoreo', usuario: 'propietariopastoreo', modulos });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'PAS-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
});

describe('parcelas de pastoreo', () => {
  it('lo son por un uso vigente de pastoreo, no por uno cerrado ni por otro uso', async () => {
    const [vigente, cerrado, deCultivo, sinNada] = [
      await nuevaParcela(),
      await nuevaParcela(),
      await nuevaParcela(),
      await nuevaParcela(),
    ];
    await abrirUso(vigente, { uso: 'pastoreo', desde: '2026-01-01' });
    await abrirUso(cerrado, { uso: 'pastoreo', desde: '2026-01-01', hasta: '2026-02-01' });
    await abrirUso(deCultivo, { uso: 'cultivo_anual', desde: '2026-01-01' });

    const marcas = await Promise.all([vigente, cerrado, deCultivo, sinNada].map(esDePastoreo));

    expect(marcas).toEqual([true, false, false, false]);
  });

  it('lo son por tener animales o algún dato de potrero escrito', async () => {
    const [conAnimales, conDatos, enBlanco] = [await nuevaParcela(), await nuevaParcela(), await nuevaParcela()];
    const animal = { arete: 'PP-1', especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' };
    const alta = { fechaDeNacimiento: '2022-03-01', fechaDeAlta: '2026-09-01', localidadId: base.localidadId };
    const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
      ...animal,
      ...alta,
      parcelaId: conAnimales,
    });
    await guardarPotrero(conDatos, { diasDeDescanso: 30 });
    await guardarPotrero(enBlanco);

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(await Promise.all([conAnimales, conDatos, enBlanco].map(esDePastoreo))).toEqual([true, true, false]);
  });
});
