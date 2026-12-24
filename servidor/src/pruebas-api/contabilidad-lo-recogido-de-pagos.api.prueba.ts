/**
 * CT-ORI-h2 con Cuentas por pagar: ligar, desligar, volver a ligar y anular un cheque de apertura con la apertura armada
 * deja Proveedores y el banco cuadrados (V-1, V-4). Las pruebas van en
 * orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import { ligarCheque, posfechado, saldoEnContrasena } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

/** La empresa opera desde antes que su contabilidad: el cheque es posterior a lo primero y anterior a lo segundo. */
const EMPRESA_DESDE = haceDias(60);
const INICIO = haceDias(30);

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
const cuentas = {} as Record<'banco', string>;

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial${parte}`;
const reprocesar = async () => exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));

/** Las diferencias de hoy, sin la cuenta de los pagos (`1.4`), cuyo depósito de preparación no se contabiliza. */
async function diferenciasDeHoy(): Promise<unknown[]> {
  const cuadratura = exigir(await e.propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`));
  return cuadratura.diferencias.filter(({ cuenta }: { cuenta: string }) => !cuenta.startsWith('1.4 '));
}

async function enlazarCuentas(cuentaDelPosfechado: string): Promise<void> {
  const escenario = e.mundo.escenario;
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(e.propietario(), { codigo, nombre: `Cuenta ${codigo}` });
    await enlazarRol(escenario, { rol, llave, cuentaId });
    return cuentaId;
  };
  await enlazar('cuenta_bancaria', '1.4', e.cuentaBancariaId);
  cuentas.banco = await enlazar('cuenta_bancaria', '1.5', cuentaDelPosfechado);
  await enlazar('puente_de_apertura', '1.6');
  await enlazar('apertura_por_regularizar', '1.7');
}

let cheque: { movimientoId: string; cuentaId: string };
let pagoId: string;
let cargo: string;
let proveedor: Awaited<ReturnType<EscenarioDePagos['proveedorConCargo']>>['proveedor'];

const ligar = async (): Promise<string> => {
  const respuesta = await ligarCheque(e, {
    proveedor,
    movimientoId: cheque.movimientoId,
    cargoId: cargo,
    monto: '700.00',
  });
  return exigir(respuesta, 201).id;
};

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({
    entorno,
    usuario: 'recogidopagos',
    fiscal: {},
    modulos: [...MODULOS_DE_CUENTAS_POR_PAGAR, 'contabilidad'],
  });
  await fijarElInicioDeLaEmpresa(e.mundo.escenario.cuenta, EMPRESA_DESDE);
  proveedor = await e.mundo.unProveedor();
  cargo = await saldoEnContrasena(e, proveedor, '700.00');
  cheque = await posfechado(e, { monto: '700.00', beneficiario: 'Proveedor', fecha: haceDias(40) });
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  await iniciarContabilidad(e.mundo.escenario, INICIO, 'posterior');
  await enlazarCuentas(cheque.cuentaId);
  exigir(await e.propietario().post('/api/contabilidad/inicio/aperturas', {}));
  await reprocesar();
});

describe('un cheque de apertura ligado, desligado y vuelto a ligar con la apertura armada', () => {
  it('antes de ligarlo la apertura cuadra', async () => {
    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('ligarlo no vuelve a bajar el banco: el cheque ya estaba en su saldo', async () => {
    const banco = await saldoDeLaCuenta(cuentas.banco);
    pagoId = await ligar();
    await reprocesar();

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco);
    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('desligarlo devuelve la deuda y no devuelve el dinero al banco', async () => {
    const banco = await saldoDeLaCuenta(cuentas.banco);
    exigir(await e.propietario().post(`${RUTA_DE_PAGOS}/${pagoId}/desligar`, { motivo: 'Otra factura' }));
    await reprocesar();

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco);
    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('volver a ligarlo sale contra la transitoria, sin tocar el banco', async () => {
    const banco = await saldoDeLaCuenta(cuentas.banco);
    pagoId = await ligar();
    await reprocesar();

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco);
    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('anularlo devuelve el dinero al banco y la deuda, y armar otra vez cuadra todos los meses', async () => {
    const banco = await saldoDeLaCuenta(cuentas.banco);
    exigir(await e.propietario().post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: 'El cheque se anuló' }));
    await reprocesar();

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco + 70_000);
    expect(await diferenciasDeHoy()).toEqual([]);

    exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
    exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista otra vez' }));
    await reprocesar();

    const porMes = await diferenciasDeCadaMes(e.propietario(), INICIO);
    expect(porMes.filter((una) => !una.includes(' 1.4 '))).toEqual([]);
  });
});
