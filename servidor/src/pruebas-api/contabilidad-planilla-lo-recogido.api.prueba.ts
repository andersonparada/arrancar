/**
 * CT-ORI-p: la empresa opera desde enero y su contabilidad empieza en abril, así que las planillas y los pagos de marzo
 * entran en la apertura. Anularlos pide la partida contraria contra las cuentas que puso el contador, sin tocar el gasto;
 * lo registrado tarde y anulado no deja nada al armar otra vez. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let c: ContabilidadDePlanilla;
let transitoria: string;
let provisiones: string;

const exigir = (respuesta: { estado: number; cuerpo: any }) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

const pedir = async (ruta: string, cuerpo: object = {}) => exigir(await c.cuenta.propietario.post(ruta, cuerpo));

const reprocesar = () => pedir('/api/contabilidad/hechos/reprocesar');

const carga = (accion: string) =>
  pedir(`/api/empresas/${c.cuenta.empresaId}/carga-inicial/${accion}`, { motivo: 'Corregir la apertura' });

async function armarOtraVez() {
  await carga('reabrir');
  await carga('cerrar');
  await reprocesar();
}

async function saldos() {
  return {
    banco: await saldoDeLaCuenta(c.cuentas.banco),
    sueldos: await saldoDeLaCuenta(c.cuentas.sueldos),
    cuotas: await saldoDeLaCuenta(c.cuentas.cuotas),
    gasto: await saldoDeLaCuenta(c.cuentas.gasto),
    provisiones: await saldoDeLaCuenta(provisiones),
    transitoria: await saldoDeLaCuenta(transitoria),
  };
}

async function movido(hacer: () => Promise<unknown>) {
  const antes = await saldos();
  await hacer();
  await reprocesar();
  const despues = await saldos();
  return Object.fromEntries(
    Object.entries(despues).map(([cuenta, saldo]) => [cuenta, saldo - antes[cuenta as keyof typeof antes]]),
  );
}

const sinAsentar = () =>
  consultar(
    `select nombre, estado, error_codigo from contabilidad.hechos
      where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
    [c.cuenta.empresaId],
  );

const nueva = (semana: number) =>
  planillaAprobada(c.cuenta, { escenario: c.escenario, semana, aprobador: c.aprobador });

const pagar = async (reciboId: string, fecha = '2026-03-09'): Promise<string> => {
  const cheques = [{ reciboId, chequeraId: c.chequeraId }];
  const [pago] = await pedir(`${RUTA_DE_PAGOS}/cheques`, { cheques, fecha });
  return pago.id;
};

const anular = (ruta: string) => () => pedir(`${ruta}/anular`, { motivo: 'Se registró por error' });

async function crearLasCuentasDeLaApertura() {
  const raiz = { codigo: '3', nombre: 'Apertura', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  await pedir('/api/contabilidad/cuentas', raiz);
  const enlazada = async (rol: string, codigo: string) => {
    const cuentaId = await crearCuentaDeDetalle(c.cuenta.propietario, { codigo, nombre: rol });
    await c.enlazar(rol, null, cuentaId);
    return cuentaId;
  };
  await enlazada('puente_de_apertura', '3.1');
  await enlazada('caja_general_de_planilla', '3.2');
  transitoria = await enlazada('apertura_por_regularizar', '3.3');
  const [fila] = await consultar<{ id: string }>(
    `select id from contabilidad.cuentas where empresa_id = $1 and codigo = '1.7'`,
    [c.cuenta.empresaId],
  );
  provisiones = fila!.id;
}

let pagoId: string;
let planillaId: string;
let neto: number;
let planillaTardia: string;

beforeAll(async () => {
  c = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Planilla recogida',
    usuario: 'planillarecogida',
    inicio: '2026-04-01',
    inicioDeLaEmpresa: '2026-01-01',
  });
  await crearLasCuentasDeLaApertura();
  const primera = await nueva(0);
  ({ planillaId, netoCentavos: neto } = primera);
  pagoId = await pagar(primera.reciboId);
  await pedir('/api/contabilidad/inicio/aperturas');
  await reprocesar();
}, 120_000);

describe('anular lo de Planilla que recogió la apertura', () => {
  it('un pago: vuelve al banco y a sueldos por pagar', async () => {
    const cambio = await movido(anular(`${RUTA_DE_PAGOS}/${pagoId}`));

    expect(cambio).toMatchObject({ banco: neto, sueldos: -neto, gasto: 0, transitoria: 0 });
    expect(await sinAsentar()).toEqual([]);
  });

  it('la planilla: sale de sueldos y de provisiones contra la transitoria, sin tocar el gasto', async () => {
    const cambio = await movido(anular(`${RUTA_DE_PLANILLAS}/${planillaId}`));

    expect(cambio).toMatchObject({ banco: 0, sueldos: neto, gasto: 0 });
    expect(cambio['provisiones']).toBeGreaterThan(0);
    expect(cambio['transitoria']).toBeLessThan(0);
    expect(await sinAsentar()).toEqual([]);
  });

  it('armar otra vez, dos veces, deja los saldos del banco, sueldos, gasto y provisiones', async () => {
    const antes = await saldos();

    await armarOtraVez();
    const una = await saldos();
    await armarOtraVez();

    const { transitoria: _, ...sinTransitoria } = antes;
    expect(una).toMatchObject(sinTransitoria);
    expect(await saldos()).toEqual(una);
    expect(await sinAsentar()).toEqual([]);
  });

  it('lo registrado tarde y anulado no deja nada al armar otra vez', async () => {
    const tardia = await nueva(1);
    await reprocesar();
    await anular(`${RUTA_DE_PLANILLAS}/${tardia.planillaId}`)();
    await reprocesar();
    const antes = await saldos();

    await armarOtraVez();

    expect(await saldos()).toEqual(antes);
    expect(await sinAsentar()).toEqual([]);
  });

  /** El primer rearme anula su partida: desde ahí el contador la agrega a la suya. Anular y rearmar no la toca. */
  async function saldosAlArmarOtraVez(ruta: string) {
    await anular(ruta)();
    await reprocesar();
    const { transitoria: _, ...antes } = await saldos();
    await armarOtraVez();
    return { antes, despues: await saldos() };
  }

  it('lo registrado tarde que el rearme ya pasó a la partida del contador: el pago sigue con su contraria', async () => {
    const tardia = await nueva(2);
    const pagoTardio = await pagar(tardia.reciboId, '2026-03-23');
    planillaTardia = tardia.planillaId;
    await reprocesar();
    await armarOtraVez();

    const { antes, despues } = await saldosAlArmarOtraVez(`${RUTA_DE_PAGOS}/${pagoTardio}`);

    expect(despues).toMatchObject(antes);
    expect(await sinAsentar()).toEqual([]);
  });

  it('y su planilla, al anularla y armar otra vez, también', async () => {
    const { antes, despues } = await saldosAlArmarOtraVez(`${RUTA_DE_PLANILLAS}/${planillaTardia}`);

    expect(despues).toMatchObject(antes);
    expect(await sinAsentar()).toEqual([]);
  });
});
