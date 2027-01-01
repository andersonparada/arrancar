/**
 * CT-ORI-v: al reabrir un año salen también los costos de activos de ese año que se anotaron en el siguiente contra
 * ajustes, y no los costos propios del año siguiente.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { consultar, HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { cerrarAnio, cerrarLosMeses, RUTA_DE_EJERCICIOS } from './soporte/escenario-de-cierre-del-ejercicio.js';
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
let activoId: string;

const ANIO = Number(HOY.slice(0, 4));
const DEL_ANIO_PASADO = `${ANIO - 1}-06-15`;

async function registrarCostoManual(fecha: string, soporte: string): Promise<string> {
  const pedido = {
    ...{ contrapartida: 'planilla_de_obra', claseDeCosto: 'construccion', aplicaAlLibroFiscal: true },
    ...{ fecha, monto: '1000.00', documentoDeSoporte: soporte },
  };
  exigir(await p.e.cuenta.propietario.post(`/api/activos-fijos/activos/${activoId}/costos`, pedido), 201);
  const [costo] = await consultar<{ id: string }>(
    'select id from activos_fijos.costos where documento_de_soporte = $1',
    [soporte],
  );
  return costo!.id;
}

async function enlazarLoDelCierre(): Promise<void> {
  const cuenta = (codigo: string, rubro: string) =>
    crearCuentaDeDetalle(p.e.cuenta.propietario, { codigo, nombre: rubro, rubro: rubro as 'resultados_acumulados' });
  await enlazar(p, 'resultado_del_ejercicio', { cuentaId: await cuenta('6', 'resultado_del_ejercicio') });
  await enlazar(p, 'resultados_acumulados', { cuentaId: await cuenta('7', 'resultados_acumulados') });
}

/** Deja en `p` una empresa nueva con un activo del año pasado y ese año cerrado. */
async function prepararAnioCerrado(usuario: string): Promise<void> {
  p = await prepararPuente(entorno, usuario, { inicioContable: `${ANIO - 1}-01-01` });
  await enlazarAjustesYRecuperacion(p);
  await enlazarLoDelCierre();
  const sueldos = { codigo: '2.5', nombre: 'Sueldos', resultados: true };
  await enlazar(p, 'costos_manuales_de_activos', {
    cuentaId: await crearCuentaDeDetalle(p.e.cuenta.propietario, sueldos),
    llave: 'planilla_de_obra',
  });
  exigir(await armar(p));
  const { lineaId } = await comprar(p, { fecha: `${ANIO - 1}-05-10` });
  ({ activoId } = await capitalizarLinea(p, { lineaId, monto: '10000.00' }));
  await cerrarLosMeses(p.e.cuenta.propietario, ANIO - 1);
  expect((await cerrarAnio(p.e.cuenta.propietario, ANIO - 1)).estado).toBe(200);
}

beforeAll(async () => {
  instalarDestinoFalso();
  await prepararAnioCerrado('reabrirconcostos');
}, 120_000);

describe('reabrir un año con costos anotados en el siguiente', () => {
  it('lista el costo del año registrado y anulado después, y no el del año siguiente', async () => {
    await anularCosto(p, await registrarCostoManual(DEL_ANIO_PASADO, 'Planilla del año pasado'));
    await anularCosto(p, await registrarCostoManual(HOY, 'Planilla de este año'));

    const reapertura = await p.e.cuenta.propietario.post(`${RUTA_DE_EJERCICIOS}/${ANIO - 1}/reabrir`, {
      motivo: 'Corregir el año',
    });

    expect(reapertura.estado, JSON.stringify(reapertura.cuerpo)).toBe(200);
    const listadas = reapertura.cuerpo.reversasEnAjustes as { glosa: string; total: string }[];
    expect(listadas.map(({ total }) => total)).toEqual(['1000.00', '1000.00']);
    expect(listadas.map(({ glosa }) => glosa).join(' | ')).toMatch(/Capitalización.*\|.*anulado/);
  });

  it('a quien solo puede reabrir no le muestra montos ni glosas', async () => {
    expect((await cerrarAnio(p.e.cuenta.propietario, ANIO - 1)).estado).toBe(200);
    const usuario = await crearUsuarioConPermisos(entorno, p.e.cuenta, {
      nombres: 'Mario',
      apellidos: 'Lopez',
      permisos: ['contabilidad.ejercicios.reabrir'],
    });

    const reapertura = await usuario.post(`${RUTA_DE_EJERCICIOS}/${ANIO - 1}/reabrir`, { motivo: 'Corregir el año' });

    expect(reapertura.estado, JSON.stringify(reapertura.cuerpo)).toBe(200);
    const listadas = reapertura.cuerpo.reversasEnAjustes as { glosa: string | null; total: string | null }[];
    expect(listadas.map(({ glosa, total }) => [glosa, total])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(JSON.stringify(reapertura.cuerpo)).not.toContain('1000.00');
  });

  it('no lista los costos de otra empresa', async () => {
    await prepararAnioCerrado('reabrirotraempresa');

    const reapertura = await p.e.cuenta.propietario.post(`${RUTA_DE_EJERCICIOS}/${ANIO - 1}/reabrir`, {
      motivo: 'Corregir el año',
    });

    expect(reapertura.estado, JSON.stringify(reapertura.cuerpo)).toBe(200);
    expect(reapertura.cuerpo.reversasEnAjustes).toEqual([]);
  }, 120_000);
});
