/**
 * Un ajuste que corrige dos salidas es todo o nada (CT-INV-a): con el origen de una sin contabilizar no queda ninguna de
 * sus partidas. Con la base real, porque lo que deshace es el punto de guardado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste, salidaEspecial } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { comprar } from './soporte/escenario-de-notas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { primerDiaDelMes, sumarMeses } from '../modulos/inventarios/dominio/cierre/meses.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

/** Una salida a gasto (contabilizada) y una donación sin enlace (con error), las dos en un mes ya cerrado. */
async function prepararSalidas(): Promise<string[]> {
  await comprar(h.e, h.e.articuloId, { cantidad: '10', costo: 1000, dias: 45 });
  const fecha = haceDias(40);
  const renglones = [{ articuloId: h.e.articuloId, cantidad: '4' }];
  const gasto = await salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha, renglones });
  expect(gasto.estado, JSON.stringify(gasto.cuerpo)).toBe(201);
  const donacion = await salidaEspecial(h.propietario, {
    ...{ bodegaId: h.e.bodegaId, fecha, articuloId: h.e.articuloId, cantidad: '2', causa: 'donacion' },
  });
  expect(donacion.estado, JSON.stringify(donacion.cuerpo)).toBe(201);
  for (let mes = '2026-01-01'; mes <= primerDiaDelMes(fecha); mes = sumarMeses(mes, 1)) {
    expect((await cerrarMes(h.propietario, mes)).estado).toBe(200);
  }
  return [gasto.cuerpo.renglones[0].movimientoId, donacion.cuerpo.renglones[0].movimientoId];
}

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvcorr');
  const [delGasto, deLaDonacion] = await prepararSalidas();
  const aprobador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
    nombres: 'Aprueba dos',
    apellidos: 'Correcciones',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
  const linea = (cantidad: string, movimientoDeOrigenId: string) => ({
    ...{ articuloId: h.e.articuloId, causa: 'error_de_registro', cantidad, movimientoDeOrigenId },
  });
  const ajuste = await registrarAjuste(h.propietario, {
    ...{ bodegaId: h.e.bodegaId, fecha: HOY, lineas: [linea('4', delGasto!), linea('2', deLaDonacion!)] },
  });
  expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
  const aprobado = await aprobarAjuste(aprobador, ajuste.cuerpo.id as string);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
});

const hechoDelAjuste = () =>
  comoPropietario<{ estado: string; error_codigo: string | null }>(
    `select h.estado, h.error_codigo from contabilidad.hechos h
      where h.empresa_id = $1 and h.nombre = 'inventarios.ajuste_aprobado'`,
    [h.e.cuenta.empresaId],
  );

/** Las partidas que dejó el hecho del ajuste; su origen es el documento del kardex, no el ajuste. */
const partidasDelAjuste = async () => {
  const filas = await comoPropietario<{ id: string }>(
    `select p.id from contabilidad.partidas p
       join contabilidad.hechos h on h.evento_id = p.hecho_evento_id and h.empresa_id = p.empresa_id
      where h.empresa_id = $1 and h.nombre = 'inventarios.ajuste_aprobado' and p.estado = 'contabilizada'`,
    [h.e.cuenta.empresaId],
  );
  return filas.length;
};

describe('un ajuste que corrige dos documentos', () => {
  it('si un origen espera, queda origen_por_contabilizar y sin ninguna partida', async () => {
    expect(await hechoDelAjuste()).toEqual([{ estado: 'con_error', error_codigo: 'origen_por_contabilizar' }]);
    expect(await partidasDelAjuste()).toBe(0);
  });

  it('con los dos orígenes contabilizados quedan las dos partidas', async () => {
    await enlazar(h.propietario, 'donaciones_y_muestras', { cuentaId: h.cuentas.faltantes });

    const reproceso = await h.propietario.post('/api/contabilidad/hechos/reprocesar', {});
    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBeLessThan(300);

    expect(await hechoDelAjuste()).toEqual([{ estado: 'contabilizado', error_codigo: null }]);
    expect(await partidasDelAjuste()).toBe(2);
    expect(await saldoDeLaCuenta(h.cuentas.inventario)).toBe(100_000);
  });
});
