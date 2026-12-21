import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CLAVES_DE_PARAMETROS } from '../modulos/planilla/dominio/parametros-legales.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba';
let cuenta: CuentaDePrueba;

/** Carga cada cifra con su vigencia, contada desde hoy en Guatemala más `dias`. */
async function cargar(claves: readonly string[], dias: number) {
  for (const clave of claves) {
    await comoPropietario(
      `insert into planilla.parametros_legales (clave, vigente_desde, valor, version, fuente)
       values ($1, (now() at time zone 'America/Guatemala')::date + $2::int, 1, 1, $3)`,
      [clave, dias, FUENTE],
    );
  }
}

/** Esta prueba necesita que la tabla esté vacía: la cuenta de la instalación es de la base de este worker. */
const vaciar = () => comoPropietario('delete from planilla.parametros_legales', []);

/** Las cifras de la semilla, para devolverlas al terminar: las pruebas que corren después en este worker las necesitan. */
let semilla: Record<string, unknown>[] = [];
const guardarLaSemilla = async () => {
  semilla = await comoPropietario<Record<string, unknown>>('select * from planilla.parametros_legales', []);
};
const devolverLaSemilla = async () => {
  await vaciar();
  await comoPropietario(
    `insert into planilla.parametros_legales
     select * from json_populate_recordset(null::planilla.parametros_legales, $1::json)`,
    [JSON.stringify(semilla)],
  );
};

async function cifrasListas(): Promise<boolean> {
  const respuesta = await entorno.soporte.get(`/api/plataforma/cuentas/${cuenta.cuentaId}/estado-de-alta`);
  expect(respuesta.estado).toBe(200);
  const estado = respuesta.cuerpo.instalacion.find((e: { clave: string }) => e.clave === 'planilla.cifras_vigentes');
  return estado.lista;
}

beforeAll(async () => {
  await guardarLaSemilla();
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alta con planilla',
    usuario: 'altaplan',
    modulos: ['terceros', 'planilla'],
  });
});
beforeEach(vaciar);
afterAll(devolverLaSemilla);

describe('la guía de alta: cifras de ley vigentes de Planilla', () => {
  it('sin cifras, o con una sola, no están listas', async () => {
    expect(await cifrasListas()).toBe(false);
    await cargar(CLAVES_DE_PARAMETROS.slice(0, 1), 0);
    expect(await cifrasListas()).toBe(false);
  });

  it('con todas vigentes hoy en Guatemala están listas', async () => {
    await cargar(CLAVES_DE_PARAMETROS, 0);

    expect(await cifrasListas()).toBe(true);
  });

  it('una cifra que empieza mañana (en Guatemala) no cuenta como vigente', async () => {
    await cargar(CLAVES_DE_PARAMETROS.slice(1), 0);
    await cargar(CLAVES_DE_PARAMETROS.slice(0, 1), 1);

    expect(await cifrasListas()).toBe(false);
  });
});
