/** El soporte que llega después de aprobado el faltante (CT-INV-b §9), hasta las cuentas y el cierre, con la base real. */
import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarMeses } from '../modulos/inventarios/dominio/cierre/meses.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, registrarAjuste, type LineaDePrueba } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let aprobador: ClienteApi;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'soportecontable', { inicioDeLaEmpresa: '2025-01-01' });
  aprobador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
    nombres: 'Aprueba soportes',
    apellidos: 'Contables',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
});

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

let porCerrar = '2025-01-01';

/** Los meses de Inventarios se cierran en orden: cierra los que falten hasta `ultimo`. */
async function cerrarHasta(ultimo: string) {
  for (; porCerrar <= ultimo; porCerrar = sumarMeses(porCerrar, 1)) ok(await cerrarMes(h.propietario, porCerrar), 200);
}

/** Entran 10 unidades a Q10.00 y faltan `cantidad` sin soporte. */
async function faltante(cantidad: string, fecha: string) {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
  ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha, causa: 'otra', renglones }));
  const lineas = [{ articuloId, cantidad: `-${cantidad}`, causa: 'robo_o_hurto' }];
  const registrado = await registrarAjuste(h.propietario, { bodegaId: h.e.bodegaId, fecha, lineas });
  ok(registrado);
  ok(await aprobarAjuste(aprobador, registrado.cuerpo.id), 200);
  const [movimiento] = await comoPropietario<{ id: string }>(
    'select movimiento_id as id from inventarios.lineas_de_ajuste where ajuste_id = $1',
    [registrado.cuerpo.id],
  );
  const ajusteId = registrado.cuerpo.id as string;
  return { articuloId, ajusteId, lineaId: registrado.cuerpo.lineas[0].id as string, movimientoId: movimiento!.id };
}

async function completar(de: { ajusteId: string; lineaId: string }) {
  const ruta = `${AJUSTES}/${de.ajusteId}/lineas/${de.lineaId}/soporte-posterior?soporteNumero=MP-1`;
  const respuesta = await aprobador.subirImagen('POST', ruta, await crearImagenPng());
  ok(respuesta, 200);
  return respuesta.cuerpo;
}

const hallazgosDeSoporte = async () => {
  const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
  const { cuerpo } = await h.propietario.post(`${mes}/revision`);
  return (cuerpo.hallazgos as { codigo: string; mensaje: string; nivel: string }[]).filter(
    ({ codigo }) => codigo === 'soportes_de_ejercicio_anterior',
  );
};

async function movimientosDeLasLineas(ajusteId: string): Promise<(string | null)[]> {
  const filas = await comoPropietario<{ id: string | null }>(
    'select movimiento_id as id from inventarios.lineas_de_ajuste where ajuste_id = $1 order by orden',
    [ajusteId],
  );
  return filas.map(({ id }) => id);
}

/** Deja las líneas como estaban antes de la `0033` y vuelve a correr su emparejamiento. */
async function emparejarComoLaMigracion(ajusteId: string): Promise<(string | null)[]> {
  const ruta = '../modulos/inventarios/migraciones/0033_ct_inv_movimiento_y_soporte_del_ajuste.sql';
  const migracion = await readFile(new URL(ruta, import.meta.url), 'utf8');
  const emparejamiento = migracion.split('--> statement-breakpoint').find((parte) => parte.includes('WITH lineas'))!;
  const disparador = (accion: string) =>
    comoPropietario(`alter table inventarios.lineas_de_ajuste ${accion} trigger lineas_de_ajuste_movimiento_fijo`, []);
  await disparador('disable');
  await comoPropietario('update inventarios.lineas_de_ajuste set movimiento_id = null where ajuste_id = $1', [
    ajusteId,
  ]);
  await comoPropietario(emparejamiento, []);
  await disparador('enable');
  return movimientosDeLasLineas(ajusteId);
}

/** Dos líneas iguales, con acta y archivo solo en la segunda; devuelve sus movimientos en el orden de las líneas. */
async function aprobarConSoporteEnLaSegunda(linea: LineaDePrueba, fecha: string): Promise<string[]> {
  const lineas = [linea, { ...linea, soporteNumero: 'Denuncia 7' }];
  const registrado = await registrarAjuste(h.propietario, { bodegaId: h.e.bodegaId, fecha, lineas });
  ok(registrado);
  const ruta = `${AJUSTES}/${registrado.cuerpo.id}/lineas/${registrado.cuerpo.lineas[1].id}/soporte`;
  ok(await h.propietario.subirImagen('POST', ruta, await crearImagenPng()), 200);
  const cambios = await h.cambios(['faltantes', 'noDeducible'], async () =>
    ok(await aprobarAjuste(aprobador, registrado.cuerpo.id), 200),
  );
  expect(cambios).toEqual([1_000, 1_000]);
  return (await movimientosDeLasLineas(registrado.cuerpo.id)) as string[];
}

describe('un año anterior', () => {
  it('no mueve las cuentas, lo avisa al completar y en el cierre', async () => {
    const anterior = await faltante('3', '2025-06-05');
    let avisos: string[] = [];

    const cambios = await h.cambios(['faltantes', 'noDeducible'], async () => {
      avisos = (await completar(anterior)).avisos;
    });

    expect(cambios).toEqual([0, 0]);
    expect(avisos).toEqual([expect.stringContaining('año anterior')]);
    expect(await hallazgosDeSoporte()).toMatchObject([
      {
        nivel: 'aviso',
        mensaje: expect.stringContaining('1 faltante o pérdida de un año anterior recibió su soporte'),
      },
    ]);
  });
});

describe('dos faltantes iguales', () => {
  it('cada línea queda con su propio movimiento', async () => {
    const articuloId = await crearArticulo(h.propietario, h.e.referencias);
    const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
    ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha: '2026-06-01', causa: 'otra', renglones }));
    const linea = { articuloId, cantidad: '-1', causa: 'robo_o_hurto' };
    const registrado = await registrarAjuste(h.propietario, {
      bodegaId: h.e.bodegaId,
      fecha: '2026-06-05',
      lineas: [linea, linea],
    });
    ok(registrado);
    ok(await aprobarAjuste(aprobador, registrado.cuerpo.id), 200);

    const alAprobar = await movimientosDeLasLineas(registrado.cuerpo.id);

    expect(new Set(alAprobar).size).toBe(2);
    expect(await emparejarComoLaMigracion(registrado.cuerpo.id)).toEqual(alAprobar);
  });

  it('con soporte en uno solo, corregir cada uno va a su cuenta', async () => {
    const articuloId = await crearArticulo(h.propietario, h.e.referencias);
    const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
    ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha: '2026-02-01', causa: 'otra', renglones }));
    const linea = { articuloId, cantidad: '-1', causa: 'robo_o_hurto' };
    // El soporte va en la segunda: quien tome «la primera que se parezca» se equivoca.
    const conSoporte = await aprobarConSoporteEnLaSegunda(linea, '2026-02-05');
    await cerrarHasta('2026-02-01');
    const corregir = async (movimientoDeOrigenId: string) => {
      const error = { articuloId, cantidad: '1', causa: 'error_de_registro', movimientoDeOrigenId };
      const datos = { bodegaId: h.e.bodegaId, fecha: '2026-03-05', lineas: [error] };
      const registrado = await registrarAjuste(h.propietario, datos);
      ok(registrado);
      return h.cambios(['faltantes', 'noDeducible'], async () =>
        ok(await aprobarAjuste(aprobador, registrado.cuerpo.id), 200),
      );
    };

    expect(await corregir(conSoporte[0]!)).toEqual([0, -1_000]);
    expect(await corregir(conSoporte[1]!)).toEqual([-1_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});

// Va al final: cierra meses de Inventarios y después no se puede registrar en ellos.
describe('mismo ejercicio, con el mes de Inventarios cerrado', () => {
  relojDeLaAplicacionEn();

  it('mueve lo vigente del faltante, sin lo que un error de registro ya devolvió', async () => {
    const primero = await faltante('5', '2026-04-05');
    // Sigue desde lo que la prueba anterior dejó cerrado; sola, cierra desde el primer mes.
    await cerrarHasta('2026-04-01');
    const error = { articuloId: primero.articuloId, cantidad: '2', causa: 'error_de_registro' };
    const correccion = await registrarAjuste(h.propietario, {
      bodegaId: h.e.bodegaId,
      fecha: '2026-05-05',
      lineas: [{ ...error, movimientoDeOrigenId: primero.movimientoId }],
    });
    ok(correccion);
    ok(await aprobarAjuste(aprobador, correccion.cuerpo.id), 200);

    // De los Q50.00 faltan Q30.00: solo eso pasa de «sin soporte» a «con soporte».
    const cambios = await h.cambios(['faltantes', 'noDeducible'], () => completar(primero));

    expect(cambios).toEqual([3_000, -3_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
