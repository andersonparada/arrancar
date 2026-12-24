import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearDescuento, planillaConDias, prestamoDe, recibosDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla } from './planilla-planillas.soporte.js';

/** PL-8f-B: dos planillas aprobadas a la vez no descuentan dos veces el mismo saldo. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let planillas: string[];
let descuentoId: string;

const FUENTE = 'Acuerdo de prueba aprobaciones a la vez';
const borrarLaCifra = () => comoPropietario('delete from planilla.parametros_legales where fuente = $1', [FUENTE]);

beforeAll(async () => {
  await borrarLaCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Aprobaciones a la vez',
    usuario: 'propietarioalavez',
    modulos: ['terceros', 'planilla'],
  });
  // Con un jornal holgado, para que el préstamo quepa en lo que se puede descontar.
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'A la vez',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const prestamo = prestamoDe(escenario, { cuota: '60.00', montoTotal: '100.00' });
  descuentoId = (await crearDescuento(cuenta.propietario, prestamo)).id;
  planillas = [];
  for (const semana of [0, 1]) {
    const id = await planillaConDias(cuenta, { escenario, semana });
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    planillas.push(id);
  }
  // Cada planilla por separado cabe en el saldo (60 y 40 de 70) y las dos juntas no. No toca `actualizado_en`.
  await comoPropietario('update planilla.descuentos_programados set monto_total = 70 where id = $1', [descuentoId]);
});

afterAll(borrarLaCifra);

/** Una transacción del dueño que ya tiene tomado el descuento, para que las dos aprobaciones lleguen a la vez. */
async function descuentoTomado(): Promise<pg.Client> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await conexion.query('begin');
  await conexion.query('select id from planilla.descuentos_programados where id = $1 for update', [descuentoId]);
  return conexion;
}

const aprobar = (id: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });

describe('dos planillas con el mismo descuento', () => {
  it('cada una tomó su cuota al calcular', async () => {
    const lineas = [];
    for (const id of planillas) lineas.push((await recibosDe(cuenta.propietario, id))[0]!.lineas);

    const montos = lineas.map((l) => l.find((linea) => linea.descuentoProgramadoId === descuentoId)?.monto);

    expect(montos).toEqual(['60.00', '40.00']);
  });

  it('las aprobaciones esperan el candado y solo pasa una', async () => {
    const tomado = await descuentoTomado();
    try {
      const aprobando = planillas.map(aprobar);
      const pendiente = Symbol('pendiente');
      const espera = new Promise((resolver) => setTimeout(() => resolver(pendiente), 1500));
      const antesDeSoltar = await Promise.race([...aprobando, espera]);
      await tomado.query('commit');

      expect(antesDeSoltar).toBe(pendiente);
      const respuestas = await Promise.all(aprobando);
      expect(respuestas.map((r) => r.estado).sort(), JSON.stringify(respuestas.map((r) => r.cuerpo))).toEqual([
        200, 422,
      ]);
      const rechazada = respuestas.find((r) => r.estado === 422)!;
      expect(rechazada.cuerpo.error.codigo).toBe('descuento_sobre_el_saldo');
    } finally {
      await tomado.end();
    }
  });
});
