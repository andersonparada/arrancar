/**
 * CT-ORI-r2a con Cuentas por liquidar: anular un anticipo que la apertura ya traía devuelve el dinero al banco, con
 * inverso en Bancos o sin él, también al armar la apertura otra vez. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import {
  EscenarioDeAnticipos,
  MODULOS_CON_CUENTAS_POR_LIQUIDAR,
  RUTA_DE_ANTICIPOS,
} from './soporte/cuentas-por-liquidar-anticipos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import {
  devueltoAlBanco,
  EMPRESA_DESDE,
  enAgosto,
  enOctubre,
  exigir,
  FIN_DE_SEPTIEMBRE,
  LibrosDeLoRecogido,
} from './soporte/lo-recogido-de-caja-y-anticipos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAnticipos;
let libros: LibrosDeLoRecogido;
let beneficiario: string;
const anticipos = {} as Record<'conNota' | 'conCheque', string>;

const conNota = async (monto: string) =>
  (await e.entregar(e.conNota(beneficiario, monto, { fechaLimite: '2026-12-31' }))).id as string;

const anular = (anticipoId: string) => () =>
  e.propietario().post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/anular`, { motivo: 'No se hizo el viaje' });

beforeAll(async () => {
  const modulos = [...MODULOS_CON_CUENTAS_POR_LIQUIDAR, 'contabilidad'];
  e = await EscenarioDeAnticipos.preparar(entorno, 'recogidoanulados', modulos);
  await fijarElInicioDeLaEmpresa(e.cuenta, EMPRESA_DESDE);
  beneficiario = await e.tercero('Pedro', 'López');
  await enAgosto(async () => {
    anticipos.conNota = await conNota('3000.00');
    const cheque = e.conCheque(beneficiario, '2000.00', { fechaLimite: '2026-12-31' });
    anticipos.conCheque = (await e.entregar(cheque)).id;
  });
  const libro = { cuenta: e.cuenta, conceptoId: e.conceptoDeGastoId } as EscenarioDeDocumentos;
  libros = await LibrosDeLoRecogido.iniciar(libro, {
    cuentaBancariaId: e.cuentaBancariaId,
    rolDelModulo: 'anticipos_por_liquidar',
  });
});

describe('anular un anticipo que recogió la apertura', () => {
  it('con inverso devuelve el dinero una sola vez y todos los meses cuadran', async () => {
    expect(await libros.diferencias()).toEqual([]);

    expect(await libros.alAnular(anular(anticipos.conNota))).toEqual(devueltoAlBanco(300_000));
    expect(await libros.diferencias()).toEqual([]);
  });

  it('sin inverso, septiembre queda con una diferencia que el cierre explica', async () => {
    expect(await libros.alAnular(anular(anticipos.conCheque))).toEqual(devueltoAlBanco(200_000));

    const diferencias = await libros.diferencias();
    expect(diferencias.every((una) => una.startsWith(FIN_DE_SEPTIEMBRE))).toBe(true);
    const { hallazgos } = await revisar(e.propietario(), 9);
    const delAnticipo = hallazgos.find(({ mensaje }: { mensaje: string }) => mensaje.includes('1.5 Cuenta'));
    expect(delAnticipo.mensaje).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(delAnticipo.mensaje).not.toContain('Falta explicar');
  });

  it('armar otra vez cuadra todos los meses sin cambiar los saldos', async () => {
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    expect(await libros.diferencias()).toEqual([]);
    expect(await libros.saldos()).toEqual(antes);
  });

  it('uno registrado tarde y anulado entra en la apertura nueva con su contraria', async () => {
    const tardio = await enAgosto(() => conNota('500.00'));
    await libros.reprocesar();
    await enOctubre(async () => exigir(await anular(tardio)()));
    await libros.reprocesar();
    expect(await libros.sinAsentar()).toEqual([]);
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    expect(await libros.diferencias()).toEqual([]);
    expect(await libros.saldos()).toEqual(antes);
  });
});
