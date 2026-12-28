import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario, funcionInterna, sinDisparador } from './soporte/consultas-de-propietario.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, novedadDeDias } from './planilla-planillas.soporte.js';
import { ordinaria, preparar, recibosDelFiniquito, terminar } from './planilla-finiquito-dos-relaciones.soporte.js';
import { finiquitoCalculado } from './planilla-finiquito-dos-relaciones.soporte.js';
import { anular, personaTomada, pendiente, unRato } from './planilla-doble-pago-de-prestaciones.soporte.js';
import {
  FECHA_DE_PAGO,
  MOTIVO_DE_DATOS,
  PERIODO_DEL_BONO,
  RUTA_DEL_BONO,
  aprobarBono,
  prepararBono,
  recibosDelBono,
  resumenDelBono,
} from './planilla-bono-14.soporte.js';

/** PL-20c-1: la planilla de Bono 14 de punta a punta. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let planillaId: string;

interface Provision {
  calculado: string;
  yaPagado: string;
  provisionado: string;
  diferencia: string;
}

const provisionDelResumen = async (): Promise<Provision> => (await resumenDelBono(contabilidad)).grupos[0].personas[0];

/** Lo que faltaba de provisión antes de pagar: pagar no lo cambia. */
let antesDePagar: Provision;

beforeAll(async () => {
  contabilidad = await preparar(entorno, { nombre: 'Bono', usuario: 'bonocatorce', fuente: 'Acuerdo bono 14' });
  await ordinaria(contabilidad, 1);
});

describe('antes de preparar', () => {
  it('el resumen dice a quién se le paga y no crea nada', async () => {
    const resumen = await resumenDelBono(contabilidad);

    expect(resumen).toMatchObject({ periodo: PERIODO_DEL_BONO, hasta: '2026-06-30', estimado: false });
    expect(resumen.grupos[0].planillas).toEqual([]);
    expect(resumen.grupos[0].personas[0]).toMatchObject({ estado: 'por_pagar', aPagar: expect.any(String) });
  });

  it('un período que todavía no cierra no se prepara', async () => {
    const respuesta = await contabilidad.cuenta.propietario.post(RUTA_DEL_BONO, { periodo: '2099-07-01' });

    expect(respuesta.cuerpo.error.codigo).toBe('periodo_de_prestacion_abierto');
  });

  it('un período que no empieza el 1 de julio o un pago antes del 1 de julio no se admiten', async () => {
    const { propietario } = contabilidad.cuenta;
    const otroPeriodo = await propietario.post(RUTA_DEL_BONO, { periodo: '2025-06-01' });
    const antes = await propietario.post(RUTA_DEL_BONO, { periodo: PERIODO_DEL_BONO, fechaDePago: '2026-06-30' });

    expect(otroPeriodo.estado).toBe(400);
    expect(antes.estado, JSON.stringify(antes.cuerpo)).toBeGreaterThanOrEqual(400);
  });
});

describe('preparar', () => {
  beforeAll(async () => {
    [planillaId] = (await prepararBono(contabilidad)) as [string];
  });

  it('deja una planilla calculada por grupo, con solo la línea del Bono 14 y sin días', async () => {
    const [recibo] = await recibosDelBono(contabilidad, planillaId);

    expect(recibo).toMatchObject({ diasPagados: '0.00' });
    expect(recibo!.lineas.map(({ naturaleza }) => naturaleza)).toEqual(['bono_14']);
    expect(Number(recibo!.neto)).toBeGreaterThan(0);
  });

  it('preparar otra vez reutiliza la que está sin aprobar', async () => {
    expect(await prepararBono(contabilidad)).toEqual([planillaId]);
  });

  it('no admite novedades', async () => {
    const respuesta = await contabilidad.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
      novedades: [novedadDeDias(contabilidad.escenario, FECHA_DE_PAGO)],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
  });

  it('un ajuste solo baja lo calculado', async () => {
    const [recibo] = await recibosDelBono(contabilidad, planillaId);
    const [linea] = recibo!.lineas;
    const ajustar = (monto: string) =>
      contabilidad.cuenta.propietario.patch(
        `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo!.id}/lineas/${linea!.id}`,
        { monto, motivo: 'Ajuste de la prueba del Bono 14' },
      );
    const sube = await ajustar('99999.00');
    const baja = await ajustar('1.00');

    expect(sube.estado, JSON.stringify(sube.cuerpo)).toBe(400);
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(200);
  });
});

describe('aprobar', () => {
  it('con datos incompletos pide un motivo y lo deja en la auditoría', async () => {
    const revision = await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/revision`);
    antesDePagar = await provisionDelResumen();
    const sinMotivo = await aprobarBono(contabilidad, planillaId);
    const conMotivo = await aprobarBono(contabilidad, planillaId, { motivoDatosIncompletos: MOTIVO_DE_DATOS });

    expect(revision.cuerpo).toMatchObject({ exigeMotivoDatosIncompletos: true });
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_datos_incompletos_requerido');
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    const [entrada] = await comoPropietario<{ anterior: { motivo: string } }>(
      "select anterior from core.auditoria where registro_id = $1 and accion = 'confirmar'",
      [planillaId],
    );
    expect(entrada?.anterior.motivo).toBe(MOTIVO_DE_DATOS);
  });

  it('lo cargado a la provisión se resta: la diferencia no cambia al pagar', async () => {
    const despues = await provisionDelResumen();

    expect(Number(antesDePagar.provisionado)).toBeGreaterThan(1);
    expect(Number(despues.provisionado)).toBeCloseTo(Number(antesDePagar.provisionado) - 1, 2);
    expect(despues.diferencia).toBe(antesDePagar.diferencia);
  });

  it('aunque el recibo diga que cotiza, no entra en la declaración del IGSS de julio', async () => {
    await sinDisparador('planilla.recibos', 'proteger_planilla_cerrada', () =>
      comoPropietario('update planilla.recibos set cotiza_igss = true, afiliado_igss = true where planilla_id = $1', [
        planillaId,
      ]),
    );
    const declarados = await funcionInterna(
      contabilidad.cuenta.empresaId,
      'select coalesce(sum(trabajadores), 0)::int as r from planilla.resumen_para_declarar($1::date)',
      ['2026-07-01'],
    );

    expect(declarados).toBe(0);
  });

  it('pagado completo, preparar de nuevo no crea nada', async () => {
    const [recibo] = await recibosDelBono(contabilidad, planillaId);
    const resumen = await resumenDelBono(contabilidad);
    const persona = resumen.grupos[0].personas[0];

    expect(persona.yaPagado).toBe(recibo!.neto);
  });

  it('el complemento paga solo la diferencia que dejó el ajuste, y se anula y se repite', async () => {
    const [complemento] = (await prepararBono(contabilidad)) as [string];
    const [primero] = await recibosDelBono(contabilidad, planillaId);
    const [segundo] = await recibosDelBono(contabilidad, complemento);
    const resumen = await resumenDelBono(contabilidad);

    expect(complemento).not.toBe(planillaId);
    expect(Number(primero!.neto)).toBe(1);
    expect(Number(segundo!.neto) + 1).toBeCloseTo(Number(resumen.grupos[0].personas[0].calculado), 2);
    const motivos = { motivoDatosIncompletos: MOTIVO_DE_DATOS };
    const [computo] = await comoPropietario<{ provisionado: string }>(
      `select c.provisionado::text from planilla.computos_de_finiquito c
         join planilla.recibos r on r.id = c.recibo_id where r.planilla_id = $1`,
      [complemento],
    );
    expect(Number(computo?.provisionado)).toBeCloseTo(Number(antesDePagar.provisionado) - 1, 2);
    expect((await aprobarBono(contabilidad, complemento, motivos)).estado).toBe(200);
    expect(await provisionDelResumen()).toMatchObject({ provisionado: '0.00', diferencia: '0.00' });
    expect((await anular(contabilidad, complemento)).estado).toBe(200);
    const [repetido] = (await prepararBono(contabilidad)) as [string];
    expect(repetido).not.toBe(complemento);
    const descartada = await contabilidad.cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${repetido}`);
    expect(descartada.estado, JSON.stringify(descartada.cuerpo)).toBeLessThan(300);
  });
});

describe('el Bono 14 y el finiquito a la vez', { timeout: 60_000 }, () => {
  it('con los dos calculados, la segunda aprobación se detiene', async () => {
    // La semana del 9 de julio se aprueba con el Bono 14 de ese día ya pagado.
    for (let n = 2; n <= 18; n++) await ordinaria(contabilidad, n);
    await terminar(contabilidad, '2026-07-10');
    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-07-10', hasta: '2026-07-10' });
    const [abierta] = (await prepararBono(contabilidad)) as [string];
    expect(await recibosDelFiniquito(contabilidad, finiquito)).toHaveLength(1);

    const motivos = { motivoDatosIncompletos: MOTIVO_DE_DATOS, motivoDiasSinAnotar: MOTIVO_DE_DATOS };
    const tomada = await personaTomada(contabilidad);
    try {
      const especial = aprobarBono(contabilidad, abierta, motivos);
      await unRato();
      const final = aprobarBono(contabilidad, finiquito, motivos);
      expect(await Promise.race([especial, final, unRato()])).toBe(pendiente);
      await tomada.query('commit');
      const [primera, segunda] = await Promise.all([especial, final]);
      expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
      expect(segunda.cuerpo.error.codigo).toBe('prestacion_por_recalcular');
    } finally {
      await tomada.end();
    }
  });
});
