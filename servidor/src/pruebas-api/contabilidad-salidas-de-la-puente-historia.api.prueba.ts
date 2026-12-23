/**
 * CT-ORI-g, «Pruebas» 4, 5, 12, 17 y 18 de punta a punta: salidas y vueltas en ejercicios distintos, la compra anulada con
 * su línea descartada, Contabilidad apagada con reproceso y volver a contabilizar el mes. La contabilidad empieza en 2025 y
 * «hoy» es un año posterior; la empresa se comparte y cada caso mide lo que cambia cada cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY, instalarDestinoFalso, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  anularCosto,
  armar,
  capitalizarLinea,
  comprar,
  descartar,
  devolver,
  enlazarAjustesYRecuperacion,
  exigir,
  notaDeCredito,
  prepararPuente,
  saldoDelEjercicio,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { sinModulo } from './soporte/sin-modulo.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let ajustes: string;
let recuperacion: string;

const ANIO = Number(HOY.slice(0, 4));
const EN_2025 = '2025-06-15T18:00:00.000Z';

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentehistoria', { inicioContable: '2025-01-01' });
  ({ ajustes, recuperacion } = await enlazarAjustesYRecuperacion(p));
  exigir(await armar(p));
  // Lo registrado antes de iniciar la contabilidad queda como «anterior al inicio» al contabilizar lo pendiente.
  await reprocesar();
});

const compraDe2025 = () => comprar(p, { fecha: '2025-05-10' });

const cuentas = () => [p.cuentas.puente, p.cuentas.gasto, ajustes, recuperacion, p.cuentas.transitoria];

/** Cuánto cambió cada cuenta: puente, gasto, ajustes, recuperación y transitoria. */
async function cambios(hacer: () => Promise<unknown>): Promise<number[]> {
  const antes = await Promise.all(cuentas().map(saldoDeLaCuenta));
  await hacer();
  const despues = await Promise.all(cuentas().map(saldoDeLaCuenta));
  return despues.map((saldo, i) => saldo - antes[i]!);
}

const resultadosDe = async (ejercicio: number) =>
  Promise.all([p.cuentas.gasto, ajustes, recuperacion].map((cuenta) => saldoDelEjercicio(cuenta, ejercicio)));

async function resultadosQueCambian(hacer: () => Promise<unknown>): Promise<number[]> {
  const antes = await resultadosDe(ANIO);
  await hacer();
  return (await resultadosDe(ANIO)).map((saldo, i) => saldo - antes[i]!);
}

const volver = async (lineaId: string, instante?: string) => exigir(await devolver(p, lineaId, instante));

describe('salidas y vueltas en ejercicios distintos', () => {
  it('una compra recogida por la apertura va y vuelve siempre por la transitoria (caso 4)', async () => {
    const lineaId = p.lineaPrevia;

    expect(await cambios(() => descartar(p, lineaId))).toEqual([-1_000_000, 0, 0, 0, 1_000_000]);
    expect(await cambios(() => volver(lineaId))).toEqual([1_000_000, 0, 0, 0, -1_000_000]);
    expect(await cambios(() => descartar(p, lineaId))).toEqual([-1_000_000, 0, 0, 0, 1_000_000]);
  });

  it('descartada en 2025, devuelta y descartada este año: otra vez al gasto (caso 5 a)', async () => {
    const { lineaId } = await compraDe2025();
    await descartar(p, lineaId, EN_2025);

    const cambio = await resultadosQueCambian(async () => {
      await volver(lineaId);
      await descartar(p, lineaId);
    });

    expect(cambio).toEqual([1_000_000, 0, -1_000_000]);
  });

  it('de 2025, descartada, devuelta y descartada este año: por ajustes, sin tocar el gasto (caso 5 b)', async () => {
    const { lineaId } = await compraDe2025();

    const cambio = await cambios(async () => {
      await descartar(p, lineaId);
      await volver(lineaId);
      await descartar(p, lineaId);
    });

    expect(cambio).toEqual([-1_000_000, 0, 1_000_000, 0, 0]);
  });
});

async function anularDocumento(documentoId: string): Promise<void> {
  exigir(
    await p.e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Mal',
    }),
  );
}

describe('anular la compra de una línea descartada (caso 12)', () => {
  it.each([
    ['descartada', false],
    ['descartada y devuelta', true],
  ])('%s: cada cuenta queda como antes de comprar', async (_caso, devuelta) => {
    const cambio = await cambios(async () => {
      const { documentoId, lineaId } = await comprar(p, { fecha: HOY });
      await descartar(p, lineaId);
      if (devuelta) await volver(lineaId);
      await anularDocumento(documentoId);
    });

    expect(cambio).toEqual([0, 0, 0, 0, 0]);
  });
});

const reprocesar = async () => exigir(await p.e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar'));

describe('con Contabilidad apagada y al encenderla (caso 17)', () => {
  it('descarte, vuelta, bien de control y nota se contabilizan al reprocesar, y repetir no cambia nada', async () => {
    const { lineaId } = await comprar(p, { fecha: HOY });
    const otra = await comprar(p, { fecha: HOY });
    const tercera = await comprar(p, { fecha: HOY });
    const { activoId } = await capitalizarLinea(p, { lineaId: tercera.lineaId, monto: '10000.00' });
    const antes = await Promise.all(cuentas().map(saldoDeLaCuenta));
    const { cuentaId } = p.e.cuenta;

    await sinModulo({ entorno, cuentaId, modulo: 'contabilidad' }, async () => {
      await descartar(p, lineaId);
      await volver(lineaId);
      await descartar(p, lineaId);
      await capitalizarLinea(p, { lineaId: otra.lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control' });
      const nota = await notaDeCredito(p, tercera.documentoId, { fecha: HOY, marcada: false });
      await capitalizarLinea(p, { lineaId: nota, monto: '-2000.00', activoId });
    });
    await reprocesar();
    const despues = await Promise.all(cuentas().map(saldoDeLaCuenta));
    await reprocesar();

    expect(await Promise.all(cuentas().map(saldoDeLaCuenta))).toEqual(despues);
    // La compra descartada y la de control fueron al gasto; la nota sin marca se quitó del gasto y dejó la puente igual.
    expect(despues.map((saldo, i) => saldo - antes[i]!)).toEqual([-2_000_000, 2_000_000, 0, 0, 0]);
  });
});

describe('volver a contabilizar el mes (caso 18)', () => {
  it('el mes de una salida y el de su vuelta quedan igual', async () => {
    const { lineaId } = await comprar(p, { fecha: HOY });
    await descartar(p, lineaId);
    await volver(lineaId);
    await descartar(p, lineaId);
    const antes = await Promise.all(cuentas().map(saldoDeLaCuenta));
    const vigentes = () =>
      consultar<{ total: string }>(`select count(*)::text as total from contabilidad.partidas
        where estado = 'contabilizada'`);
    const partidas = await vigentes();

    const mes = `/api/contabilidad/periodos/${ANIO}/${Number(HOY.slice(5, 7))}/regenerar`;
    exigir(await p.e.cuenta.propietario.post(mes));

    expect(await Promise.all(cuentas().map(saldoDeLaCuenta))).toEqual(antes);
    expect(await vigentes()).toEqual(partidas);
  });
});

describe('anular un bien de control después de regenerar', () => {
  it('la vuelta encuentra la partida regenerada', async () => {
    const { lineaId } = await comprar(p, { fecha: HOY });
    const datos = { lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control' as const };
    const antes = await Promise.all(cuentas().map(saldoDeLaCuenta));
    const { costoId } = await capitalizarLinea(p, datos);
    const mes = `/api/contabilidad/periodos/${ANIO}/${Number(HOY.slice(5, 7))}/regenerar`;
    exigir(await p.e.cuenta.propietario.post(mes));

    await anularCosto(p, costoId);

    expect(await Promise.all(cuentas().map(saldoDeLaCuenta))).toEqual(antes);
  });
});
