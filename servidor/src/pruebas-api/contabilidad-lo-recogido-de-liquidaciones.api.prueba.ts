/**
 * CT-ORI-r2b: reabrir un anticipo cuya liquidación recogió la apertura. Después de armar se quita la liquidación entera;
 * antes de armar, o al armar otra vez, la apertura ya trae el anticipo por liquidar y solo sobra el movimiento del banco.
 * Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { AccionesDeAnticipos, devolver } from './soporte/acciones-de-anticipos-recogidos.js';
import { fijarElInicioDeLaEmpresa, partidasDelOrigen } from './soporte/contabilidad-de-modulos.js';
import { EscenarioDeAnticipos, MODULOS_CON_CUENTAS_POR_LIQUIDAR } from './soporte/cuentas-por-liquidar-anticipos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import {
  EMPRESA_DESDE,
  enAgosto,
  enOctubre,
  exigir,
  FIN_DE_SEPTIEMBRE,
  LibrosDeLoRecogido,
  type Saldos,
} from './soporte/lo-recogido-de-caja-y-anticipos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAnticipos;
let libros: LibrosDeLoRecogido;
let a: AccionesDeAnticipos;
const anticipos = {} as Record<'antes' | 'despues' | 'reembolso' | 'perdida' | 'gastado' | 'tardio', string>;

const PERDIDA = { noLiquidado: '500.00', destinoDeNoLiquidado: 'perdida', motivoDeNoLiquidado: 'No se recuperó' };

const movidos = (banco: number, modulo: number, transitoria = 0): Saldos => ({ banco, modulo, transitoria });

const sumados = (saldos: Saldos, transitoria: number): Saldos => ({
  ...saldos,
  transitoria: saldos.transitoria + transitoria,
});

/** Los meses que no cuadran de una cuenta. */
const deLaCuenta = async (codigo: string): Promise<string[]> =>
  (await libros.diferencias()).filter((una) => una.includes(` ${codigo} `));

/** Lo que el cierre de septiembre dice de una cuenta que no cuadra: todo debe quedar explicado. */
async function sinExplicar(): Promise<string[]> {
  const { hallazgos } = await revisar(e.propietario(), 9);
  return hallazgos
    .map(({ mensaje }: { mensaje: string }) => mensaje)
    .filter((mensaje: string) => mensaje.includes('no cuadra'))
    .filter((mensaje: string) => !mensaje.includes('La explica lo anterior') || mensaje.includes('Falta explicar'));
}

async function entregarEnAgosto(): Promise<void> {
  anticipos.antes = await a.entregar('1000.00');
  await a.liquidar(anticipos.antes, devolver('1000.00'))().then(exigir);
  anticipos.despues = await a.entregar('1000.00');
  await a.liquidar(anticipos.despues, devolver('1000.00'))().then(exigir);
  anticipos.reembolso = await a.entregar('1000.00');
  await a.gastar(anticipos.reembolso, '1200.00');
  const reembolso = { reembolso: { forma: 'cheque', chequeraId: e.chequeraId } };
  await a.liquidar(anticipos.reembolso, reembolso)().then(exigir);
  anticipos.perdida = await a.entregar('500.00');
  await a.liquidar(anticipos.perdida, PERDIDA)().then(exigir);
  anticipos.gastado = await a.entregar('100.00');
  await a.gastar(anticipos.gastado, '100.00');
  await a.liquidar(anticipos.gastado, {})().then(exigir);
  anticipos.tardio = await a.entregar('700.00');
}

beforeAll(async () => {
  const modulos = [...MODULOS_CON_CUENTAS_POR_LIQUIDAR, 'contabilidad'];
  e = await EscenarioDeAnticipos.preparar(entorno, 'recogidoliquidaciones', modulos);
  await fijarElInicioDeLaEmpresa(e.cuenta, EMPRESA_DESDE);
  a = new AccionesDeAnticipos(e, await e.tercero('Pedro', 'López'));
  await enAgosto(entregarEnAgosto);
  exigir(await enOctubre(a.reabrir(anticipos.antes)));
  const libro = { cuenta: e.cuenta, conceptoId: e.conceptoDeGastoId } as EscenarioDeDocumentos;
  libros = await LibrosDeLoRecogido.iniciar(libro, {
    cuentaBancariaId: e.cuentaBancariaId,
    rolDelModulo: 'anticipos_por_liquidar',
  });
});

describe('reabrir un anticipo cuya liquidación recogió la apertura', () => {
  it('antes de armar solo quita el depósito de la devolución, contra la transitoria', async () => {
    expect(await partidasDelOrigen('cuentas-por-liquidar.liquidaciones', anticipos.antes)).toBe(1);
    expect((await libros.saldos()).transitoria).toBe(100_000);
    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('después de armar, con la devolución, vuelve el anticipo y sale el depósito una sola vez', async () => {
    expect(await libros.alAnular(a.reabrir(anticipos.despues))).toEqual(movidos(-100_000, 100_000));
    // El banco cuenta el depósito hasta su inverso; la liquidación se olvida y septiembre lo explica.
    expect(await deLaCuenta('1.4')).toEqual([]);
    expect(await deLaCuenta('1.5')).toEqual([`${FIN_DE_SEPTIEMBRE} 1.5 Cuenta de anticipos_por_liquidar: -1000.00`]);
    expect(await sinExplicar()).toEqual([]);
  });

  it('con reembolso y con lo no liquidado quita la liquidación entera, y el cierre explica septiembre', async () => {
    expect(await libros.alAnular(a.reabrir(anticipos.reembolso))).toEqual(movidos(20_000, -20_000));
    expect(await libros.alAnular(a.reabrir(anticipos.perdida))).toEqual(movidos(0, 50_000, -50_000));
    expect(await libros.alAnular(a.reabrir(anticipos.gastado))).toEqual(movidos(0, 0));

    expect(await libros.sinAsentar()).toEqual([]);
    expect(await sinExplicar()).toEqual([]);
  });

  it('armar otra vez deja el banco y los anticipos igual; en la transitoria, lo que se salda con la puente', async () => {
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    // La devolución queda contra la transitoria (Q1,000) y la pérdida deja de pasar por ella (Q500).
    expect(await libros.saldos()).toEqual(sumados(antes, 150_000));
    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('volver a liquidar y reabrir otra vez no repite ni deshace la primera partida', async () => {
    const antes = await libros.saldos();
    const otraVez = [
      [anticipos.despues, devolver('1000.00')],
      [anticipos.perdida, PERDIDA],
    ] as const;

    for (const [anticipoId, cuerpo] of otraVez) {
      exigir(await enOctubre(a.liquidar(anticipoId, cuerpo)));
      exigir(await enOctubre(a.reabrir(anticipoId)));
    }
    await libros.reprocesar();

    expect(await libros.saldos()).toEqual(antes);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('una liquidación registrada tarde y reabierta entra en la apertura nueva sin descuadrar', async () => {
    exigir(await enAgosto(a.liquidar(anticipos.tardio, devolver('700.00'))));
    await libros.reprocesar();
    exigir(await enOctubre(a.reabrir(anticipos.tardio)));
    await libros.reprocesar();
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    expect(await libros.saldos()).toEqual(sumados(antes, 70_000));
    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });
});
