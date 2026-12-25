/**
 * VCJ-12 corta: el primer mes de la finca, de la apertura al cierre. Cada saldo se compara con el cálculo a mano.
 *
 * Caja (dinero guardado y caja de planilla): 500 de saldo inicial + 400 de abono + 300 de anticipo + 2,000 de contado
 * - la planilla - 10 de faltante + 200 de cobro - 600 de depósito - 100 de gasto = 2,690 - la planilla.
 * Clientes: 1,000 de apertura - 400 de abono + 800 de venta al crédito - 300 aplicados - 200 cobrados = 900.
 * Anticipos: 300 recibidos - 300 aplicados = 0. Ventas: 2,000 + 800 = 2,800.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import {
  COBROS,
  contado,
  DEPOSITOS,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { RUTA_DE_SALDOS_DE_CLIENTES, solicitudDeSaldo } from './soporte/escenario-de-saldos-de-clientes.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const INICIO = '2026-03-01';
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let c: ContabilidadDePlanilla;
let cargoInicial: string;
let puenteAlEmpezar: number;
type Cuenta = 'caja' | 'clientes' | 'anticipos' | 'puente' | 'ventas' | 'gastos' | 'faltantes' | 'banco';
const cuentas = {} as Record<Cuenta, string>;

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const saldo = (cuenta: Cuenta) => saldoDeLaCuenta(cuentas[cuenta]);
const carga = () => `/api/empresas/${e.cuenta.empresaId}/carga-inicial`;
const cerrarLaCarga = () => bien(e.dueno.post(`${carga()}/cerrar`, { motivo: 'Saldos revisados' }));

async function crearCuentas(): Promise<void> {
  const propietario = e.cuenta.propietario;
  await bien(
    propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '3', nombre: 'Otras de balance', tipo: 'balance', naturaleza: 'deudora', esDeDetalle: false },
    }),
  );
  const nueva = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados });
  Object.assign(cuentas, {
    ...{ banco: c.cuentas.banco, caja: await nueva('1.8', 'Caja'), clientes: await nueva('3.1', 'Clientes') },
    ...{ anticipos: await nueva('3.2', 'Anticipos de clientes'), puente: await nueva('3.3', 'Puente de apertura') },
    ventas: await crearCuentaDeDetalle(propietario, {
      ...{ codigo: '2.2', nombre: 'Ventas', resultados: true, naturaleza: 'acreedora' },
    }),
    ...{ gastos: await nueva('2.3', 'Gastos de la finca', true), faltantes: await nueva('2.4', 'Faltantes', true) },
  });
}

async function enlazarLoDeVentas(): Promise<void> {
  const enlaces = [
    ['valores_por_depositar', 'caja'],
    ['caja_general_de_planilla', 'caja'],
    ['clientes', 'clientes'],
    ['anticipos_de_clientes', 'anticipos'],
    ['puente_de_apertura', 'puente'],
    ['ingresos_por_ventas', 'ventas'],
    ['gastos_del_dinero_guardado', 'gastos'],
    ['faltantes_de_caja', 'faltantes'],
  ] as const;
  for (const [rol, cuenta] of enlaces) await c.enlazar(rol, null, cuentas[cuenta]);
}

const cobrar = (monto: string, cargoId?: string) =>
  bien(
    e.dueno.post(COBROS, {
      ...{ clienteId: e.clienteId, forma: 'directo', medio: 'efectivo', monto },
      ...{ claseDelSaldoAFavor: 'pago_de_control' },
      ...(cargoId ? { aplicaciones: [{ cargoId, monto }] } : { anticipo: { naturaleza: 'bien' } }),
    }),
  );

async function ventaAlCredito(monto: number): Promise<string> {
  await bien(
    e.dueno.post(
      VENTAS,
      ventaDe(e, {
        ...{ cajaId: e.cajaDirectaId, clienteId: e.clienteId, pagos: [], condicion: 'credito' },
        lineas: [{ productoId: e.productos.corte, cantidad: String(monto / 50) }],
      }),
    ),
  );
  const [cargo] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where cliente_id = $1 and total = $2',
    [e.clienteId, monto.toFixed(2)],
  );
  return cargo!.id;
}

async function ajustarElConteo(efectivo: string, tipo: string): Promise<void> {
  const conteo = await bien(e.dueno.post(`/api/${P}/conteos-de-valores`, { efectivo }));
  await bien(
    e.dueno.post(`/api/${P}/conteos-de-valores/${conteo.id}/ajustes`, {
      ...{ tipo, motivo: 'Corte' },
      ...(tipo === 'faltante' && { destinoDelFaltante: 'perdida' }),
    }),
  );
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'MesDeFinca',
    modulos: ['terceros', 'cuentas-por-cobrar', 'planilla', 'bancos', 'contabilidad'],
    desde: '2026-03-09',
  });
  const escenario = await prepararPlanilla(e.cuenta, { jornalDelPuesto: '300' });
  c = await armarContabilidadDePlanilla(entorno, { cuenta: e.cuenta, escenario }, { nombre: 'Finca', inicio: INICIO });
  // El límite de inicios de sesión no deja entrar a más personas: la que ya autoriza aprueba la planilla.
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, e.autoriza.id, [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar']],
  );
  await crearCuentas();
  await enlazarLoDeVentas();
  const cargado = await bien(
    e.dueno.post(
      RUTA_DE_SALDOS_DE_CLIENTES,
      solicitudDeSaldo(e.clienteId, { fechaEmision: '2026-02-10', total: '1000.00', saldoPendiente: '1000.00' }),
    ),
  );
  cargoInicial = cargado.id as string;
  await cerrarLaCarga();
  puenteAlEmpezar = await saldo('puente');
});

afterAll(() => {
  vi.useRealTimers();
});

describe('el primer mes de la finca', () => {
  it('la apertura trae lo que debían los clientes', async () => {
    expect(await saldo('clientes')).toBe(100_000);
  });

  it('cada operación del mes llega a su cuenta y el cierre cuadra', async () => {
    await ajustarElConteo('500.00', 'saldo_inicial');
    await cobrar('400.00', cargoInicial);
    const anticipo = await cobrar('300.00');
    const cargo = await ventaAlCredito(800);
    await bien(
      e.dueno.post(`${COBROS}/${anticipo.id}/aplicar`, { aplicaciones: [{ cargoId: cargo, monto: '300.00' }] }),
    );
    await contado(e, 2000);

    // Con ventas y cobros ya registrados, la apertura se vuelve a armar sin contarlos otra vez.
    await bien(e.dueno.post(`${carga()}/reabrir`, { motivo: 'Faltaba revisar un saldo' }));
    await cerrarLaCarga();
    expect(await saldo('clientes')).toBe(100_000 - 40_000 + 80_000 - 30_000);

    const { reciboId, netoCentavos } = await planillaAprobada(e.cuenta, {
      ...{ escenario: c.escenario, semana: 0, aprobador: e.autoriza.cliente },
    });
    await bien(
      e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
        ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: 'Caja de la finca', delDineroGuardado: true },
      }),
    );
    const contadoEnCaja = 50_000 + 40_000 + 30_000 + 200_000 - netoCentavos;
    await ajustarElConteo(((contadoEnCaja - 1_000) / 100).toFixed(2), 'faltante');
    await cobrar('200.00', cargo);
    await bien(
      e.dueno.post(DEPOSITOS, {
        ...{ cuentaBancariaId: c.cuentaBancariaId, cobroIds: [], montoSinRecibo: '600.00' },
        montoDepositado: '600.00',
      }),
    );
    const [concepto] = (await bien(e.dueno.get(`/api/${P}/salidas-de-valores/conceptos`))) as { id: string }[];
    await bien(
      e.dueno.post(`/api/${P}/salidas-de-valores`, {
        ...{ destino: 'gasto', conceptoId: concepto!.id, tipoDeComprobante: 'ninguno' },
        ...{ entregadoA: 'Ana', motivo: 'Combustible', efectivo: '100.00' },
      }),
    );

    expect(await saldo('caja')).toBe(269_000 - netoCentavos);
    expect(await saldo('clientes')).toBe(90_000);
    expect(await saldo('anticipos')).toBe(0);
    expect(await saldo('ventas')).toBe(-280_000);
    expect(await saldo('gastos')).toBe(10_000);
    expect(await saldo('faltantes')).toBe(1_000);
    expect(await saldo('puente')).toBe(puenteAlEmpezar - 50_000);

    await viajarA('2026-04-02', [e.dueno]);
    const cuadraturas = await bien(e.dueno.get('/api/contabilidad/reportes/cuadraturas?corte=2026-03-31'));
    expect(cuadraturas.diferencias).toEqual([]);
    // Solo pide motivo la puente: el contador la pasa a capital (no se cierra sola).
    const { hallazgos } = await revisar(e.dueno, 3);
    const piden = hallazgos.filter(({ nivel }: { nivel: string }) => nivel !== 'aviso');
    expect(piden.map(({ codigo }: { codigo: string }) => codigo)).toEqual(['puente_de_apertura_con_saldo']);
    await bien(cerrarMes(e.dueno, 3, { motivo: 'La puente se pasa a capital' }));
  });
});
