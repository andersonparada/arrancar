/**
 * CXC-5: cuándo se pregunta si el cheque ya salió de la caja (siempre que el turno del recibo siga abierto, sin
 * comparar montos) y la función `security definer` que lo responde.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { MOVIMIENTOS } from './soporte/escenario-de-caja.js';
import { prepararChequesEnCaja, type ChequesEnCaja } from './soporte/escenario-de-cheques-en-caja.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { CAJAS, P, TURNOS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let c: ChequesEnCaja;

beforeAll(async () => {
  c = await prepararChequesEnCaja(entorno, 'Turno del cheque');
});

async function abrirTurno(cajaId: string): Promise<string> {
  const turno = await c.e.cuenta.propietario.post(TURNOS, { cajaId, fondoInicial: '100.00' });
  expect(turno.estado, JSON.stringify(turno.cuerpo)).toBe(201);
  return turno.cuerpo.id as string;
}

/** Una caja aparte, para que los cheques de otras pruebas no cuenten en ella. */
async function cajaPropia(nombre: string): Promise<{ cajaId: string; turnoId: string }> {
  const caja = await c.e.cuenta.propietario.post(CAJAS, { nombre, localidadId: null, bodegaId: null, activa: true });
  expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(201);
  const cajaId = caja.cuerpo.id as string;
  return { cajaId, turnoId: await abrirTurno(cajaId) };
}

async function chequeEnTurno(turnoId: string, monto: string): Promise<string> {
  const cargo = await c.sembrarCargo(monto, null);
  const [recibo] = await c.pagarConCheque([[cargo, monto]], monto, turnoId);
  return recibo!;
}

async function trasladarCheques(turnoId: string, monto: string) {
  const traslado = await c.e.cuenta.propietario.post(MOVIMIENTOS, {
    turnoId,
    tipo: 'traslado',
    medioId: c.e.medios.cheque,
    monto,
    descripcion: 'Cheques que salen de la caja',
  });
  expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
}

const resumenDe = async (turnoId: string) => (await c.e.cuenta.propietario.get(`${TURNOS}/${turnoId}/resumen`)).cuerpo;

const pregunta = async (cobroId: string) =>
  (await c.e.cuenta.propietario.get(`/api/${P}/cobros/${cobroId}/rechazo`)).cuerpo.preguntaPorLaCaja;

describe('la pregunta no compara montos', () => {
  it('con el traslado de ese monto ya registrado sigue preguntando, y «Sí» no toca el turno', async () => {
    const { turnoId } = await cajaPropia('Caja del traslado');
    const recibo = await chequeEnTurno(turnoId, '70.00');
    await trasladarCheques(turnoId, '70.00');
    const cuerpo = { sinDebitoEnElBanco: true };

    expect(await pregunta(recibo)).toEqual({ responsable: expect.any(String) });
    const conNo = await c.rechazar(recibo, { ...cuerpo, yaSalioDeLaCaja: false });
    expect(conNo.cuerpo.error.codigo).toBe('cheque_sigue_en_la_caja');
    const antes = await resumenDe(turnoId);
    const conSi = await c.rechazar(recibo, { ...cuerpo, yaSalioDeLaCaja: true });

    expect(conSi.estado, JSON.stringify(conSi.cuerpo)).toBe(200);
    expect(await resumenDe(turnoId)).toEqual(antes);
  });

  it('si desde el turno abierto sale un cheque de un turno anterior, pregunta por el que sigue en la gaveta', async () => {
    const { cajaId, turnoId: anterior } = await cajaPropia('Caja de dos turnos');
    await chequeEnTurno(anterior, '40.00');
    await c.cerrarTurno(anterior);
    const turnoId = await abrirTurno(cajaId);
    const enLaGaveta = await chequeEnTurno(turnoId, '40.00');
    await trasladarCheques(turnoId, '40.00');

    expect(await pregunta(enLaGaveta)).toEqual({ responsable: expect.any(String) });
  });
});

describe('la función del turno con el cheque', () => {
  const FUNCION = 'cuentas_por_cobrar.turno_con_el_cheque';
  const consulta = (cobroId: string) => ({
    sql: `select responsable from ${FUNCION}(array[$1::uuid])`,
    parametros: [cobroId],
  });

  it('solo responde en la empresa del cobro: ni otra de la cuenta ni otra cuenta', async () => {
    const { turnoId } = await cajaPropia('Caja de otra empresa');
    const recibo = await chequeEnTurno(turnoId, '15.00');
    const { cuentaId, empresaId, propietario } = c.e.cuenta;
    const hermana = await propietario.post('/api/empresas', { nombre: 'Hermana de los cheques' });
    expect(hermana.estado, JSON.stringify(hermana.cuerpo)).toBe(201);
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena a los cheques',
      usuario: 'propietarioajenocheques',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
      ajena.empresaId,
    ]);

    expect(await comoAplicacion({ cuentaId, empresaId }, consulta(recibo))).toHaveLength(1);
    const deLaHermana = { cuentaId, empresaId: hermana.cuerpo.id as string };
    expect(await comoAplicacion(deLaHermana, consulta(recibo))).toEqual([]);
    expect(await comoAplicacion(ajena, consulta(recibo))).toEqual([]);
    const pedir = (id: string) => ajena.propietario.get(`/api/${P}/cobros/${id}/rechazo`);
    const [delAjeno, inexistente] = [await pedir(recibo), await pedir(randomUUID())];
    expect(delAjeno.estado).toBe(404);
    expect(delAjeno.cuerpo).toEqual(inexistente.cuerpo);
  });

  it('corre como el dueño con ajustes fijos y solo la ejecuta la aplicación', async () => {
    const [fila] = await comoPropietario(
      `select has_function_privilege('public', p.oid, 'execute') as publico,
              has_function_privilege('arrancar_app', p.oid, 'execute') as app,
              p.prosecdef as definer, p.proconfig as ajustes
         from pg_proc p where p.oid = $1::regprocedure`,
      [`${FUNCION}(uuid[])`],
    );

    expect(fila).toEqual({
      publico: false,
      app: true,
      definer: true,
      ajustes: ['search_path=pg_catalog, pg_temp', 'row_security=off'],
    });
  });
});
