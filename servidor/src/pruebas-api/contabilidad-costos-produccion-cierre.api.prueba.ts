/** PRO-5: lo que el cierre contable avisa de los costos de producción. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazar } from './soporte/escenario-de-hechos-de-inventarios.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { FECHA, anotar, gasto, lote } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { comprar } from './soporte/escenario-de-produccion.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const COSTOS = '/api/produccion/costos';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'cierredecostos');
});

const propietario = () => h.e.cuenta.propietario;

/** La fresa pasa de 8.00 a 8.50 con una compra anterior al lote que se anota tarde. */
const encarecerLaFresa = (m: Mermelada) =>
  comprar(h.e, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });

type Hechos = typeof h;
interface Hallazgo {
  codigo: string;
  nivel: string;
  mensaje: string;
}

async function revision(mes: number, de: Hechos = h): Promise<Hallazgo[]> {
  const respuesta = await de.e.cuenta.propietario.post(`/api/contabilidad/periodos/2026/${mes}/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo.hallazgos;
}

const hallazgo = async (codigo: string, de: Hechos, mes = 12) =>
  (await revision(mes, de)).find((uno) => uno.codigo === codigo);

async function cuentaNueva(de: Hechos, codigo: string) {
  const respuesta = await de.e.cuenta.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: `Cuenta ${codigo}`, rubro: 'costo_de_produccion', esDeDetalle: true },
    ...{ naturaleza: 'deudora', tipo: 'resultados', claseDeFlujo: 'operacion' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function partidaManual(de: Hechos, cargo: string, abono: string) {
  const respuesta = await de.e.cuenta.propietario.post('/api/contabilidad/partidas', {
    ...{ tipo: 'diario', fecha: FECHA, glosa: 'Gasto de producción del mes' },
    lineas: [
      { cuentaId: cargo, debe: '3000.00', haber: '0' },
      { cuentaId: abono, debe: '0', haber: '3000.00' },
    ],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const ruta = `/api/contabilidad/partidas/${respuesta.cuerpo.id}/contabilizar`;
  const hecha = await de.e.cuenta.propietario.post(ruta, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBeLessThan(300);
}

/** Un lote hecho (150.00 de mano de obra y 60.00 de indirectos) y las cuentas donde se gasta. */
async function conSueldosYGastos(nombre: string, opciones?: { otrosModulos: string[]; aprobador: string }) {
  const de = await armarHechosDeLotes(entorno, nombre, opciones);
  const raiz = { codigo: '7', nombre: 'Del mes', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' };
  expect((await de.e.cuenta.propietario.post('/api/contabilidad/cuentas', raiz)).estado).toBe(201);
  const [sueldos, gastos] = [await cuentaNueva(de, '7.1'), await cuentaNueva(de, '7.3')];
  const enlazado = await enlazar(de.e.cuenta.propietario, 'mano_de_obra_de_produccion', { cuentaId: sueldos });
  expect(enlazado.estado, JSON.stringify(enlazado.cuerpo)).toBe(200);
  const m = await prepararMermelada(de.e);
  await anotar(de.e.cuenta.propietario, lote(de.e, m));
  // El abono va a un gasto de administración: no toca las cuentas de producción.
  return { de, sueldos, gastos, abono: de.base.cuentas.gasto };
}

/** Un débito de 3,000.00 cuyo concepto está enlazado a la cuenta de los sueldos. */
async function pagarPorBanco(de: Hechos, sueldos: string, banco: string) {
  const { propietario } = de.e.cuenta;
  const cuentaBancariaId = await crearCuentaBancaria(propietario, 'Sueldos', '10000.00');
  const conceptoId = await conceptoGeneral(propietario);
  const enlaces = [
    ['cuenta_bancaria', cuentaBancariaId, banco],
    ['concepto_bancario', conceptoId, sueldos],
  ] as const;
  for (const [rol, llave, cuentaId] of enlaces) {
    const enlazado = await enlazar(propietario, rol, { cuentaId, llave });
    expect(enlazado.estado, JSON.stringify(enlazado.cuerpo)).toBe(200);
  }
  const nota = await propietario.post('/api/bancos/notas', {
    ...{ cuentaBancariaId, conceptoId, tipo: 'debito', fecha: FECHA, monto: '3000.00' },
    ...{ referencia: 'Sueldos', beneficiario: null, observaciones: null },
  });
  expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
}

async function soloAvisaDeIndirectosHastaAnotarlos(c: Awaited<ReturnType<typeof conSueldosYGastos>>) {
  const soloIndirectos = await hallazgo('produccion_pasada_de_mas', c.de);
  await partidaManual(c.de, c.gastos, c.abono);

  expect(soloIndirectos!.mensaje).toContain('Gastos indirectos');
  expect(soloIndirectos!.mensaje).not.toContain('Mano de obra');
  expect(await hallazgo('produccion_pasada_de_mas', c.de)).toBeUndefined();
}

describe('el cierre contable', () => {
  it('diciembre pide motivo si se pasó al costo de lo hecho más de lo gastado', async () => {
    const m = await prepararMermelada(h.e);
    await anotar(propietario(), lote(h.e, m));

    // Nadie anotó sueldos ni gas en las cuentas de gasto: todo lo pasado sobra.
    const pasado = await hallazgo('produccion_pasada_de_mas', h);

    expect(pasado).toMatchObject({ nivel: 'pide_motivo' });
    expect(pasado!.mensaje).toContain('Mano de obra y gastos indirectos');
  });

  it('los sueldos de una partida manual cuentan como mano de obra; el exceso real de indirectos sí avisa', async () => {
    const c = await conSueldosYGastos('sueldosamano');
    await partidaManual(c.de, c.sueldos, c.abono);

    await soloAvisaDeIndirectosHastaAnotarlos(c);
  });

  it('los sueldos pagados por Bancos a esa cuenta también son mano de obra y no indirectos', async () => {
    const c = await conSueldosYGastos('sueldosporbanco', { otrosModulos: ['bancos'], aprobador: 'Carmen' });
    await pagarPorBanco(c.de, c.sueldos, c.abono);

    await soloAvisaDeIndirectosHastaAnotarlos(c);
  });

  it('diciembre y el período 13 piden motivo con la variación sin poner al día', async () => {
    const m = await prepararMermelada(h.e);
    await anotar(propietario(), lote(h.e, m, { consumos: gasto(m, { fresaUsada: '80' }) }));
    await encarecerLaFresa(m);
    const codigos = ['variacion_de_produccion_con_saldo', 'costos_de_lotes_por_poner_al_dia'];

    for (const mes of [12, 13]) {
      for (const codigo of codigos)
        expect(await hallazgo(codigo, h, mes), codigo).toMatchObject({ nivel: 'pide_motivo' });
    }
    expect((await hallazgo(codigos[0]!, h))!.mensaje).toContain('Q 40.00');
    expect((await propietario().post(`${COSTOS}/poner-al-dia`)).estado).toBe(200);
    for (const codigo of codigos) expect(await hallazgo(codigo, h), codigo).toBeUndefined();
  });
});
