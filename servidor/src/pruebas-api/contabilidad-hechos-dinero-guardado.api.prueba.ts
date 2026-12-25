/**
 * VCJ-12 corta: el depósito, las salidas y los ajustes del dinero guardado asientan su partida; lo del dueño va según
 * el tipo de persona y lo anulado deja la contraria.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import {
  contado,
  DEPOSITOS,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const CONTEOS = `/api/${P}/conteos-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let cuentaBancariaId: string;
type Rol =
  | 'valores_por_depositar'
  | 'cuenta_bancaria'
  | 'faltantes_de_caja'
  | 'gastos_del_dinero_guardado'
  | 'retiros_del_propietario'
  | 'aportes_del_propietario'
  | 'salidas_por_clasificar'
  | 'puente_de_apertura';
let cuentas: Record<Rol, string>;

const saldo = (rol: Rol) => saldoDeLaCuenta(cuentas[rol]);

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const salida = (efectivo: string, cambios: Record<string, unknown>) =>
  bien(e.dueno.post(SALIDAS, { entregadoA: 'Ana', motivo: 'Se necesitaba', efectivo, ...cambios }));

async function ajustado(efectivo: string, tipo: string): Promise<string> {
  const conteo = await bien(e.dueno.post(CONTEOS, { efectivo }));
  const ajuste = await bien(e.dueno.post(`${CONTEOS}/${conteo.id}/ajustes`, { tipo, motivo: 'Conteo' }));
  return (ajuste.ajustes?.[0]?.id ?? ajuste.id) as string;
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'GuardadoContable',
    modulos: ['terceros', 'libro-de-compras', 'cuentas-por-cobrar', 'bancos', 'contabilidad'],
    desde: '2026-12-02',
  });
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de la finca');
  cuentas = await iniciarContabilidadDeVentas<Rol>(e.cuenta, [
    ['valores_por_depositar', null],
    ['cuenta_bancaria', cuentaBancariaId],
    ['faltantes_de_caja', null],
    ['gastos_del_dinero_guardado', null],
    ['retiros_del_propietario', null],
    ['aportes_del_propietario', null],
    ['salidas_por_clasificar', null],
    ['puente_de_apertura', null],
  ]);
  await viajarA('2026-12-03', [e.dueno]);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('el dinero guardado en la contabilidad', () => {
  it('el saldo inicial entra contra la puente y el depósito pasa al banco, con su faltante', async () => {
    await ajustado('500.00', 'saldo_inicial');
    await contado(e, 1000);
    await bien(
      e.dueno.post(DEPOSITOS, {
        ...{ cuentaBancariaId, cobroIds: [], montoSinRecibo: '600.00', montoDepositado: '595.00' },
        motivoDeDiferencia: 'Faltó',
      }),
    );

    expect(await saldo('puente_de_apertura')).toBe(-50_000);
    expect(await saldo('cuenta_bancaria')).toBe(59_500);
    expect(await saldo('faltantes_de_caja')).toBe(500);
    // Clientes e ingresos no se enlazan aquí: en la cuenta del dinero guardado solo cuentan el conteo y el depósito.
    expect(await saldo('valores_por_depositar')).toBe(50_000 - 60_000);
  });

  it('el gasto, lo del dueño y «otra cosa» salen a sus cuentas; anular devuelve y reprocesar no repite', async () => {
    const [concepto] = (await bien(e.dueno.get(`${SALIDAS}/conceptos`))) as { id: string }[];
    await configurarEmpresa(e.cuenta, { tipoDePersona: 'individual' });
    await salida('100.00', { destino: 'gasto', conceptoId: concepto!.id, tipoDeComprobante: 'ninguno' });
    const delDueno = await salida('200.00', { destino: 'dueno' });
    await salida('50.00', { destino: 'otro' });
    expect(await saldo('retiros_del_propietario')).toBe(20_000);

    await bien(e.dueno.post(`${SALIDAS}/${delDueno.id}/anular`, { motivo: 'Error' }));
    await bien(e.dueno.post(`${RUTA_DE_HECHOS}/reprocesar`, {}));

    expect(await saldo('gastos_del_dinero_guardado')).toBe(10_000);
    expect(await saldo('retiros_del_propietario')).toBe(0);
    expect(await saldo('salidas_por_clasificar')).toBe(5_000);
  });

  it('lo que puso el dueño es un aporte y nunca un ingreso', async () => {
    const antes = await saldo('valores_por_depositar');
    const reporte = await bien(
      e.dueno.get(`/api/${P}/reportes/cobrado-sin-caja-ni-banco?desde=2026-12-03&hasta=2026-12-03`),
    );
    const guardado = Number(reporte.dineroGuardado.saldoFinal.efectivo);

    await ajustado((guardado + 75).toFixed(2), 'dinero_del_dueno');

    expect(await saldo('aportes_del_propietario')).toBe(-7_500);
    expect(await saldo('valores_por_depositar')).toBe(antes + 7_500);
  });
});
