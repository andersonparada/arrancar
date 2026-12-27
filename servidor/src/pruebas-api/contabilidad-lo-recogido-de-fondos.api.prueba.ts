/**
 * CT-ORI-r2a con Caja chica: anular con la apertura armada una apertura de fondo, un aumento, una reposición o un arqueo
 * que la apertura ya traía deja el mayor como el auxiliar, también al armarla otra vez. Las pruebas van en orden y
 * comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { anularArqueo, arquear, ducientos } from './soporte/caja-chica-arqueos.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { cambiosEnBase, MODULOS_DE_CAJA_CHICA, RUTA_DE_FONDOS } from './soporte/caja-chica-fondos.js';
import { anularReposicion, reponerBien } from './soporte/caja-chica-reposiciones.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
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
let e: EscenarioDeComprobantes;
let libros: LibrosDeLoRecogido;

interface Fondo {
  id: string;
}
const fondos = {} as Record<'conNota' | 'conCheque' | 'conAumento' | 'repuesto' | 'arqueado' | 'sinArmar', Fondo>;
const reposiciones = {} as Record<'conNota' | 'conCheque', string>;
const arqueos: string[] = [];

const abrirConNota = (nombre: string, monto: string) => e.caja.abrir(e.caja.conNota(nombre, { monto }));
const anularApertura = (fondo: Fondo) => () =>
  e.propietario().post(`${RUTA_DE_FONDOS}/${fondo.id}/anular-apertura`, { motivo: 'Se abrió por error' });

async function aumentar(fondo: Fondo, monto: string): Promise<void> {
  const cuerpo = { forma: 'nota_de_debito', cuentaBancariaId: e.caja.cuentaBancariaId, monto, referencia: 'BOL-2' };
  exigir(await e.propietario().post(`${RUTA_DE_FONDOS}/${fondo.id}/aumentar`, cuerpo));
}

/** El aumento (el segundo cambio del fondo) se anula desde Bancos. */
const anularAumento = (fondo: Fondo) => async () => {
  const [, aumento] = await cambiosEnBase(fondo.id);
  return e.propietario().post(`/api/bancos/notas/${aumento!.movimiento_id}/anular`, { motivo: 'No era' });
};

/** Un vale de gasto y su reposición, con cheque o con nota de débito. */
async function reponerUnVale(fondo: Fondo, monto: string, forma: 'cheque' | 'nota_de_debito'): Promise<string> {
  const vale = exigir(await e.registrarVale(fondo.id, { monto, motivoSobreElTope: 'Compra grande' })).comprobantes[0];
  const cambios = forma === 'cheque' ? {} : { forma, cuentaBancariaId: e.caja.cuentaBancariaId, referencia: 'REP-1' };
  return (await reponerBien(e, { fondoId: fondo.id, ids: [vale.id], cambios })).id;
}

async function arquearCon(billetes: number, destino: 'perdida' | 'cobrar_al_custodio' | null): Promise<void> {
  const cambios = { conteo: ducientos(billetes), motivoDeDiferencia: 'Se contó así', destinoDelFaltante: destino };
  arqueos.push(exigir(await arquear(fondos.arqueado.id, e.propietario(), cambios)).id);
}

async function loDeAgosto(): Promise<void> {
  fondos.conNota = await abrirConNota('Con nota', '5000.00');
  fondos.conCheque = await e.abrirFondo('Con cheque', { monto: '4000.00' });
  fondos.conAumento = await abrirConNota('Con aumento', '1000.00');
  await aumentar(fondos.conAumento, '700.00');
  fondos.repuesto = await abrirConNota('Repuesto', '9000.00');
  reposiciones.conNota = await reponerUnVale(fondos.repuesto, '1800.00', 'nota_de_debito');
  reposiciones.conCheque = await reponerUnVale(fondos.repuesto, '1200.00', 'cheque');
  fondos.arqueado = await abrirConNota('Arqueado', '3000.00');
  await arquearCon(14, 'perdida');
  await arquearCon(13, 'cobrar_al_custodio');
  await arquearCon(15, null);
  fondos.sinArmar = await e.abrirFondo('Anulado antes de armar', { monto: '600.00' });
  exigir(await anularApertura(fondos.sinArmar)());
}

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'recogidofondos', [...MODULOS_DE_CAJA_CHICA, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, EMPRESA_DESDE);
  await enAgosto(loDeAgosto);
  libros = await LibrosDeLoRecogido.iniciar(e.libro, {
    cuentaBancariaId: e.caja.cuentaBancariaId,
    rolDelModulo: 'caja_chica',
  });
});

describe('anular lo de Caja chica que recogió la apertura', () => {
  it('al armar todos los meses cuadran; lo anulado antes de armar no pide nada', async () => {
    expect(await libros.diferencias()).toEqual([]);
  });

  it('la apertura de un fondo con inverso devuelve el dinero al banco, una sola vez', async () => {
    expect(await libros.alAnular(anularApertura(fondos.conNota))).toEqual(devueltoAlBanco(500_000));
    expect(await libros.diferencias()).toEqual([]);
  });

  it('un aumento anulado desde Bancos', async () => {
    expect(await libros.alAnular(anularAumento(fondos.conAumento))).toEqual(devueltoAlBanco(70_000));
    expect(await libros.diferencias()).toEqual([]);
  });

  it('una reposición con inverso', async () => {
    const anular = () => anularReposicion(reposiciones.conNota, e.propietario());

    expect(await libros.alAnular(anular)).toEqual(devueltoAlBanco(180_000));
    expect(await libros.diferencias()).toEqual([]);
  });

  it('un sobrante y los dos faltantes de arqueo van contra la transitoria', async () => {
    const deCada: unknown[] = [];
    for (const arqueoId of [...arqueos].reverse())
      deCada.push(await libros.alAnular(() => anularArqueo(arqueoId, e.propietario())));

    expect(deCada).toEqual([
      { banco: 0, modulo: -40_000, transitoria: 40_000 },
      { banco: 0, modulo: 20_000, transitoria: -20_000 },
      { banco: 0, modulo: 20_000, transitoria: -20_000 },
    ]);
    expect(await libros.diferencias()).toEqual([]);
  });

  it('sin inverso, septiembre queda con una diferencia que el cierre explica', async () => {
    const reposicion = () => anularReposicion(reposiciones.conCheque, e.propietario());

    expect(await libros.alAnular(reposicion)).toEqual(devueltoAlBanco(120_000));
    expect(await libros.alAnular(anularApertura(fondos.conCheque))).toEqual(devueltoAlBanco(400_000));

    const diferencias = await libros.diferencias();
    expect(diferencias.every((una) => una.startsWith(FIN_DE_SEPTIEMBRE))).toBe(true);
    const { hallazgos } = await revisar(e.propietario(), 9);
    const deCaja = hallazgos.find(({ mensaje }: { mensaje: string }) => mensaje.includes('1.5 Cuenta'));
    expect(deCaja.mensaje).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(deCaja.mensaje).not.toContain('Falta explicar');
  });

  it('armar otra vez, dos veces, cuadra todos los meses sin cambiar los saldos', async () => {
    const antes = await libros.saldos();
    await libros.reprocesar();
    expect(await libros.saldos()).toEqual(antes);

    await libros.armarOtraVez();
    await libros.armarOtraVez();

    expect(await libros.diferencias()).toEqual([]);
    expect(await libros.saldos()).toEqual(antes);
  });
});

describe('lo registrado tarde y anulado antes de armar otra vez', () => {
  it('un aumento y la apertura de su fondo, y una reposición, entran en la apertura nueva con su contraria', async () => {
    const tardios = await enAgosto(async () => {
      const conAumento = await abrirConNota('Tardío con aumento', '2000.00');
      await aumentar(conAumento, '500.00');
      const repuesto = await abrirConNota('Tardío repuesto', '800.00');
      return { conAumento, reposicionId: await reponerUnVale(repuesto, '300.00', 'nota_de_debito') };
    });
    await libros.reprocesar();
    await enOctubre(async () => {
      exigir(await anularAumento(tardios.conAumento)());
      exigir(await anularApertura(tardios.conAumento)());
      exigir(await anularReposicion(tardios.reposicionId, e.propietario()));
    });
    await libros.reprocesar();
    expect(await libros.sinAsentar()).toEqual([]);
    const antes = await libros.saldos();

    await libros.armarOtraVez();

    expect(await libros.diferencias()).toEqual([]);
    expect(await libros.saldos()).toEqual(antes);
  });

  it('un faltante de arqueo registrado tarde y anulado entra en la apertura nueva con su contraria', async () => {
    const arqueoId = await enAgosto(async () => {
      const arqueado = await abrirConNota('Tardío arqueado', '3000.00');
      const cambios = { conteo: ducientos(14), motivoDeDiferencia: 'Faltó', destinoDelFaltante: 'perdida' };
      return exigir(await arquear(arqueado.id, e.propietario(), cambios)).id as string;
    });
    await libros.reprocesar();
    expect(await libros.sinAsentar()).toEqual([]);
    // Con septiembre abierto, anularlo anula su partida: solo el par del arqueo la devuelve a la cuenta.
    await enOctubre(async () => exigir(await anularArqueo(arqueoId, e.propietario())));
    await libros.reprocesar();

    await libros.armarOtraVez();

    expect(await libros.diferencias()).toEqual([]);
  });
});
