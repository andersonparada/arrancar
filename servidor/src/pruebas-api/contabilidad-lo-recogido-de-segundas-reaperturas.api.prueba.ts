/**
 * CT-ORI-r2b: un anticipo liquidado, reabierto y liquidado otra vez. Todas sus liquidaciones comparten origen: cada
 * reapertura deshace solo la última y lleva su propia partida. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { AccionesDeAnticipos, devolver } from './soporte/acciones-de-anticipos-recogidos.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { EscenarioDeAnticipos, MODULOS_CON_CUENTAS_POR_LIQUIDAR } from './soporte/cuentas-por-liquidar-anticipos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import {
  EMPRESA_DESDE,
  enAgosto,
  enOctubre,
  exigir,
  LibrosDeLoRecogido,
  type Saldos,
} from './soporte/lo-recogido-de-caja-y-anticipos.js';

const entorno = usarEntornoApi();
let a: AccionesDeAnticipos;
let libros: LibrosDeLoRecogido;
const anticipos = {} as Record<'gastadoAntes' | 'gastadoDespues' | 'despues' | 'rearmado', string>;

const SIN_CAMBIOS: Saldos = { banco: 0, modulo: 0, transitoria: 0 };

/** Liquidado devolviendo todo y reabierto en agosto, antes de iniciar la contabilidad. */
async function liquidadoYReabierto(): Promise<string> {
  const id = await a.entregar('1000.00');
  await a.liquidar(id, devolver('1000.00'))().then(exigir);
  await a.reabrir(id)().then(exigir);
  return id;
}

async function entregarEnAgosto(): Promise<void> {
  anticipos.gastadoAntes = await liquidadoYReabierto();
  await a.gastar(anticipos.gastadoAntes, '1000.00');
  await a.liquidar(anticipos.gastadoAntes, {})().then(exigir);
  anticipos.gastadoDespues = await liquidadoYReabierto();
  for (const caso of ['despues', 'rearmado'] as const) {
    anticipos[caso] = await a.entregar('1000.00');
    await a.liquidar(anticipos[caso], devolver('1000.00'))().then(exigir);
  }
}

/** Reabre en octubre lo que la apertura traía y lo vuelve a liquidar con fecha de agosto, registrado tarde. */
async function liquidarTardeOtraVez(anticipoId: string): Promise<void> {
  exigir(await enOctubre(a.reabrir(anticipoId)));
  await enAgosto(async () => {
    await a.gastar(anticipoId, '200.00');
    exigir(await a.liquidar(anticipoId, devolver('800.00'))());
  });
  await libros.reprocesar();
}

beforeAll(async () => {
  const modulos = [...MODULOS_CON_CUENTAS_POR_LIQUIDAR, 'contabilidad'];
  const e = await EscenarioDeAnticipos.preparar(entorno, 'segundasreaperturas', modulos);
  await fijarElInicioDeLaEmpresa(e.cuenta, EMPRESA_DESDE);
  a = new AccionesDeAnticipos(e, await e.tercero('Pedro', 'López'));
  await enAgosto(entregarEnAgosto);
  const libro = { cuenta: e.cuenta, conceptoId: e.conceptoDeGastoId } as EscenarioDeDocumentos;
  libros = await LibrosDeLoRecogido.iniciar(libro, {
    cuentaBancariaId: e.cuentaBancariaId,
    rolDelModulo: 'anticipos_por_liquidar',
  });
});

describe('reabrir un anticipo que ya se había reabierto', () => {
  it('si la última liquidación gastó todo, no quita la liquidación vieja que la apertura no trae', async () => {
    expect(await libros.alAnular(a.reabrir(anticipos.gastadoAntes))).toEqual(SIN_CAMBIOS);
    expect(await libros.sinAsentar()).toEqual([]);
  });

  it('tampoco cuando la última liquidación, sin partida, es posterior a armar', async () => {
    await enOctubre(async () => {
      await a.gastar(anticipos.gastadoDespues, '1000.00');
      exigir(await a.liquidar(anticipos.gastadoDespues, {})());
    });
    await libros.reprocesar();

    expect(await libros.alAnular(a.reabrir(anticipos.gastadoDespues))).toEqual(SIN_CAMBIOS);
    expect(await libros.sinAsentar()).toEqual([]);
  });

  it('la segunda liquidación, fechada antes del inicio, lleva su propia partida', async () => {
    await liquidarTardeOtraVez(anticipos.despues);

    expect(await libros.alAnular(a.reabrir(anticipos.despues))).toEqual({
      ...SIN_CAMBIOS,
      banco: -80_000,
      modulo: 80_000,
    });
    expect(await libros.sinAsentar()).toEqual([]);
  });

  it('al armar otra vez, cada reapertura quita su depósito y todo cuadra', async () => {
    await liquidarTardeOtraVez(anticipos.rearmado);
    exigir(await enOctubre(a.reabrir(anticipos.rearmado)));
    await libros.reprocesar();

    await libros.armarOtraVez();

    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });
});
