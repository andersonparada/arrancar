/**
 * ASU-EMP: los asuetos de la empresa se pagan, no dejan aprobar lo calculado sin ellos, no se eliminan ya usados y en lo
 * aprobado avisan lo que faltó, que paga la complementaria. Jornal de Q128.00; semanas de lunes a domingo desde el 2 de
 * marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA_DE_ASUETOS = '/api/planilla/asuetos-de-empresa';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;

const MOTIVOS = {
  motivoBajoMinimo: 'Acuerdo escrito con la persona',
  motivoSinIgss: 'Por inscribir',
  motivoSinDocumento: 'En trámite',
  motivoDiasSinAnotar: 'No trabajó',
};

const enLaPlanilla = (id: string, ruta: string, cuerpo: object = {}) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/${ruta}`, cuerpo);

async function exito(id: string, ruta: string, cuerpo: object = {}) {
  const respuesta = await enLaPlanilla(id, ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const datosDelAsueto = (fecha: string) => ({
  localidadId: null,
  fecha,
  nombre: `Feria del ${fecha}`,
  repeticion: 'unica',
  mes: null,
  dia: null,
  medioDia: false,
  activo: true,
});

async function asuetoDeEmpresa(fecha: string): Promise<string> {
  const respuesta = await cuenta.propietario.post(RUTA_DE_ASUETOS, datosDelAsueto(fecha));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** La planilla de la semana `n` con los días dados, ya calculada. */
async function calculada(n: number, fechas: string[]) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, n);
  await exito(planilla.id, 'novedades', { novedades: fechas.map((fecha) => novedadDeDias(de, fecha)) });
  await exito(planilla.id, 'calcular');
  return planilla.id;
}

async function pagado(planillaId: string, clave: string): Promise<string> {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::numeric(14,2)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = $2`,
    [planillaId, clave],
  );
  return fila!.monto;
}

const sinPagar = async (id: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo.asuetosSinPagar as {
    asueto: string;
    septimo: string;
  }[];

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Asuetos pagados',
    usuario: 'propietarioasuetospagados',
    modulos: ['terceros', 'planilla'],
  });
  de = await prepararPlanilla(cuenta, { jornalDelPuesto: '128' });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.misma_persona', true);
}, 120_000);

describe('los asuetos de la empresa en la planilla', () => {
  it('paga el día sin trabajarlo y lo cuenta para el séptimo; con uno de ley en la fecha, una sola vez', async () => {
    await asuetoDeEmpresa('2026-03-04');
    const id = await calculada(0, ['2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06', '2026-03-07']);

    expect(await pagado(id, 'asueto_pagado')).toBe('128.00');
    expect(await pagado(id, 'septimo_dia')).toBe('128.00');

    await asuetoDeEmpresa('2026-05-01');
    const mayo = await calculada(8, ['2026-04-27', '2026-04-28', '2026-04-29', '2026-04-30']);
    expect(await pagado(mayo, 'asueto_pagado')).toBe('128.00');
  }, 120_000);

  it('lo calculado antes de registrarlo no se aprueba; ya pagado, no se elimina pero sí se inactiva', async () => {
    const id = await calculada(1, ['2026-03-09', '2026-03-10']);
    const asuetoId = await asuetoDeEmpresa('2026-03-11');

    const rechazada = await enLaPlanilla(id, 'aprobar', MOTIVOS);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asuetos_cambiados_desde_el_calculo');
    await exito(id, 'calcular');
    expect(await pagado(id, 'asueto_pagado')).toBe('128.00');
    await exito(id, 'aprobar', MOTIVOS);

    const eliminado = await cuenta.propietario.delete(`${RUTA_DE_ASUETOS}/${asuetoId}`);
    expect(eliminado.cuerpo.error?.codigo, JSON.stringify(eliminado.cuerpo)).toBe('asueto_de_empresa_usado');
    const inactivado = await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${asuetoId}`, {
      ...datosDelAsueto('2026-03-11'),
      activo: false,
    });
    expect(inactivado.estado, JSON.stringify(inactivado.cuerpo)).toBe(200);
  }, 120_000);

  it('en lo ya aprobado dice lo que faltó y la complementaria lo paga sin anotar nada', async () => {
    const id = await calculada(2, ['2026-03-16', '2026-03-17', '2026-03-19', '2026-03-20', '2026-03-21']);
    await exito(id, 'aprobar', MOTIVOS);
    expect(await sinPagar(id)).toEqual([]);
    await asuetoDeEmpresa('2026-03-18');

    // Cinco días daban un séptimo de Q106.67; con el asueto son seis.
    expect(await sinPagar(id)).toMatchObject([{ asueto: '128.00', septimo: '21.33' }]);

    const complementaria = (await exito(id, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'calcular');
    expect(await pagado(complementaria.id, 'asueto_pagado')).toBe('128.00');
    expect(await pagado(complementaria.id, 'septimo_dia')).toBe('21.33');
    await exito(complementaria.id, 'aprobar', MOTIVOS);
    expect(await sinPagar(id)).toEqual([]);
  }, 120_000);
});
