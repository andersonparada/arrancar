/**
 * «Me llegó» (ME-LLEGO, B3): con órdenes al azar y un cierre en medio, la foto del cierre y el kardex a esa fecha no
 * cambian, con promedio y con PEPS.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { loCerrado, MES } from './soporte/escenario-de-cierres-por-facturar.js';
import { bien, EscenarioDeLigas } from './soporte/escenario-de-ligas.js';
import { empezar, ordenar, ORDENES, ORDENES_QUE_AGREGAN } from './soporte/ordenes-al-azar-por-facturar.js';

const entorno = usarEntornoApi();
let promedio: EscenarioDeLigas;
let peps: EscenarioDeLigas;

beforeAll(async () => {
  promedio = await EscenarioDeLigas.preparar(entorno, 'cierresazar');
  peps = await EscenarioDeLigas.preparar(entorno, 'cierresazarpeps');
  await bien(peps.propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' }));
  const clave = 'inventarios.ajustes.aprobar_lo_propio';
  for (const l of [promedio, peps]) await fijarVariable(entorno, l.base, { clave, valor: true });
});

/** Una historia: órdenes, cierre del mes y más órdenes. Devuelve cuántas rechazó la guardia. */
async function historiaConCierre(l: EscenarioDeLigas, semilla: number): Promise<number> {
  const h = await empezar(l, semilla);
  for (let paso = 0; paso < 10; paso++) await ordenar(h, h.al.uno(ORDENES_QUE_AGREGAN)!);
  await bien(cerrarMes(l.propietario, MES));
  const antes = await loCerrado(l, h.articuloId);
  let rechazadas = 0;
  for (let paso = 0; paso < 30; paso++) {
    const respuesta = await ordenar(h, h.al.uno(ORDENES)!);
    if (respuesta?.cuerpo?.error?.mensaje?.includes('esto cambiaría')) rechazadas++;
    expect(await loCerrado(l, h.articuloId), `semilla ${semilla}, paso ${paso}`).toEqual(antes);
  }
  expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
  await bien(reabrirMes(l.propietario, MES));
  return rechazadas;
}

describe.each([
  ['promedio', () => promedio],
  ['PEPS', () => peps],
])('órdenes al azar con un cierre en medio (%s)', (_metodo, escenario) => {
  it('la foto del cierre y el kardex a esa fecha no cambian', async () => {
    let rechazadasPorLaGuardia = 0;
    for (const semilla of [7, 21, 94, 130, 2026])
      rechazadasPorLaGuardia += await historiaConCierre(escenario(), semilla);
    expect(rechazadasPorLaGuardia).toBeGreaterThan(0);
  }, 400_000);
});
