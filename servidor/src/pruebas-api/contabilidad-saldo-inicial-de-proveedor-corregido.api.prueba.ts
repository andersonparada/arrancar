/**
 * CT-ORI-r1, Cuentas por pagar: corregir o eliminar un saldo inicial exige reabrir la carga; al cerrarla la apertura se
 * arma con lo corregido, sin partida contraria ni error. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararEscenario, type EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const RUTA = '/api/cuentas-por-pagar/saldos-iniciales';
const entorno = usarEntornoApi();
let e: EscenarioDeDocumentos;
let proveedores: string;
let saldoId: string;

const propietario = () => e.cuenta.propietario;
const exigir = (respuesta: { estado: number; cuerpo: any }): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};
const carga = async (accion: 'cerrar' | 'reabrir') => {
  const ruta = `/api/empresas/${e.cuenta.empresaId}/carga-inicial/${accion}`;
  exigir(await propietario().post(ruta, { motivo: 'Corregir' }));
  exigir(await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
};
const saldoInicial = (monto: string) => ({
  ...{ proveedorId: e.proveedorId, tipo: 'factura', serie: 'A', numero: '90', fechaEmision: '2025-12-20' },
  ...{ vencimiento: '2026-01-20', total: monto, retenciones: '0.00', retencionesPorPracticar: '0.00' },
  ...{ saldoPendiente: monto, referencia: null, tieneActivoFijo: false },
});
const conError = async () => exigir(await propietario().get(`${RUTA_DE_HECHOS}?estado=con_error`)).elementos;

async function enlazar(rol: string, codigo: string): Promise<void> {
  const cuentaId = await crearCuentaDeDetalle(propietario(), { codigo, nombre: `Cuenta ${codigo}` });
  await enlazarRol(e, { rol, llave: null, cuentaId });
}

beforeAll(async () => {
  e = await prepararEscenario(entorno, 'saldocorregido', [...MODULOS_DE_CUENTAS_POR_PAGAR, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  saldoId = exigir(await propietario().post(RUTA, saldoInicial('11200.00'))).id;
  exigir(await propietario().post(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/cerrar`, { motivo: 'Lista' }));
  ({ proveedores } = await iniciarContabilidad(e, '2026-02-01', 'posterior'));
  await enlazar('puente_de_apertura', '1.5');
  await enlazar('apertura_por_regularizar', '1.6');
  exigir(await propietario().post('/api/contabilidad/inicio/aperturas', {}));
});

describe('un saldo inicial de proveedor con la contabilidad armada', () => {
  it('con la carga cerrada no se corrige ni se elimina', async () => {
    expect((await propietario().put(`${RUTA}/${saldoId}`, saldoInicial('10000.00'))).estado).toBe(422);
    expect((await propietario().delete(`${RUTA}/${saldoId}`, { motivo: 'Error' })).estado).toBe(422);
    expect(await saldoDeLaCuenta(proveedores)).toBe(-1_120_000);
  });

  it('corregido con la carga reabierta, la apertura trae el monto nuevo', async () => {
    await carga('reabrir');
    exigir(await propietario().put(`${RUTA}/${saldoId}`, saldoInicial('10000.00')));
    await carga('cerrar');

    expect(await saldoDeLaCuenta(proveedores)).toBe(-1_000_000);
    expect(await conError()).toEqual([]);
  });

  it('eliminado, la apertura ya no lo trae', async () => {
    await carga('reabrir');
    exigir(await propietario().delete(`${RUTA}/${saldoId}`, { motivo: 'No se debe' }));
    await carga('cerrar');

    expect(await saldoDeLaCuenta(proveedores)).toBe(0);
    expect(await conError()).toEqual([]);
  });
});
