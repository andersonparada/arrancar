/**
 * CT-FI, caso 11 con la consulta real de Cuentas por liquidar: de una compra anterior al inicio de la empresa ya
 * asignada a un anticipo, la apertura lleva lo asignado y su partida lo cancela; el anticipo queda con lo que falta por
 * justificar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { EscenarioDeGastos } from './soporte/cuentas-por-liquidar-gastos.js';
import { MODULOS_CON_CUENTAS_POR_LIQUIDAR } from './soporte/cuentas-por-liquidar-anticipos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const EMISION = haceDias(30);
const INICIO = haceDias(10);
const ANTES_DEL_INICIO = haceDias(11);

const entorno = usarEntornoApi();
let e: EscenarioDeGastos;
const cuentas = {} as Record<'sinAsignar' | 'anticipos', string>;

const esperar = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const cuadratura = async (corte: string) =>
  esperar(await e.propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));

const diferenciaDe = async (corte: string, cuentaId: string) =>
  (await cuadratura(corte)).diferencias.find((d: { cuentaId: string }) => d.cuentaId === cuentaId);

async function crearCuentas(): Promise<void> {
  const cliente = e.propietario();
  const libro = { cuenta: e.anticipos.cuenta } as Parameters<typeof enlazarRol>[0];
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(cliente, { codigo, nombre: `Cuenta de ${rol}` });
    await enlazarRol(libro, { rol, llave, cuentaId });
    return cuentaId;
  };
  await enlazar('cuenta_bancaria', '1.4', e.anticipos.cuentaBancariaId);
  cuentas.anticipos = await enlazar('anticipos_por_liquidar', '1.5');
  cuentas.sinAsignar = await enlazar('documentos_por_asignar', '1.6');
  await enlazar('puente_de_apertura', '1.7');
}

beforeAll(async () => {
  e = await EscenarioDeGastos.preparar(entorno, 'ctfiliquidar', [...MODULOS_CON_CUENTAS_POR_LIQUIDAR, 'contabilidad']);
  const { cuenta, conceptoDeGastoId } = e.anticipos;
  await fijarElInicioDeLaEmpresa(cuenta, haceDias(60));
  const beneficiario = await e.anticipos.tercero('Ana', 'Morales');
  const anticipo = await e.anticipos.entregar(e.anticipos.conCheque(beneficiario, '2000.00', { fecha: haceDias(40) }));
  const registrado = await e.registrar({ fechaEmision: EMISION, referenciaDeDestino: anticipo.id });
  esperar(registrado, 201);
  await fijarElInicioDeLaEmpresa(cuenta, INICIO);
  await iniciarContabilidad({ cuenta, conceptoId: conceptoDeGastoId } as never, INICIO);
  await crearCuentas();
  esperar(await e.propietario().post(`/api/empresas/${cuenta.empresaId}/carga-inicial/cerrar`, { motivo: 'Lista' }));
  esperar(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
});

describe('una compra anterior al inicio ya asignada a un anticipo', () => {
  it('antes del inicio, la apertura y Cuentas por liquidar llevan lo asignado como saldo deudor', async () => {
    const [fila] = await comoPropietario<{ saldo: string }>(
      `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
         from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where l.cuenta_id = $1 and p.tipo = 'apertura' and p.estado = 'contabilizada'`,
      [cuentas.sinAsignar],
    );

    expect(Number(fila!.saldo)).toBe(112_000);
    expect(await diferenciaDe(ANTES_DEL_INICIO, cuentas.sinAsignar)).toMatchObject({ auxiliares: '1120.00' });
  });

  it('con la partida de la compra queda en cero y el anticipo con lo que falta por justificar', async () => {
    expect(await saldoDeLaCuenta(cuentas.sinAsignar)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.anticipos)).toBe(88_000);
    expect(await diferenciaDe(HOY, cuentas.sinAsignar)).toBeUndefined();
    expect(await diferenciaDe(HOY, cuentas.anticipos)).toBeUndefined();
  });
});
