import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { prepararContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, semana } from './planilla-planillas.soporte.js';
import {
  FIN_UNO,
  finiquitoCalculado,
  ordinaria,
  prepararCifra,
  reingresar,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { aprobar, calcular, pagoDeBono } from './planilla-doble-pago-de-prestaciones.soporte.js';

/**
 * PL-20b: quien volvió cuando el período del Bono 14 ya había cerrado no puede cobrar otra vez a mano, sin motivo, lo que
 * le pagó el finiquito de la relación anterior, haya conservado o no la antigüedad.
 */
const entorno = usarEntornoApi();

/** Las semanas del 6, 13 y 20 de julio de 2026. */
const [REGRESO, SEGUNDA, TERCERA] = [18, 19, 20];

async function recontratada(nombre: string, usuario: string, antiguedad?: string): Promise<ContabilidadDePlanilla> {
  await prepararCifra(entorno, `Acuerdo de prueba ${usuario}`);
  const contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre, usuario });
  await ordinaria(contabilidad, 0);
  await terminar(contabilidad, FIN_UNO);
  const finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
  expect((await aprobar(contabilidad, finiquito)).estado).toBe(200);
  await reingresar(contabilidad, {
    desde: semana(REGRESO).desde,
    antiguedadDesde: antiguedad ?? semana(REGRESO).desde,
  });
  return contabilidad;
}

/** La ordinaria de la semana `n` de la relación nueva con un Bono 14 a mano; devuelve lo que responde aprobarla. */
async function pagarAMano(contabilidad: ContabilidadDePlanilla, n: number, periodoDePrestacion?: string) {
  const { cuenta, escenario } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const pago = await pagoDeBono(contabilidad, { monto: '10.00', fecha: semana(n).desde });
  const registrada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [{ ...pago, ...(periodoDePrestacion && { periodoDePrestacion }) }],
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  await calcular(contabilidad, planilla.id);
  return aprobar(contabilidad, planilla.id);
}

const pideMotivo = (respuesta: Awaited<ReturnType<typeof aprobar>>) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
  expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
};

describe('recontratada después del cierre del período, sin conservar antigüedad', () => {
  let contabilidad: ContabilidadDePlanilla;

  beforeAll(async () => {
    contabilidad = await recontratada('Regreso', 'bonoregreso');
  });

  it('el pago a mano de lo que ya pagó el finiquito pide motivo', async () => {
    pideMotivo(await pagarAMano(contabilidad, REGRESO));
  });

  it('de un período que ninguna relación toca, solo el segundo pago pide motivo', async () => {
    const primero = await pagarAMano(contabilidad, SEGUNDA, '2023-07-01');
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    pideMotivo(await pagarAMano(contabilidad, TERCERA, '2023-07-01'));
  });
});

describe('recontratada después del cierre del período, con la antigüedad conservada', () => {
  it('el pago a mano de lo que ya pagó el finiquito pide motivo', async () => {
    const contabilidad = await recontratada('Regreso con antigüedad', 'bonoantiguedad', '2025-01-01');
    pideMotivo(await pagarAMano(contabilidad, REGRESO));
  });
});
