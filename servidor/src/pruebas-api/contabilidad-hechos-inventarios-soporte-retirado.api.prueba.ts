/** Dejar sin soporte un faltante y anular un error de registro después (INV-SF G.4 y G.5), hasta las cuentas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarMeses } from '../modulos/inventarios/dominio/cierre/meses.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, anularAjuste, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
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
let porCerrar = '2025-01-01';

const CUENTAS = ['faltantes', 'noDeducible'] as const;

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'soporteretirado', { inicioDeLaEmpresa: '2025-01-01' });
  aprobador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
    nombres: 'Aprueba retiros',
    apellidos: 'Contables',
    permisos: [
      'inventarios.ajustes.ver',
      'inventarios.ajustes.aprobar',
      'inventarios.ajustes.anular',
      'inventarios.costos.ver',
      'inventarios.bodegas.ver-todas',
    ],
  });
});

async function cerrarHasta(ultimo: string) {
  for (; porCerrar <= ultimo; porCerrar = sumarMeses(porCerrar, 1)) ok(await cerrarMes(h.propietario, porCerrar));
}

/** Entran 10 unidades a Q10.00, faltan las 10 sin soporte y luego se completa: Q100.00 con soporte. */
async function faltanteCompletado(fecha: string) {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
  ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha, causa: 'otra', renglones }), 201);
  const lineas = [{ articuloId, cantidad: '-10', causa: 'robo_o_hurto' }];
  const registrado = await registrarAjuste(h.propietario, { bodegaId: h.e.bodegaId, fecha, lineas });
  ok(await aprobarAjuste(aprobador, registrado.cuerpo.id));
  const ajusteId = registrado.cuerpo.id as string;
  const lineaId = registrado.cuerpo.lineas[0].id as string;
  const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte-posterior?soporteNumero=MP-1`;
  ok(await aprobador.subirImagen('POST', ruta, await crearImagenPng()));
  const [movimiento] = await comoPropietario<{ id: string }>(
    'select movimiento_id as id from inventarios.lineas_de_ajuste where id = $1',
    [lineaId],
  );
  return { articuloId, ajusteId, lineaId, movimientoId: movimiento!.id };
}

async function corregirCuatro(de: { articuloId: string; movimientoId: string }, fecha: string) {
  const linea = {
    articuloId: de.articuloId,
    cantidad: '4',
    causa: 'error_de_registro',
    movimientoDeOrigenId: de.movimientoId,
  };
  const registrado = await registrarAjuste(h.propietario, { bodegaId: h.e.bodegaId, fecha, lineas: [linea] });
  ok(registrado, 201);
  ok(await aprobarAjuste(aprobador, registrado.cuerpo.id));
  return registrado.cuerpo.id as string;
}

const dejarSin = async (de: { ajusteId: string; lineaId: string }) => {
  const ruta = `${AJUSTES}/${de.ajusteId}/lineas/${de.lineaId}/dejar-sin-soporte`;
  const respuesta = await aprobador.post(ruta, { motivo: 'El acta no sirve' });
  ok(respuesta);
  return respuesta.cuerpo.avisos as string[];
};

const glosas = async () =>
  (
    await comoPropietario<{ glosa: string }>(
      `select glosa from contabilidad.partidas where empresa_id = $1 and glosa like '%sin soporte%'`,
      [h.e.cuenta.empresaId],
    )
  ).map(({ glosa }) => glosa);

describe('un año anterior', () => {
  it('no mueve las cuentas y lo avisa al retirar y en el cierre', async () => {
    const anterior = await faltanteCompletado('2025-06-05');
    let avisos: string[] = [];

    const cambios = await h.cambios([...CUENTAS], async () => {
      avisos = await dejarSin(anterior);
    });

    expect(cambios).toEqual([0, 0]);
    expect(avisos).toContainEqual(expect.stringContaining('año anterior'));
    const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
    const { cuerpo } = await h.propietario.post(`${mes}/revision`);
    expect(cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'soportes_retirados_de_ejercicio_anterior', nivel: 'aviso' }),
    );
  });
});

// Va al final: cierra meses de Inventarios.
describe('mismo año, con el mes cerrado', () => {
  relojDeLaAplicacionEn();

  it('pasa solo lo que sigue faltando, y al anular el error de registro pasa el resto', async () => {
    const faltante = await faltanteCompletado('2026-04-05');
    await cerrarHasta('2026-04-01');
    const error = await corregirCuatro(faltante, '2026-05-05');

    const alRetirar = await h.cambios([...CUENTAS], async () => void (await dejarSin(faltante)));
    const alAnular = await h.cambios([...CUENTAS], async () => ok(await anularAjuste(aprobador, error)));

    expect(alRetirar).toEqual([-6_000, 6_000]);
    // Vuelven los Q40.00 a la cuenta con soporte, que es la que el error abonó, y de ahí pasan a la de hoy.
    expect(alAnular).toEqual([0, 4_000]);
    expect(await glosas()).toEqual(
      expect.arrayContaining([
        'Faltante de inventario que quedó sin soporte',
        'Faltante de inventario que quedó sin soporte, al anular una corrección',
      ]),
    );
    expect(await h.hechosConError()).toEqual([]);
  });
});
