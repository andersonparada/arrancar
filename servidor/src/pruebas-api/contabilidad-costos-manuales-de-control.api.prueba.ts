/**
 * CT-ORI-g: el costo manual de un bien de control, de punta a punta: su partida, su anulación en otro ejercicio y que
 * volver a contabilizar el mes del registro conserve la original. La contabilidad empieza en 2025.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { consultar, HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularCosto,
  armar,
  capitalizarLinea,
  comprar,
  enElInstante,
  enlazar,
  enlazarAjustesYRecuperacion,
  exigir,
  prepararPuente,
  saldoDelEjercicio,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let ajustes: string;
let sueldos: string;

const EN_2025 = '2025-06-15T18:00:00.000Z';

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'manualesdecontrol', { inicioContable: '2025-01-01' });
  ({ ajustes } = await enlazarAjustesYRecuperacion(p));
  sueldos = await crearCuentaDeDetalle(p.e.cuenta.propietario, { codigo: '2.5', nombre: 'Sueldos', resultados: true });
  await enlazar(p, 'costos_manuales_de_activos', { cuentaId: sueldos, llave: 'planilla_de_obra' });
  exigir(await armar(p));
});

async function registrarCostoManual(activoId: string): Promise<string> {
  const pedido = {
    ...{ contrapartida: 'planilla_de_obra', conceptoDeGastoId: p.conceptoDeGastoId, claseDeCosto: 'construccion' },
    ...{ fecha: '2025-06-15', monto: '1000.00', documentoDeSoporte: 'Planilla 1', aplicaAlLibroFiscal: true },
  };
  const ruta = `/api/activos-fijos/activos/${activoId}/costos`;
  exigir(await enElInstante(EN_2025, () => p.e.cuenta.propietario.post(ruta, pedido)), 201);
  const filas = await consultar<{ id: string }>(
    `select id from activos_fijos.costos where documento_de_soporte = 'Planilla 1'`,
  );
  return filas[0]!.id;
}

describe('un costo manual de un bien de control', () => {
  it('anulado en otro ejercicio queda entre ajustes, y volver a contabilizar su mes conserva la original', async () => {
    const { lineaId } = await comprar(p, { fecha: '2025-05-10' });
    const control = { lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control' as const, instante: EN_2025 };
    const { activoId } = await capitalizarLinea(p, control);
    const costoId = await registrarCostoManual(activoId);
    expect(await saldoDeLaCuenta(sueldos)).toBe(-100_000);
    const anio = Number(HOY.slice(0, 4));

    await anularCosto(p, costoId);
    const despues = await Promise.all([sueldos, ajustes].map(saldoDeLaCuenta));
    // El saldo de ajustes queda en cero porque la vuelta carga y abona la misma cuenta: se cuentan sus dos líneas.
    const lineasDeAjustes = () =>
      consultar(`select id from contabilidad.lineas_de_partida where cuenta_id = $1`, [ajustes]);
    expect(await lineasDeAjustes()).toHaveLength(2);
    const mes = '/api/contabilidad/periodos/2025/6/regenerar';
    exigir(await p.e.cuenta.propietario.post(mes));

    expect(await Promise.all([sueldos, ajustes].map(saldoDeLaCuenta))).toEqual(despues);
    expect(despues).toEqual([-100_000, 0]);
    expect(await saldoDelEjercicio(sueldos, 2025)).toBe(-100_000);
    expect(await saldoDelEjercicio(ajustes, anio)).toBe(0);
  });
});
