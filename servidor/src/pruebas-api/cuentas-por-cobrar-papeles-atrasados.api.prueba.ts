/**
 * CXC-DG-C (§24): los papeles que llegan después de un conteo ajustado. Lo que se rechaza, lo que entra con aviso y lo
 * que sale en el reporte, con Bancos para anular y corregir depósitos.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  autorizarCorreccion,
  COBROS,
  contado,
  DEPOSITOS,
  guardadoAl,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let cuentaBancariaId: string;
/** El depósito sin recibo del 4 de enero. */
let delCuatro: string;

const ir = (fecha: string) => viajarA(fecha, [e.dueno, e.autoriza.cliente]);
const yaContado = (fecha: string) => expect.stringMatching(new RegExp(`^El ${fecha} se contó el dinero`));
const depositoYaSalido = (fecha: string) =>
  expect.stringMatching(new RegExp(`^El ${fecha} .*Si este depósito ya había salido`));
const delSobrante = expect.stringMatching(/^Ese día se anotó un sobrante/);

async function contarYAjustar(efectivo: string, tipo: string) {
  const conteo = await e.dueno.post(CONTEOS, { efectivo });
  expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);
  const destino = tipo === 'faltante' ? { destinoDelFaltante: 'perdida' } : {};
  const cuerpo = { tipo, motivo: 'Del conteo', ...destino };
  const ajuste = await e.dueno.post(`${CONTEOS}/${conteo.cuerpo.id}/ajustes`, cuerpo);
  expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
}

const cobrar = (monto: string, fecha: string) =>
  e.dueno.post(COBROS, {
    ...{ clienteId: e.clienteId, forma: 'directo', medio: 'efectivo', monto, fecha },
    ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control' },
  });

const sinRecibo = (monto: string, fecha: string) =>
  e.dueno.post(DEPOSITOS, { cuentaBancariaId, fecha, montoSinRecibo: monto, montoDepositado: monto });

const pedidoDeCorreccion = (cambios: Record<string, unknown>) => ({
  ...{ cuentaBancariaId, cobroIds: [], fecha: '2027-01-04', montoSinRecibo: '500.00' },
  ...{ montoDepositado: '500.00', motivoDeCorreccion: 'Boleta equivocada', ...cambios },
});

const corregir = (cambios: Record<string, unknown>) =>
  e.dueno.post(`${DEPOSITOS}/${delCuatro}/corregir`, pedidoDeCorreccion(cambios));

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'PapelesAtrasados',
    modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
    desde: '2027-01-02',
  });
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de la finca');
  await contado(e, 1000);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('después de un saldo inicial', () => {
  it('un cobro de antes entra con aviso; uno del mismo día, sin él', async () => {
    await ir('2027-01-05');
    await contarYAjustar('5000.00', 'saldo_inicial');

    const atrasado = await cobrar('1000.00', '2027-01-03');
    expect(atrasado.estado, JSON.stringify(atrasado.cuerpo)).toBe(201);
    expect(atrasado.cuerpo.avisos).toContainEqual(yaContado('05/01/2027'));
    expect((await cobrar('100.00', '2027-01-05')).cuerpo.avisos).not.toContainEqual(yaContado('05/01/2027'));
    expect((await guardadoAl(e, '2027-01-05')).efectivo).toBe('6100.00');

    const deposito = await sinRecibo('500.00', '2027-01-04');
    expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
    expect(deposito.cuerpo.avisos).toEqual([depositoYaSalido('05/01/2027')]);
    delCuatro = deposito.cuerpo.id;
  });
});

describe('después de un faltante', () => {
  it('no entra ni se corrige un depósito de antes; la boleta sola sí, sin aviso', async () => {
    await ir('2027-01-10');
    await contarYAjustar('5000.00', 'faltante');
    await ir('2027-01-20');

    const nuevo = await sinRecibo('100.00', '2027-01-08');
    expect(nuevo.cuerpo.error.mensaje).toBe(
      'Hay un faltante ajustado el 10/01/2027, posterior a ese depósito. Anule antes ese ajuste, anote o corrija el depósito y cuente de nuevo.',
    );
    const movido = await corregir({ fecha: '2027-01-15' });
    expect(movido.cuerpo.error.codigo).toBe('deposito_antes_de_un_faltante');

    const boleta = await corregir({ referencia: 'B-2' });
    expect(boleta.estado, JSON.stringify(boleta.cuerpo)).toBe(201);
    expect(boleta.cuerpo.avisos).toEqual([]);
    delCuatro = boleta.cuerpo.id;
  });

  it('anular el depósito de antes nunca se rechaza y avisa', async () => {
    const anulado = await e.dueno.post(`${DEPOSITOS}/${delCuatro}/anular`, { motivo: 'No se depositó' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.avisos).toEqual([yaContado('10/01/2027')]);
  });

  it('corregir el total de uno posterior al faltante no avisa; el de antes sin faltante posterior sí', async () => {
    const deposito = await sinRecibo('200.00', '2027-01-20');
    delCuatro = deposito.cuerpo.id;
    const pedido = pedidoDeCorreccion({ fecha: '2027-01-20', montoSinRecibo: '150.00', montoDepositado: '150.00' });
    const autorizacionId = await autorizarCorreccion(e, { depositoId: delCuatro, ...pedido });
    const corregido = await e.dueno.post(`${DEPOSITOS}/${delCuatro}/corregir`, { ...pedido, autorizacionId });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(201);
    expect(corregido.cuerpo.avisos).toEqual([]);
  });
});

describe('después de un sobrante', () => {
  it('lo de antes se rechaza y lo del mismo día avisa', async () => {
    const guardado = Number((await guardadoAl(e, '2027-01-20')).efectivo);
    await contarYAjustar((guardado + 300).toFixed(2), 'sobrante');

    const antes = await cobrar('50.00', '2027-01-19');
    expect(antes.cuerpo.error.mensaje).toBe(
      'Ese dinero ya se anotó como sobrante. Anule antes ese ajuste, anote la venta o el cobro y cuente de nuevo.',
    );
    const venta = (await contado(e, 50)) as unknown as { avisos: string[] };
    expect(venta.avisos).toContainEqual(delSobrante);
    expect((await cobrar('25.00', '2027-01-20')).cuerpo.avisos).toContainEqual(delSobrante);
  });
});

describe('de punta a punta, en el reporte y su Excel', () => {
  const RUTA = `/api/${P}/reportes/cobrado-sin-caja-ni-banco`;
  const enero = 'desde=2027-01-01&hasta=2027-01-31';

  it('salen los conteos, los ajustes hechos por una sola persona y lo anotado después', async () => {
    const respuesta = await e.dueno.get(`${RUTA}?${enero}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const { conteos, ajustes, anotadoDespuesDeUnAjuste, avisos } = respuesta.cuerpo;

    expect(conteos).toHaveLength(3);
    expect(ajustes.map((a: { tipo: string }) => a.tipo)).toEqual(['saldo_inicial', 'faltante', 'sobrante']);
    expect(ajustes.every((a: { hechoPorUnaSolaPersona: boolean }) => a.hechoPorUnaSolaPersona)).toBe(true);
    const filas = anotadoDespuesDeUnAjuste as Array<Record<string, string>>;
    expect(filas).toContainEqual(
      expect.objectContaining({ tipo: 'recibo', fecha: '2027-01-03', monto: '1000.00', tipoDeAjuste: 'saldo_inicial' }),
    );
    expect(filas).toContainEqual(expect.objectContaining({ tipo: 'deposito_anulado', fecha: '2027-01-04' }));
    // El que solo cambió la boleta no es un depósito corregido, y el anulado sale una sola vez.
    expect(filas.filter((fila) => fila.tipo === 'deposito_corregido')).toEqual([]);
    expect(filas).toContainEqual(expect.objectContaining({ tipo: 'venta', fecha: '2027-01-20', monto: '50.00' }));
    // Del mismo día de un saldo inicial no sale: no es dinero que estuviera en lo contado.
    expect(filas).not.toContainEqual(expect.objectContaining({ tipo: 'recibo', fecha: '2027-01-05' }));
    expect(avisos).not.toContainEqual(expect.stringContaining('todavía no hay dónde'));
  });

  it('el Excel cuadra: la salida de otro mes anulada en este no resta del total y la nota lo dice', async () => {
    await ir('2027-01-25');
    const salida = (efectivo: string) =>
      e.dueno.post(SALIDAS, { destino: 'dueno', entregadoA: 'Ana', motivo: 'Retiro', efectivo });
    const deEnero = await salida('70.00');
    expect(deEnero.estado, JSON.stringify(deEnero.cuerpo)).toBe(201);
    await ir('2027-02-03');
    await e.dueno.post(`${SALIDAS}/${deEnero.cuerpo.id}/anular`, { motivo: 'No salió' });
    expect((await salida('40.00')).estado).toBe(201);
    const deFebrero = await salida('15.00');
    await e.dueno.post(`${SALIDAS}/${deFebrero.cuerpo.id}/anular`, { motivo: 'Repetida' });

    const excel = await e.dueno.get(`${RUTA}/exportar?desde=2027-02-01&hasta=2027-02-28`);

    expect(excel.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(excel.cuerpo as unknown as ExcelJS.Buffer);
    const filasDe = (hoja: string) => {
      const filas: unknown[][] = [];
      libro.getWorksheet(hoja)!.eachRow((fila) => filas.push((fila.values as unknown[]).slice(1)));
      const [titulos, ...datos] = filas;
      return datos.map((fila) => Object.fromEntries(titulos!.map((titulo, i) => [String(titulo), fila[i]])));
    };
    const salidas = filasDe('Salidas');
    expect(salidas.map((fila) => [fila.Estado, Number(fila.Monto)])).toEqual([
      ['Anulada, de antes del período', 70],
      ['Vigente', 40],
      ['Anulada', 15],
    ]);
    const vigentes = salidas.filter((fila) => fila.Estado === 'Vigente');
    expect(filasDe('Salidas por destino').map((fila) => Number(fila.Total))).toEqual([
      vigentes.reduce((suma, fila) => suma + Number(fila.Monto), 0),
    ]);
    const dinero = filasDe('Dinero guardado').filter((fila) => fila.Medio === 'Efectivo');
    const de = (concepto: string) => Number(dinero.find((fila) => fila.Concepto === concepto)?.Monto ?? 0);
    expect([de('Salida de dinero'), de('Salida anulada')]).toEqual([-55, 85]);
    expect(de('Saldo anterior') + 30).toBeCloseTo(de('Saldo final'), 2);
    expect(JSON.stringify(filasDe('Notas'))).toContain('No resta las salidas de meses anteriores');
  });
});
