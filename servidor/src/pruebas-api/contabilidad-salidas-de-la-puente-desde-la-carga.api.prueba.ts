/**
 * CT-ORI-g con la empresa y la contabilidad desde el mismo día y la carga abierta: las causas al descartar antes de armar
 * la apertura (compra y nota) y C-8, la nota sin marca que no se aplica a un activo antes del inicio de la empresa. Las
 * pruebas van en orden: la última cierra la carga y revisa la cuadratura.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { capitalizar } from './soporte/escenario-de-bandeja-de-activos.js';
import { cargarSaldo } from './soporte/escenario-de-saldos-de-activos.js';
import {
  capitalizarLinea,
  carga,
  comprar,
  descartar,
  devolver,
  enElInstante,
  enlazarAjustesYRecuperacion,
  exigir,
  notaDeCredito,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentecausas', { desdeLaCarga: true });
  ({ recuperacion } = await enlazarAjustesYRecuperacion(p));
});

let recuperacion: string;
const cuentas = () => [p.cuentas.puente, p.cuentas.gasto, p.cuentas.transitoria, recuperacion];

async function cambios(hacer: () => Promise<unknown>): Promise<number[]> {
  const antes = await Promise.all(cuentas().map(saldoDeLaCuenta));
  await hacer();
  return (await Promise.all(cuentas().map(saldoDeLaCuenta))).map((saldo, i) => saldo - antes[i]!);
}

describe('las causas antes de armar la apertura', () => {
  relojDeLaAplicacionEn();

  it('«Ya está en los saldos iniciales» va a la transitoria sin tocar el gasto, y devolver la deshace', async () => {
    const { lineaId } = await comprar(p);
    const enSaldos = { ...p, causa: 'saldos_iniciales' as const };

    expect(await cambios(() => descartar(enSaldos, lineaId))).toEqual([-1_000_000, 0, 1_000_000, 0]);
    expect(await cambios(async () => exigir(await devolver(p, lineaId)))).toEqual([1_000_000, 0, -1_000_000, 0]);
  });

  it.each([
    ['saldos_iniciales' as const, [200_000, 0, -200_000, 0]],
    // La factura es del año anterior, pero su gasto entró el día del inicio de la empresa: la nota lo rebaja (CT-FI, A6).
    ['gasto' as const, [200_000, -200_000, 0, 0]],
  ])('la nota de crédito marcada, con la causa %s, y su devolución', async (causa, esperado) => {
    const factura = await comprar(p);
    const notaId = await notaDeCredito(p, factura.documentoId);

    expect(await cambios(() => descartar({ ...p, causa }, notaId))).toEqual(esperado);
    expect(await cambios(async () => exigir(await devolver(p, notaId)))).toEqual(esperado.map((monto) => -monto || 0));
  });
});

/** Una obra cargada como saldo inicial: ya admite costos desde la bandeja. */
const obraDeSaldoInicial = async () => {
  const obra = await cargarSaldo(p.e.cuenta, p.e.claseVehiculosId, {
    ...{ descripcion: 'Obra', enConstruccion: true, fechaDeAdquisicion: '2025-01-15', fechaDeInicioDeUso: null },
    ...{ costo: '1000.00', depreciacionAcumuladaContable: '0.00', depreciacionAcumuladaFiscal: '0.00' },
    vidaUtilRestanteMeses: null,
  });
  return obra.activoId as string;
};

describe('la nota sin marca antes del inicio de la empresa (C-8)', () => {
  it('se rechaza el día anterior, se acepta el mismo día y la cuadratura queda sin diferencia', async () => {
    const factura = await comprar(p);
    const activoId = await obraDeSaldoInicial();
    await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00', activoId });
    const notaId = await notaDeCredito(p, factura.documentoId, { marcada: false });
    const aplicar = (instante: string) =>
      enElInstante(instante, () => capitalizar(p.e, [{ lineaId: notaId, monto: '-2000.00', activoId }]));

    const antes = await aplicar('2025-12-31T18:00:00.000Z');
    const elDia = await aplicar('2026-01-01T18:00:00.000Z');

    expect(antes.cuerpo.error).toMatchObject({
      codigo: 'nota_antes_de_su_fecha',
      mensaje: expect.stringContaining('cuenta desde el 01/01/2026, el inicio de la empresa.'),
    });
    exigir(elDia, 201);
    exigir(await carga(p, 'cerrar'));
    exigir(await p.e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar'));
    const revision = await p.e.cuenta.propietario.post(`${deMes(1, 2026)}/revision`);
    const diferencias = (revision.cuerpo.hallazgos as { codigo: string; mensaje: string }[]).filter(
      ({ codigo, mensaje }) => codigo === 'cuadratura_con_diferencia' && mensaje.includes('Puente'),
    );
    expect(diferencias).toEqual([]);
  });
});
