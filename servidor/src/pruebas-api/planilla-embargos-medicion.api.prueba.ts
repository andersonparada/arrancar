/** PL-EMB-1, paso 4: lo que está en disputa se mide al calcular y al ajustar, se guarda y no sale en ningún recibo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { BAJO_MINIMO, calcular } from './planilla-embargos-reintegro.soporte.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();

interface LineaGuardada {
  id: string;
  recibo_id: string;
  descuento_programado_id: string;
  monto: string;
  monto_en_disputa: string | null;
  beneficiario_acreditado_id: string | null;
}

const lineasDe = (planillaId: string) =>
  comoPropietario<LineaGuardada>(
    `select l.* from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.descuento_programado_id is not null`,
    [planillaId],
  );

/** Lo retenido y lo disputado de cada orden, en el orden en que se piden. */
async function medido(planillaId: string, ...ordenes: string[]) {
  const lineas = await lineasDe(planillaId);
  return ordenes.map((id) => {
    const linea = lineas.find((l) => l.descuento_programado_id === id);
    return [linea?.monto, linea?.monto_en_disputa];
  });
}

async function planillaCalculada(empresa: EmpresaParaEmbargos): Promise<string> {
  const planillaId = await planillaConDias(empresa.cuenta, { escenario: empresa.escenario, semana: 0 });
  const respuesta = await calcular(empresa, planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return planillaId;
}

describe('dos órdenes del mismo día que no caben', () => {
  let empresa: EmpresaParaEmbargos;
  let planillaId: string;
  let primera: string;
  let segunda: string;

  beforeAll(async () => {
    empresa = await empresaParaEmbargos(entorno, 'Mismo dia');
    primera = (await empresa.registrar({ cuota: '5000.00' })).id;
    segunda = (await empresa.registrar({ cuota: '5000.00', expediente: '01234-2026-00002' })).id;
    planillaId = await planillaCalculada(empresa);
  });

  it('frena en la línea de la primera todo lo que no le toca seguro, y acredita al beneficiario', async () => {
    const [[monto, disputa], [otro, sinDisputa]] = (await medido(planillaId, primera, segunda)) as [
      [string, string],
      [string, string],
    ];

    expect(Number(monto)).toBeGreaterThan(0);
    expect(disputa).toBe(monto);
    expect([otro, sinDisputa]).toEqual(['0.00', '0.00']);
    const lineas = await lineasDe(planillaId);
    expect(lineas.map((l) => l.beneficiario_acreditado_id)).toEqual(lineas.map(() => empresa.escenario.terceroId));
  });

  it('guarda con qué midió y no lo enseña en el recibo ni en la planilla', async () => {
    const [recibo] = await comoPropietario<{ medicion_de_embargos: { version: number; ordenes: unknown[] } }>(
      'select medicion_de_embargos from planilla.recibos where planilla_id = $1',
      [planillaId],
    );
    expect(recibo!.medicion_de_embargos).toMatchObject({ version: 1 });
    expect(recibo!.medicion_de_embargos.ordenes).toHaveLength(2);

    for (const ruta of [`${planillaId}/recibos`, planillaId]) {
      const respuesta = await empresa.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${ruta}`);
      expect(respuesta.estado).toBe(200);
      expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/disputa"|enDisputa|medicion|acreditado/i);
    }
  });

  it('el tercero del evento contable es el acreditado en la línea, no el beneficiario de hoy', async () => {
    const [linea] = await lineasDe(planillaId);
    const acreditado = '00000000-0000-4000-8000-000000000001';
    await comoPropietario('update planilla.lineas_de_recibo set beneficiario_acreditado_id = $2 where id = $1', [
      linea!.id,
      acreditado,
    ]);
    const [orden] = await comoPropietario<{ creado_por: string }>(
      'select creado_por from planilla.descuentos_programados where id = $1',
      [primera],
    );

    const filas = await comoUsuario({ cuenta: empresa.cuenta, usuarioId: orden!.creado_por }, (sql) =>
      sql('select * from planilla.descuentos_de_las_lineas($1) where linea_id = $2', [planillaId, linea!.id]),
    );

    expect(JSON.stringify(filas)).toContain(acreditado);
  });

  it('subir a mano la que no tenía disputa la frena', async () => {
    const lineas = await lineasDe(planillaId);
    const linea = lineas.find((l) => l.descuento_programado_id === segunda)!;

    const respuesta = await empresa.cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${linea.recibo_id}/lineas/${linea.id}`,
      { monto: '10.00', motivo: 'Ajuste de la prueba' },
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [, ajustada] = await medido(planillaId, primera, segunda);
    expect(ajustada).toEqual(['10.00', '10.00']);
  });
});

describe('una orden anterior que nadie ha confirmado', () => {
  it('se frena también ella, con la solicitud pendiente y rechazada', async () => {
    const empresa = await empresaParaEmbargos(entorno, 'Anterior');
    const a = (await empresa.registrar({ cuota: '5000.00' })).id;
    const b = (
      await empresa.registrar({ cuota: '5000.00', expediente: '01234-2026-00002', fechaDeNotificacion: '2026-02-05' })
    ).id;
    const planillaId = await planillaCalculada(empresa);

    const pendiente = await medido(planillaId, b, a);
    expect(pendiente[0]![1]).toBe(pendiente[0]![0]);
    expect(pendiente[1]).toEqual(['0.00', '0.00']);

    const [solicitud] = await empresa.pendientes(b);
    await resolverSolicitud(empresa.autorizador, solicitud!.id, 'rechazar');
    await calcular(empresa, planillaId);

    expect(await empresa.pendientes(b)).toEqual([]);
    expect(await medido(planillaId, b, a)).toEqual(pendiente);
  });
});

describe('terminar por autorizar', () => {
  it('frena lo que la orden sigue reteniendo y no lo de la otra; aprobar no cambia lo retenido', async () => {
    const empresa = await empresaParaEmbargos(entorno, 'Terminar');
    const a = (await empresa.registrar({ cuota: '20.00', fechaDeNotificacion: '2026-02-05' })).id;
    const b = (await empresa.registrar({ cuota: '30.00', expediente: '01234-2026-00002' })).id;
    const resolucionId = await registrarLevantamiento(empresa.cuenta.propietario, a, {
      fecha: '2026-02-25',
      recibidaEl: '2026-02-26',
    });
    await empresa.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${a}/terminar`, {
      motivo: 'El juzgado levantó el embargo',
      resolucionId,
    });

    const planillaId = await planillaCalculada(empresa);

    const esperado = [
      ['20.00', '20.00'],
      ['30.00', '0.00'],
    ];
    expect(await medido(planillaId, a, b)).toEqual(esperado);
    const aprobada = await empresa.autorizador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);
    if (aprobada.estado === 200) expect(await medido(planillaId, a, b)).toEqual(esperado);
  });
});
