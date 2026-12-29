/**
 * CT-ORI-m contra PostgreSQL: un cheque de apertura ligado contra la transitoria y el enlace de esta cambiado. El cierre
 * sigue pidiendo motivo por la cuenta anterior (H9) y al anular, el banco recupera el dinero sin mover la cuenta nueva.
 * Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { ligarCheque, posfechado, saldoEnContrasena } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

/** La empresa opera desde antes que su contabilidad: el cheque es posterior a lo primero y anterior a lo segundo. */
const EMPRESA_DESDE = haceDias(60);
const INICIO = haceDias(30);

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
const cuentas = {} as Record<'banco' | 'transitoria', string>;

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial${parte}`;
const reprocesar = async () => exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));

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
  cuentas.transitoria = await enlazar('apertura_por_regularizar', '1.7');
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
    usuario: 'ligadootracuenta',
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

describe('el enlace de la transitoria cambiado con un cheque ligado contra ella', () => {
  let nueva = '';

  it('lo pendiente en la cuenta anterior sigue pidiendo motivo, con su nombre', async () => {
    const primero = await ligar();
    await reprocesar();
    exigir(await e.propietario().post(`${RUTA_DE_PAGOS}/${primero}/desligar`, { motivo: 'Otra factura' }));
    await reprocesar();
    pagoId = await ligar();
    await reprocesar();
    expect(await saldoDeLaCuenta(cuentas.transitoria)).not.toBe(0);
    nueva = await crearCuentaDeDetalle(e.propietario(), { codigo: '1.8', nombre: 'Transitoria nueva' });
    await enlazarRol(e.mundo.escenario, { rol: 'apertura_por_regularizar', llave: null, cuentaId: nueva });

    const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
    const { hallazgos } = exigir(await e.propietario().post(`${mes}/revision`));

    expect(hallazgos).toContainEqual(
      expect.objectContaining({ nivel: 'pide_motivo', mensaje: expect.stringContaining('1.7 Cuenta 1.7') }),
    );
  });

  it('al anularlo, el banco recupera el dinero y ninguna de las dos transitorias se mueve', async () => {
    const [banco, transitoria] = [await saldoDeLaCuenta(cuentas.banco), await saldoDeLaCuenta(cuentas.transitoria)];

    exigir(await e.propietario().post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: 'El cheque se anuló' }));
    await reprocesar();

    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(banco + 70_000);
    expect(await saldoDeLaCuenta(cuentas.transitoria)).toBe(transitoria);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
  });
});
