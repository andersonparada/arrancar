/**
 * CT-ORI-p: lo de Planilla registrado con la apertura ya armada y anulado con la carga inicial reabierta, antes de que el
 * contador llegue a ponerlo en su partida, no deja nada. Si ya la armó otra vez con eso, lleva su contraria. Las pruebas
 * van en orden y comparten la empresa.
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

const exigir = (respuesta: { estado: number; cuerpo: any }) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

const pedir = async (ruta: string, cuerpo: object = {}) => exigir(await c.cuenta.propietario.post(ruta, cuerpo));

const reprocesar = () => pedir('/api/contabilidad/hechos/reprocesar');

const carga = (accion: string) =>
  pedir(`/api/empresas/${c.cuenta.empresaId}/carga-inicial/${accion}`, { motivo: 'Corregir la apertura' });

async function cerrarYReprocesar() {
  await carga('cerrar');
  await reprocesar();
}

async function armarOtraVez() {
  await carga('reabrir');
  await cerrarYReprocesar();
}

async function anularConLaCargaReabierta(ruta: string) {
  await carga('reabrir');
  await pedir(`${ruta}/anular`, { motivo: 'Se registró por error' });
  await cerrarYReprocesar();
}

async function saldos() {
  return {
    banco: await saldoDeLaCuenta(c.cuentas.banco),
    sueldos: await saldoDeLaCuenta(c.cuentas.sueldos),
    cuotas: await saldoDeLaCuenta(c.cuentas.cuotas),
    gasto: await saldoDeLaCuenta(c.cuentas.gasto),
  };
}

const sinAsentar = () =>
  consultar(
    `select nombre, estado, error_codigo from contabilidad.hechos
      where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
    [c.cuenta.empresaId],
  );

async function registrarTarde(semana: number) {
  const planilla = await planillaAprobada(c.cuenta, { escenario: c.escenario, semana, aprobador: c.aprobador });
  await reprocesar();
  return planilla;
}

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
}

beforeAll(async () => {
  c = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Planilla registrada tarde',
    usuario: 'planillatarde',
    inicio: '2026-04-01',
    inicioDeLaEmpresa: '2026-01-01',
  });
  await crearLasCuentasDeLaApertura();
  // Se arma sin ninguna línea de Planilla: ese armado también cuenta.
  await pedir('/api/contabilidad/inicio/aperturas');
  await reprocesar();
}, 120_000);

describe('lo registrado tarde y anulado con la carga inicial reabierta', () => {
  it('una planilla no deja nada', async () => {
    const antes = await saldos();
    const { planillaId } = await registrarTarde(0);

    await anularConLaCargaReabierta(`${RUTA_DE_PLANILLAS}/${planillaId}`);

    expect(await saldos()).toEqual(antes);
    expect(await saldoDeLaCuenta(transitoria)).toBe(0);
    expect(await sinAsentar()).toEqual([]);
  });

  it('un pago con cheque, que Bancos deja en cero, tampoco', async () => {
    const antes = await saldos();
    const { reciboId } = await registrarTarde(1);
    const cheques = [{ reciboId, chequeraId: c.chequeraId }];
    const [pago] = await pedir(`${RUTA_DE_PAGOS}/cheques`, { cheques, fecha: '2026-03-16' });
    await reprocesar();

    await anularConLaCargaReabierta(`${RUTA_DE_PAGOS}/${pago.id}`);

    expect(await saldos()).toEqual(antes);
    expect(await saldoDeLaCuenta(transitoria)).toBe(0);
    expect(await sinAsentar()).toEqual([]);
  });

  it('la registrada y anulada con la carga reabierta, que nunca tuvo partida, tampoco', async () => {
    const antes = { ...(await saldos()), transitoria: await saldoDeLaCuenta(transitoria) };
    await carga('reabrir');
    const { planillaId } = await registrarTarde(3);
    await pedir(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se registró por error' });

    await cerrarYReprocesar();

    expect({ ...(await saldos()), transitoria: await saldoDeLaCuenta(transitoria) }).toEqual(antes);
    expect(await sinAsentar()).toEqual([]);
  });

  it('la que un armado anterior ya pasó al contador lleva su contraria completa', async () => {
    const { planillaId, netoCentavos } = await registrarTarde(2);
    await armarOtraVez();
    const antes = await saldos();

    await anularConLaCargaReabierta(`${RUTA_DE_PLANILLAS}/${planillaId}`);

    const despues = await saldos();
    expect(despues.sueldos - antes.sueldos).toBe(netoCentavos);
    expect(despues.gasto).toBe(antes.gasto);
    expect(await sinAsentar()).toEqual([]);
  });
});
