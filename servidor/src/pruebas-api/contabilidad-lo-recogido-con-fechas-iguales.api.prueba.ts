/**
 * CT-ORI-r con las dos fechas de inicio iguales (la empresa y su contabilidad empiezan el 1 de septiembre): la apertura
 * no recoge nada y anular o reabrir deshace la partida propia, como siempre, sin pasar por la transitoria.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import {
  EscenarioDeAnticipos,
  MODULOS_CON_CUENTAS_POR_LIQUIDAR,
  RUTA_DE_ANTICIPOS,
} from './soporte/cuentas-por-liquidar-anticipos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import {
  devueltoAlBanco,
  exigir,
  INICIO_EN_SEPTIEMBRE,
  LibrosDeLoRecogido,
} from './soporte/lo-recogido-de-caja-y-anticipos.js';
import { enElInstante } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAnticipos;
let libros: LibrosDeLoRecogido;
const anticipos = {} as Record<'anulado' | 'conCheque' | 'reabierto' | 'conPerdida', string>;

const post = (ruta: string, cuerpo: object) => e.propietario().post(`${RUTA_DE_ANTICIPOS}${ruta}`, cuerpo);

const enSeptiembre = <T>(hacer: () => Promise<T>): Promise<T> => enElInstante('2026-09-10T18:00:00Z', hacer);

async function entregarEnSeptiembre(): Promise<void> {
  const beneficiario = await e.tercero('Pedro', 'López');
  const entregar = async (monto: string) =>
    (await e.entregar(e.conNota(beneficiario, monto, { fechaLimite: '2026-12-31' }))).id as string;
  anticipos.anulado = await entregar('3000.00');
  const cheque = e.conCheque(beneficiario, '2000.00', { fechaLimite: '2026-12-31' });
  anticipos.conCheque = (await e.entregar(cheque)).id;
  anticipos.reabierto = await entregar('1000.00');
  anticipos.conPerdida = await entregar('500.00');
  const devolucion = { devuelto: '1000.00', noLiquidado: '0.00', referencia: 'BOL-1' };
  exigir(await post(`/${anticipos.reabierto}/liquidar`, devolucion));
  const perdida = { devuelto: '0.00', noLiquidado: '500.00', destinoDeNoLiquidado: 'perdida' };
  exigir(await post(`/${anticipos.conPerdida}/liquidar`, { ...perdida, motivoDeNoLiquidado: 'No se recuperó' }));
}

beforeAll(async () => {
  const modulos = [...MODULOS_CON_CUENTAS_POR_LIQUIDAR, 'contabilidad'];
  e = await EscenarioDeAnticipos.preparar(entorno, 'fechasiguales', modulos);
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO_EN_SEPTIEMBRE);
  await enSeptiembre(entregarEnSeptiembre);
  const libro = { cuenta: e.cuenta, conceptoId: e.conceptoDeGastoId } as EscenarioDeDocumentos;
  libros = await LibrosDeLoRecogido.iniciar(libro, {
    cuentaBancariaId: e.cuentaBancariaId,
    rolDelModulo: 'anticipos_por_liquidar',
    caso: 'desde_la_carga',
  });
});

describe('anular y reabrir con las dos fechas de inicio iguales', () => {
  const motivo = { motivo: 'No se hizo el viaje' };

  it('anular un anticipo devuelve el dinero al banco, con inverso o sin él, sin transitoria', async () => {
    expect(await libros.diferencias()).toEqual([]);

    const conNota = await libros.alAnular(() => post(`/${anticipos.anulado}/anular`, motivo));
    const conCheque = await libros.alAnular(() => post(`/${anticipos.conCheque}/anular`, motivo));

    expect(conNota).toEqual(devueltoAlBanco(300_000));
    expect(conCheque).toEqual(devueltoAlBanco(200_000));
    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('reabrir deshace la liquidación propia, con devolución o con pérdida', async () => {
    // El inverso del depósito se fecha en septiembre, el mismo mes de la liquidación.
    const enElMes = { ...motivo, fecha: '2026-09-15' };
    const conDevolucion = await libros.alAnular(() => post(`/${anticipos.reabierto}/reabrir`, enElMes));
    const conPerdida = await libros.alAnular(() => post(`/${anticipos.conPerdida}/reabrir`, motivo));

    expect(conDevolucion).toEqual({ banco: -100_000, modulo: 100_000, transitoria: 0 });
    expect(conPerdida).toEqual({ banco: 0, modulo: 50_000, transitoria: 0 });
    expect(await libros.sinAsentar()).toEqual([]);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('armar la apertura otra vez no cambia los saldos', async () => {
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    expect(await libros.saldos()).toEqual(antes);
    expect(await libros.diferencias()).toEqual([]);
  });
});
