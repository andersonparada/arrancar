/** PL-20c-1: temporada terminada en marzo sin finiquito, recontratación y Bono 14 pagado antes del finiquito tardío. */
import { beforeAll, describe, expect, it } from 'vitest';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { MOTIVO_DE_DATOS, aprobarBono, prepararBono, recibosDelBono } from './planilla-bono-14.soporte.js';
import { MOTIVO_DE_MAS, aprobar, complementariaConBono } from './planilla-doble-pago-de-prestaciones.soporte.js';
import {
  FIN_UNO,
  finiquitoCalculado,
  ordinaria,
  prepararCifra,
  reingresar,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let ultimaOrdinaria: string;
let pagadoEnElBono: string;

beforeAll(async () => {
  await prepararCifra(entorno, 'Acuerdo bono temporadas');
  contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre: 'Temporadas', usuario: 'bonotemporadas' });
  await terminar(contabilidad, FIN_UNO);
  await ordinaria(contabilidad, 0);
  await reingresar(contabilidad, { antiguedadDesde: '2026-03-02' });
  ultimaOrdinaria = await ordinaria(contabilidad, 1);
  const [planillaId] = (await prepararBono(contabilidad)) as [string];
  const aprobada = await aprobarBono(contabilidad, planillaId, { motivoDatosIncompletos: MOTIVO_DE_DATOS });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  pagadoEnElBono = (await recibosDelBono(contabilidad, planillaId))[0]!.neto;
});

describe('después del Bono 14 de la segunda temporada', () => {
  it('un pago a mano del mismo período pide motivo, y con él se aprueba', async () => {
    const id = await complementariaConBono(contabilidad, { originalId: ultimaOrdinaria, monto: '10.00' });
    const respuesta = await aprobar(contabilidad, id);

    expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
    const conMotivo = await aprobar(contabilidad, id, { motivoPrestacionDeMas: MOTIVO_DE_MAS });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
  });

  it('el finiquito tardío de la primera resta lo de la planilla de Bono 14 y lo pagado a mano', async () => {
    const finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
    const computos = (
      await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`)
    ).cuerpo as { prestacion: string; periodoDePrestacion: string; yaPagado: string }[];
    const bono = computos.find((c) => c.prestacion === 'bono_14' && c.periodoDePrestacion === '2025-07-01');

    expect(Number(bono?.yaPagado)).toBeCloseTo(Number(pagadoEnElBono) + 10, 2);
  });
});
