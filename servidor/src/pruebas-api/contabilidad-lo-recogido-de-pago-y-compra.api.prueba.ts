/**
 * CT-ORI-h2: una compra pagada con cheque antes del inicio, con la apertura armada, y después anulados el pago y la
 * compra: Proveedores y el banco quedan como los dicen sus módulos, hoy y al armar otra vez, en todos los meses.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
} from './soporte/contabilidad-de-modulos.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const EMPRESA_DESDE = haceDias(60);
const INICIO = haceDias(30);

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let pagoId: string;
let compraId: string;
let contrasenaId: string;

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial${parte}`;
const reprocesar = async () => exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
const diferencias = () => diferenciasDeCadaMes(e.propietario(), INICIO);
/** Las de hoy: en los meses intermedios, lo que Bancos olvida se ve hasta armar otra vez. */
const deHoy = async () => (await diferencias()).filter((una) => una.startsWith(HOY));

async function comprarYPagar(): Promise<void> {
  const proveedor = await e.mundo.unProveedor();
  compraId = await e.mundo.documentos.registrar({
    proveedorId: proveedor.proveedorId,
    nitEmisor: proveedor.nitEmisor,
    fechaEmision: haceDias(45),
    lineas: [{ conceptoId: e.mundo.escenario.conceptoId, total: '1120.00' }],
  });
  const cargo = await e.autorizar((await e.mundo.documentos.fila(compraId))!.id);
  contrasenaId = await e.contrasena(proveedor, [cargo]);
  const cheque = e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], { fecha: haceDias(40) });
  pagoId = exigir(await e.pagar(cheque), 201).id;
}

async function enlazarCuentas(): Promise<void> {
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(e.propietario(), { codigo, nombre: `Cuenta ${codigo}` });
    await enlazarRol(e.mundo.escenario, { rol, llave, cuentaId });
  };
  await enlazar('cuenta_bancaria', '1.4', e.cuentaBancariaId);
  await enlazar('puente_de_apertura', '1.6');
  await enlazar('apertura_por_regularizar', '1.7');
}

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({
    entorno,
    usuario: 'recogidopagocompra',
    fiscal: {},
    modulos: [...MODULOS_DE_CUENTAS_POR_PAGAR, 'contabilidad'],
  });
  await fijarElInicioDeLaEmpresa(e.mundo.escenario.cuenta, EMPRESA_DESDE);
  await comprarYPagar();
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  await iniciarContabilidad(e.mundo.escenario, INICIO, 'posterior');
  await enlazarCuentas();
  exigir(await e.propietario().post('/api/contabilidad/inicio/aperturas', {}));
  await reprocesar();
});

describe('anular el pago y la compra que recogió la apertura', () => {
  it('Proveedores y el banco quedan como antes de anular, hoy y después de armar otra vez', async () => {
    const antes = await deHoy();

    exigir(await e.propietario().post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: 'Cheque mal hecho' }));
    const contrasena = `/api/cuentas-por-pagar/contrasenas/${contrasenaId}/anular`;
    exigir(await e.propietario().post(contrasena, { motivo: 'La compra no era' }));
    const anulacion = { causa: 'error_de_captura', motivo: 'No era' };
    exigir(await e.propietario().post(`${RUTA_DOCUMENTOS}/${compraId}/anular`, anulacion));
    await reprocesar();
    expect(await deHoy()).toEqual(antes);

    exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
    exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista otra vez' }));
    await reprocesar();

    expect(await diferencias()).toEqual(antes);
  });
});
