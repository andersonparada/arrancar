/**
 * CT-FI, casos 8 y 12 con Cuentas por pagar y Bancos reales: de una compra anterior al inicio de la empresa, la apertura
 * lleva lo que ya se le rebajó (el pago) y no su deuda, que la pone su partida; la nota aplicada a otra entra con la
 * suya. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import type { ProveedorDePrueba } from './soporte/cuentas-por-pagar-contrasenas.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  MODULOS_DE_HECHOS,
  RUTA_DE_HECHOS,
} from './soporte/escenario-de-hechos-api.js';

const EMISION = haceDias(30);
const PAGO = haceDias(15);
const INICIO = haceDias(10);
const ANTES_DEL_INICIO = haceDias(11);

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let documentos: DocumentosPorPagarDePrueba;
let proveedores: string;
let banco: string;

const esperar = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const lineas = (total: string) => [{ conceptoId: e.mundo.escenario.conceptoId, total }];

async function facturaDe(proveedor: ProveedorDePrueba): Promise<{ libroId: string; cargoId: string }> {
  const { proveedorId, nitEmisor } = proveedor;
  const libroId = await documentos.registrar({ proveedorId, nitEmisor, lineas: lineas('896.00') });
  return { libroId, cargoId: (await documentos.fila(libroId))!.id };
}

/** Lo que la apertura de Cuentas por pagar lleva a Proveedores (Debe menos Haber), en centavos. */
async function aperturaDeProveedores(): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.tipo = 'apertura' and p.estado = 'contabilizada'`,
    [proveedores],
  );
  return Number(fila!.saldo);
}

const diferenciaDe = async (corte: string, cuentaId: string) =>
  esperar(await e.propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`)).diferencias.find(
    (d: { cuentaId: string }) => d.cuentaId === cuentaId,
  );

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({
    entorno,
    usuario: 'ctfipagada',
    fiscal: { agenteDeRetencionIva: 'contribuyente_especial', esAgenteDeRetencionIsr: true },
    modulos: MODULOS_DE_HECHOS,
  });
  const { cuenta } = e.mundo.escenario;
  const motivo = { motivo: 'Fecha' };
  esperar(await e.propietario().delete(`/api/bancos/saldos-iniciales/${e.cuentaBancariaId}`, motivo), 204);
  await fijarElInicioDeLaEmpresa(cuenta, haceDias(60));
  documentos = new DocumentosPorPagarDePrueba(e.mundo.escenario, EMISION);

  const pagado = await e.mundo.unProveedor();
  const { cargoId } = await facturaDe(pagado);
  await e.autorizar(cargoId);
  await e.contrasena(pagado, [cargoId]);
  const cheque = e.cheque(pagado.proveedorId, [{ cargoId, monto: '896.00' }], { fecha: PAGO });
  esperar(await e.pagar(cheque), 201);

  const conNota = await e.mundo.unProveedor();
  const { libroId } = await facturaDe(conNota);
  await documentos.registrarNota('NCRE', libroId, {
    ...{ proveedorId: conNota.proveedorId, nitEmisor: conNota.nitEmisor },
    total: '112.00',
  });

  await fijarElInicioDeLaEmpresa(cuenta, INICIO);
  await iniciarContabilidad(e.mundo.escenario, INICIO);
  const cliente = e.propietario();
  proveedores = (
    await comoPropietario<{ cuenta_id: string }>(
      `select cuenta_id from contabilidad.enlaces where empresa_id = $1 and rol = 'proveedores'`,
      [cuenta.empresaId],
    )
  )[0]!.cuenta_id;
  banco = await crearCuentaDeDetalle(cliente, { codigo: '1.4', nombre: 'Banco' });
  await enlazarRol(e.mundo.escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: banco });
  const puente = await crearCuentaDeDetalle(cliente, { codigo: '1.5', nombre: 'Puente de apertura' });
  await enlazarRol(e.mundo.escenario, { rol: 'puente_de_apertura', llave: null, cuentaId: puente });
  esperar(await cliente.post(`/api/empresas/${cuenta.empresaId}/carga-inicial/cerrar`, { motivo: 'Lista' }));
  esperar(await cliente.post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
});

describe('una compra pagada por banco antes del inicio y otra con su nota de crédito aplicada', () => {
  it('la apertura lleva a Proveedores solo lo pagado, como saldo deudor', async () => {
    expect(await aperturaDeProveedores()).toBe(89_600);
  });

  it('con sus partidas, la pagada queda en cero y la otra debe la factura menos la nota', async () => {
    expect(await saldoDeLaCuenta(proveedores)).toBe(-78_400);
  });

  it('antes del inicio, Cuentas por pagar y Bancos dicen lo mismo que la apertura', async () => {
    expect(await diferenciaDe(ANTES_DEL_INICIO, proveedores)).toMatchObject({ auxiliares: '896.00' });
    expect(await diferenciaDe(ANTES_DEL_INICIO, banco)).toMatchObject({ auxiliares: '-896.00' });
  });

  it('después, Proveedores cuadra y del banco solo salió el pago, que ya traía la apertura', async () => {
    expect(await diferenciaDe(HOY, proveedores)).toBeUndefined();
    expect(await saldoDeLaCuenta(banco)).toBe(-89_600);
  });
});
