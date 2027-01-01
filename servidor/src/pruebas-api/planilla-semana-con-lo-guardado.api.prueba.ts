/**
 * PAGO-EFECTIVO (CXC-DG-D): la semana de la finca llevando Bancos. Se vende papaya con factura, se cobra en efectivo con
 * recibo, se da un anticipo, se aprueba y se paga la planilla de lo guardado, se deposita el resto y se cuenta.
 *
 * Caja (dinero guardado y caja de planilla): 500 que ya había + 11,200 cobrados - 300 de anticipo - la planilla
 * - lo depositado - 4.80 de faltante. Bancos: 50,000 de apertura + el único depósito. Se deposita todo menos 100, para que la
 * planilla siguiente no alcance con lo que queda, tenga o no asuetos la semana.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  estadoDe,
  fijarVariableDePlanilla,
  planillaAprobada,
  type PlanillaAprobada,
} from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { NIT_DEL_CLIENTE, registrarCliente } from './soporte/escenario-de-ventas.js';
import { COBROS, DEPOSITOS, viajarA } from './soporte/escenario-de-dinero-guardado.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import { funciones, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';
import { fijarTopeDeCobroDirecto, P } from './ventas-y-cobros.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const DIA = 86_400_000;
const PRIMER_LUNES = Date.parse('2026-03-02');
/**
 * El lunes que sigue al día real. El reloj de mentira va siempre por delante de la base, que sella con su hora lo que
 * cambia: con un reloj atrasado, el anticipo parecería cambiado después de calcular la planilla.
 */
const SEMANA = Math.floor((Date.now() - PRIMER_LUNES) / (7 * DIA)) + 1;
/** El día `n` desde ese lunes: 4 es el viernes, 7 el lunes siguiente. */
const dia = (n: number) => new Date(PRIMER_LUNES + (7 * SEMANA + n) * DIA).toISOString().slice(0, 10);
/** El fin del mes en que cae la semana del segundo pago, y el primer día en que ya se puede cerrar. */
const FIN_DE_MES = new Date(Date.UTC(Number(dia(14).slice(0, 4)), Number(dia(14).slice(5, 7)), 0))
  .toISOString()
  .slice(0, 10);
const MES_SIGUIENTE = new Date(Date.parse(FIN_DE_MES) + 2 * DIA).toISOString().slice(0, 10);
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar', 'planilla', 'bancos'];

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let c: ContabilidadDePlanilla;
let clienteId: string;
let productoId: string;
let aprobador: ClienteApi;
type Cuenta = 'caja' | 'clientes' | 'ventas' | 'iva' | 'faltantes' | 'puente';
const cuentas = {} as Record<Cuenta, string>;

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const saldo = (cuenta: Cuenta) => saldoDeLaCuenta(cuentas[cuenta]);
const sesiones = () => [e.dueno, aprobador];
const ir = (fecha: string) => viajarA(fecha, sesiones());
const centavos = (texto: string) => Math.round(Number(texto) * 100);

async function crearCuentas(): Promise<void> {
  const { propietario } = e.cuenta;
  await bien(
    propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '3', nombre: 'Ventas y caja', tipo: 'balance', naturaleza: 'deudora', esDeDetalle: false },
    }),
  );
  const nueva = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario, { codigo, nombre });
  Object.assign(cuentas, {
    ...{ caja: await nueva('1.8', 'Caja'), clientes: await nueva('3.1', 'Clientes') },
    ...{ iva: await nueva('3.2', 'IVA débito fiscal'), puente: await nueva('3.3', 'Puente de apertura') },
    ventas: await crearCuentaDeDetalle(propietario, {
      ...{ codigo: '2.2', nombre: 'Ventas', resultados: true, naturaleza: 'acreedora' },
    }),
    faltantes: await crearCuentaDeDetalle(propietario, { codigo: '2.3', nombre: 'Faltantes', resultados: true }),
  });
  const enlaces = [
    ['valores_por_depositar', 'caja'],
    ['caja_general_de_planilla', 'caja'],
    ['clientes', 'clientes'],
    ['ingresos_por_ventas', 'ventas'],
    ['iva_debito_fiscal', 'iva'],
    ['faltantes_de_caja', 'faltantes'],
    ['puente_de_apertura', 'puente'],
  ] as const;
  for (const [rol, cuenta] of enlaces) await c.enlazar(rol, null, cuentas[cuenta]);
}

/** En la finca chica la persona que aprueba también paga: recibe los permisos de pagar y de sacar lo guardado. */
async function dejarPagarAlAprobador(): Promise<void> {
  const { usuario } = (await bien(aprobador.get('/api/sesion'))) as { usuario: { id: string } };
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, usuario.id, [...PERMISOS_DE_PAGOS, 'planilla.pagos.pagar', `${P}.salidas-de-valores.crear`]],
  );
}

async function crearPapaya(): Promise<string> {
  const concepto = await bien(
    e.dueno.post('/api/libro-de-ventas/conceptos-de-ingreso', { nombre: 'Venta de fruta', tipo: 'bien', activo: true }),
  );
  const producto = await bien(
    e.dueno.post(`/api/${P}/productos`, {
      ...{ nombre: 'Papaya', codigo: null, tipo: 'bien_sin_existencia', articuloId: null, descarga: null },
      ...{ precio: '112.00', categoriaDeVenta: null, conceptoDeIngresoId: concepto.id, claseFiscal: 'gravada' },
      ...{ activo: true, componentes: [] },
    }),
  );
  return producto.id as string;
}

/** La factura de cien quintales al crédito y su cobro en efectivo, con recibo; devuelve el recibo. */
async function venderConFactura(localidadId: string, numero: string): Promise<string> {
  const venta = await bien(
    e.dueno.post(REGISTRAR_CON_FACTURA, {
      ...{ cajaId: e.cajaDirectaId, claveDeIdempotencia: randomUUID(), clienteId, localidadId, condicion: 'credito' },
      ...{ tipoDte: 'FACT', serie: 'FIN', numero, autorizacion: randomUUID(), total: '11200.00', pagos: [] },
      ...{ fechaDeEmision: hoyEnGuatemala() },
      lineas: [{ productoId, cantidad: '100', precioUnitario: '112.00' }],
    }),
  );
  const [cargo] = await comoPropietario<{ id: string }>(
    `select c.id from cuentas_por_cobrar.documentos c join libro_de_ventas.documentos d on d.id = c.documento_id
      where c.cliente_id = $1 and d.numero = $2`,
    [clienteId, numero],
  );
  expect(cargo, JSON.stringify(venta)).toBeDefined();
  const recibo = await bien(
    e.dueno.post(COBROS, {
      ...{ clienteId, forma: 'directo', medio: 'efectivo', monto: '11200.00', claseDelSaldoAFavor: 'pago_de_control' },
      aplicaciones: [{ cargoId: cargo!.id, monto: '11200.00' }],
    }),
  );
  return recibo.id as string;
}

async function contarYAjustar(efectivo: string, ajuste: Record<string, unknown>): Promise<void> {
  const conteo = await bien(e.dueno.post(`/api/${P}/conteos-de-valores`, { efectivo }));
  await bien(e.dueno.post(`/api/${P}/conteos-de-valores/${conteo.id}/ajustes`, { motivo: 'Corte', ...ajuste }));
}

const pagar = (
  recibo: PlanillaAprobada,
  { fecha, fechaDeEntrega }: { fecha?: string; fechaDeEntrega?: string } = {},
  cliente: ClienteApi = e.dueno,
) =>
  cliente.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    ...{ recibos: [{ reciboId: recibo.reciboId, constancia: 'firma' }], pagador: 'Caja de la finca' },
    ...{ delDineroGuardado: true, ...(fecha && { fecha }), ...(fechaDeEntrega && { fechaDeEntrega }) },
  });

const autorizadas = async (pagoId: string) =>
  (await auditoriaDe(pagoId)).filter(({ accion }) => accion === 'autorizar');

const movimientosDelBanco = async () =>
  comoPropietario<{ monto: string }>(
    `select monto from bancos.movimientos where cuenta_bancaria_id = $1 and empresa_id = $2 order by creado_en`,
    [c.cuentaBancariaId, e.cuenta.empresaId],
  );

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(`${dia(0)}T18:00:00Z`) });
  e = await prepararVcj8(entorno, 'SemanaDeFinca', [...MODULOS, 'contabilidad']);
  await configurarEmpresa(e.cuenta);
  await funciones(e.cuenta.empresaId, { caja: false });
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 100_000);
  const escenario = await prepararPlanilla(e.cuenta, { jornalDelPuesto: '300' });
  c = await armarContabilidadDePlanilla(entorno, { cuenta: e.cuenta, escenario }, { nombre: 'Semana', inicio: dia(0) });
  aprobador = c.aprobador;
  await dejarPagarAlAprobador();
  await crearCuentas();
  await c.enlazar('cuentas_por_cobrar_a_empleados', null, c.cuentas.porCobrar);
  await bien(e.dueno.post(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/cerrar`, { motivo: 'Saldos revisados' }));
  ({ clienteId } = await registrarCliente(e.cuenta, 'Molino San Juan', { nit: NIT_DEL_CLIENTE }));
  productoId = await crearPapaya();
  for (const clave of ['planilla.anticipos.vales_del_periodo', 'planilla.anticipos.separacion_de_funciones']) {
    const valor = clave.endsWith('periodo') ? true : 'avisar';
    await fijarVariableDePlanilla(entorno, e.cuenta.empresaId, { clave, valor });
  }
});

afterAll(() => {
  vi.useRealTimers();
});

describe('la semana de la finca pagando con el efectivo de la venta', () => {
  it('cuadra caja, banco, clientes y sueldos; quien no aprobó paga sin aviso', async () => {
    const aperturaDeCaja = await saldo('caja');
    await contarYAjustar('500.00', { tipo: 'saldo_inicial' });
    const reciboDeVenta = await venderConFactura(c.escenario.localidadId, '1');

    await ir(dia(2));
    await bien(
      e.dueno.post('/api/planilla/anticipos', {
        ...{ trabajadorId: c.escenario.trabajadorId, monto: '300.00', forma: 'efectivo_sin_banco' },
        ...{ pagador: 'Caja', constancia: 'firma', delDineroGuardado: true, valeDelPeriodo: true },
      }),
    );

    await ir(dia(4));
    const recibo = await planillaAprobada(e.cuenta, { escenario: c.escenario, semana: SEMANA, aprobador });
    await ir(dia(5));
    const pago = await bien(pagar(recibo, { fecha: dia(4) }));
    expect(pago.fecha).toBe(dia(4));
    expect(pago.avisos.map(({ codigo }: { codigo: string }) => codigo)).not.toContain('aprobo_y_paga');
    expect(await autorizadas(pago.id)).toEqual([]);

    const quedaEnCaja = 10_000;
    const depositado = 50_000 + 1_120_000 - 30_000 - recibo.netoCentavos - quedaEnCaja;
    await bien(
      e.dueno.post(DEPOSITOS, {
        ...{ cuentaBancariaId: c.cuentaBancariaId, cobroIds: [reciboDeVenta] },
        ...{
          montoSinRecibo: ((depositado - 1_120_000) / 100).toFixed(2),
          montoDepositado: (depositado / 100).toFixed(2),
        },
      }),
    );
    await contarYAjustar(((quedaEnCaja - 480) / 100).toFixed(2), { tipo: 'faltante', destinoDelFaltante: 'perdida' });

    expect((await saldo('caja')) - aperturaDeCaja).toBe(quedaEnCaja - 480);
    expect(await saldo('clientes')).toBe(0);
    expect(await saldo('ventas')).toBe(-1_000_000);
    expect(await saldo('iva')).toBe(-120_000);
    expect(await saldo('faltantes')).toBe(480);
    expect(await saldoDeLaCuenta(c.cuentas.sueldos)).toBe(0);
    expect(await saldoDeLaCuenta(c.cuentas.porCobrar)).toBe(0);
    // La apertura de la cuenta y un solo depósito: pagar en efectivo no mueve Bancos.
    expect((await movimientosDelBanco()).map(({ monto }) => centavos(monto))).toEqual([5_000_000, depositado]);
    expect(await saldoDe(e.dueno, c.cuentaBancariaId)).toBe(((5_000_000 + depositado) / 100).toFixed(2));
  });

  it('con fecha contada o sin dinero ese día no queda nada; la buena llega a la salida y a la partida', async () => {
    await ir(dia(7));
    await venderConFactura(c.escenario.localidadId, '2');
    await ir(dia(11));
    const recibo = await planillaAprobada(e.cuenta, { escenario: c.escenario, semana: SEMANA + 1, aprobador });
    await ir(dia(14));

    const contada = await pagar(recibo, { fecha: dia(4) }, aprobador);
    expect(contada.cuerpo.error.codigo).toBe('dinero_ya_contado');
    const antesDeLaVenta = await pagar(recibo, { fecha: dia(6) }, aprobador);
    expect(antesDeLaVenta.cuerpo.error).toMatchObject({
      codigo: 'efectivo_guardado_insuficiente',
      mensaje: 'No hay tanto efectivo guardado en esa fecha.',
    });
    expect(await estadoDe(recibo.planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });

    // Se anota el viernes y se dice que el dinero salió el jueves, con el viernes todavía por trabajar en el recibo.
    const pago = await bien(pagar(recibo, { fecha: dia(11), fechaDeEntrega: dia(10) }, aprobador));
    expect(pago.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain('antes_de_lo_trabajado');

    const fechas = await comoPropietario<{ fecha: string }>(
      `select s.fecha::text as fecha from cuentas_por_cobrar.salidas_de_valores s where s.pago_de_planilla_id = $1
       union all select p.fecha::text from contabilidad.partidas p where p.origen_documento_id = $1`,
      [pago.id],
    );
    expect(fechas.length).toBeGreaterThanOrEqual(2);
    expect([...new Set([pago.fecha, ...fechas.map(({ fecha }) => fecha)])]).toEqual([dia(11)]);
    expect(pago.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain('aprobo_y_paga');
    expect(await autorizadas(pago.id)).toEqual([
      { accion: 'autorizar', motivo: 'Usted aprobó esta planilla y también la paga', recurso: 'planilla.pagos' },
    ]);
    expect(await saldoDeLaCuenta(c.cuentas.sueldos)).toBe(0);
  });

  it('las cuadraturas del mes no dan diferencias', async () => {
    await ir(MES_SIGUIENTE);

    const cuadraturas = await bien(e.dueno.get(`/api/contabilidad/reportes/cuadraturas?corte=${FIN_DE_MES}`));

    expect(cuadraturas.diferencias).toEqual([]);
  });
});
