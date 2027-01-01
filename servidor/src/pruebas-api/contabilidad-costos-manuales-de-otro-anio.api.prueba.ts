/**
 * CT-ORI-l de punta a punta: un costo manual de un activo del balance con fecha del año pasado, registrado y anulado hoy.
 * Los sueldos de este año no se mueven, el mes lo avisa y volver a contabilizarlo repite las mismas partidas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { consultar, HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import {
  anularCosto,
  armar,
  capitalizarLinea,
  comprar,
  enlazar,
  enlazarAjustesYRecuperacion,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let ajustes: string;
let sueldos: string;

const ANIO = Number(HOY.slice(0, 4));
const MES = Number(HOY.slice(5, 7));
const DEL_ANIO_PASADO = `${ANIO - 1}-06-15`;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'manualesdeotroanio', { inicioContable: `${ANIO - 1}-01-01` });
  ({ ajustes } = await enlazarAjustesYRecuperacion(p));
  sueldos = await crearCuentaDeDetalle(p.e.cuenta.propietario, { codigo: '2.5', nombre: 'Sueldos', resultados: true });
  await enlazar(p, 'costos_manuales_de_activos', { cuentaId: sueldos, llave: 'planilla_de_obra' });
  exigir(await armar(p));
});

async function registrarCostoManual(activoId: string, fecha = DEL_ANIO_PASADO, soporte = 'Planilla 1') {
  const pedido = {
    ...{ contrapartida: 'planilla_de_obra', claseDeCosto: 'construccion', aplicaAlLibroFiscal: true },
    ...{ fecha, monto: '1000.00', documentoDeSoporte: soporte },
  };
  const ruta = `/api/activos-fijos/activos/${activoId}/costos`;
  exigir(await p.e.cuenta.propietario.post(ruta, pedido), 201);
  const filas = await consultar<{ id: string }>(`select id from activos_fijos.costos where documento_de_soporte = $1`, [
    soporte,
  ]);
  return filas[0]!.id;
}

/** Las líneas de las partidas vigentes que tocan sueldos o ajustes: la cuenta y el Debe menos Haber. */
const lineas = async () =>
  (
    await comoPropietario<{ cuenta_id: string; saldo: string }>(
      `select l.cuenta_id, (l.debe - l.haber)::text as saldo from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id
        where p.estado = 'contabilizada' and l.cuenta_id = any($1) order by saldo, l.cuenta_id`,
      [[sueldos, ajustes]],
    )
  ).map(({ cuenta_id: cuentaId, saldo }) => [cuentaId === ajustes ? 'ajustes' : 'sueldos', saldo]);

describe('un costo manual del año pasado en un activo del balance', () => {
  it('se registra y se anula contra ajustes, avisa en el mes y volver a contabilizar no cambia nada', async () => {
    const { lineaId } = await comprar(p, { fecha: `${ANIO - 1}-05-10` });
    const { activoId } = await capitalizarLinea(p, { lineaId, monto: '10000.00' });

    const costoId = await registrarCostoManual(activoId);
    expect(await lineas()).toEqual([['ajustes', '-1000.00']]);
    await anularCosto(p, costoId);

    const despues = await lineas();
    expect(despues).toEqual([
      ['ajustes', '-1000.00'],
      ['ajustes', '1000.00'],
    ]);
    expect(await saldoDeLaCuenta(sueldos)).toBe(0);
    const { hallazgos } = await revisar(p.e.cuenta.propietario, MES, ANIO);
    expect(hallazgos.map((h: { codigo: string }) => h.codigo)).toContain('costos_de_activos_de_ejercicio_anterior');
    exigir(await p.e.cuenta.propietario.post(`/api/contabilidad/periodos/${ANIO}/${MES}/regenerar`));
    expect(await lineas()).toEqual(despues);
  });
});

describe('el enlace de la procedencia cambió entre el registro y la anulación (CT-ORI-v)', () => {
  it('anular vuelve a la cuenta que registró el costo', async () => {
    const { lineaId } = await comprar(p, { fecha: `${ANIO - 1}-05-11`, total: '5600.00' });
    const { activoId } = await capitalizarLinea(p, { lineaId, monto: '5000.00' });
    const costoId = await registrarCostoManual(activoId, HOY, 'Planilla 2');
    const otra = await crearCuentaDeDetalle(p.e.cuenta.propietario, {
      codigo: '7',
      nombre: 'Por asignar',
      rubro: 'otros_activos',
    });
    await enlazar(p, 'costos_manuales_de_activos', { cuentaId: otra, llave: 'planilla_de_obra' });

    await anularCosto(p, costoId);

    expect([await saldoDeLaCuenta(sueldos), await saldoDeLaCuenta(otra)]).toEqual([0, 0]);
  });
});
