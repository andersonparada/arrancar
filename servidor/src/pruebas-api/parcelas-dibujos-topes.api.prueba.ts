import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoDeDibujo } from './soporte/escenario-de-dibujos.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let propietario: pg.Client;
let parcelaId: string;

const dibujos = () => `${RUTA}/${parcelaId}/dibujos`;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con muchos dibujos',
    usuario: 'propietariotopesdibujo',
    modulos: ['terceros', 'parcelas'],
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Insistente',
    usuario: 'propietarioinsistente',
    modulos: ['terceros', 'parcelas'],
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'TOPE-1');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const cuerpo = cuerpoDeParcela({ localidadId, tipoId }, { codigo: 'TOPE', nombre: 'Muy dibujada' });
  parcelaId = (await cuenta.propietario.post(RUTA, cuerpo)).cuerpo.id;
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
});

afterAll(async () => {
  await propietario.end();
});

/** Copias anuladas, sembradas por la base: registrarlas por la API toparía con el límite por minuto. */
const copiarAnulado = (dibujoId: string, copias: number) =>
  propietario.query(
    `insert into parcelas.dibujos
     select (jsonb_populate_record(d, jsonb_build_object('id', gen_random_uuid(),
       'clave_de_idempotencia', gen_random_uuid(), 'en_el_plano', false, 'estado', 'anulado',
       'anulado_en', now(), 'anulado_por', d.creado_por, 'motivo_de_anulacion', 'error'))).*
     from parcelas.dibujos d, generate_series(1, $2::int) where d.id = $1`,
    [dibujoId, copias],
  );

describe('topes de los dibujos de una parcela', () => {
  it('registrar y listar no traen la figura completa ni las esquinas', async () => {
    await cuenta.propietario.post(dibujos(), cuerpoDeDibujo());

    const segundo = await cuenta.propietario.post(dibujos(), cuerpoDeDibujo());
    const lista = await cuenta.propietario.get(dibujos());

    for (const dibujo of [...segundo.cuerpo.dibujos, ...lista.cuerpo.dibujos]) {
      expect(dibujo).not.toHaveProperty('geometria');
      expect(dibujo).not.toHaveProperty('esquinas');
      expect(dibujo.geometriaDelPlano.coordinates[0][0]).toHaveLength(5);
    }
    expect(lista.cuerpo.dibujos.map((d: { enElPlano: boolean }) => d.enElPlano)).toEqual([false, true]);
  });

  it('el dibujo 51 se rechaza contando los anulados; reenviar el 50 sigue respondiendo', async () => {
    const [primero] = (await cuenta.propietario.get(dibujos())).cuerpo.dibujos;
    await copiarAnulado(primero.id, 47);
    const ultimo = cuerpoDeDibujo();

    const cincuenta = await cuenta.propietario.post(dibujos(), ultimo);
    const sobra = await cuenta.propietario.post(dibujos(), cuerpoDeDibujo());
    const repetido = await cuenta.propietario.post(dibujos(), ultimo);

    expect(cincuenta.cuerpo.dibujos).toHaveLength(50);
    expect(sobra.cuerpo.error.codigo).toBe('parcela_con_demasiados_dibujos');
    expect(repetido.estado).toBe(201);
    expect(repetido.cuerpo.dibujos).toHaveLength(50);
  });
});

describe('límites por minuto y usuario', () => {
  const repetir = async (veces: number, pedir: (i: number) => ReturnType<ClienteApi['get']>) => {
    const estados: number[] = [];
    for (let i = 0; i < veces; i++) estados.push((await pedir(i)).estado);
    return estados;
  };

  it('la lista de dibujos', async () => {
    const estados = await repetir(61, () => otraCuenta.propietario.get(dibujos()));

    expect(estados.slice(0, 60)).not.toContain(429);
    expect(estados.at(-1)).toBe(429);
  });

  it('elegir el del plano y anular comparten el tope', async () => {
    const ruta = (i: number) => `/api/parcelas/dibujos/${randomUUID()}/${i % 2 ? 'anular' : 'en-el-plano'}`;

    const estados = await repetir(22, (i) => otraCuenta.propietario.post(ruta(i), { motivo: 'x' }));

    expect(estados.slice(0, 20)).not.toContain(429);
    expect(estados.slice(20)).toEqual([429, 429]);
  });
});
