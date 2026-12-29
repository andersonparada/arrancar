/**
 * CA-DET-3: los mensajes de un medio asueto que no se puede resolver solo dicen cómo arreglarlo, y siguiéndolos sale lo
 * del dictamen laboral del 28-12-2026: 40 cajas a Q6.50 (20 en la mañana y 20 en la tarde) son Q260.00 de cajas más
 * Q65.00 de salario extraordinario, y el medio asueto con un promedio de Q260.00 diarios son Q130.00: Q455.00.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  pagado,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import { crearConceptoPorUnidad } from './planilla-cuadrillas-revision.soporte.js';
import {
  crearPlanillaDeLaSemana,
  novedadDeDias,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;
let cajas: string;
let extraordinario: string;

const { enLaPlanilla, exito, asuetoDeEmpresa } = accionesDeAsuetos(() => ({ cuenta, de }));

const unidades = (fecha: string, cantidad = '40') => ({
  ...novedadDeDias(de, fecha, cantidad),
  clase: 'unidades',
  conceptoId: cajas,
});

const resolver = (id: string, fecha: string, accion: string) =>
  enLaPlanilla(id, 'dias-en-descanso', {
    fecha,
    accion,
    motivo: 'La fecha cambió.',
    personas: [{ trabajadorId: de.trabajadorId }],
  });

async function cambiarElAsueto(asuetoId: string, fecha: string, medioDia: boolean): Promise<void> {
  const cambiado = { ...datosDelAsueto(fecha), medioDia };
  expect((await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${asuetoId}`, cambiado)).estado).toBe(200);
}

/** Lo que haría la persona: volver la planilla a borrador y, en «Novedades», anular todo lo vigente de esa fecha. */
async function anularLoDelDia(planillaId: string, fecha: string): Promise<void> {
  await exito(planillaId, 'volver-a-borrador');
  const vigentes = await comoPropietario<{ id: string }>(
    `select id from planilla.novedades where trabajador_id = $1 and fecha = $2 and estado = 'vigente'`,
    [de.trabajadorId, fecha],
  );
  for (const { id } of vigentes) {
    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${id}/anular`, {});
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
  }
}

/** Lo pagado por un concepto en la planilla; la semana solo tiene esa fecha anotada con él. */
async function delDia(planillaId: string, conceptoId: string, fecha: string): Promise<string> {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::numeric(14,2)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.concepto_id = $2 and exists (select 1 from planilla.novedades n
            where n.concepto_id = $2 and n.fecha = $3 and n.estado = 'vigente')`,
    [planillaId, conceptoId, fecha],
  );
  return fila!.monto;
}

async function calculada(n: number, novedades: object[]): Promise<string> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, n);
  await exito(planilla.id, 'novedades', { novedades });
  await exito(planilla.id, 'calcular');
  return planilla.id;
}

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Medio asueto destajo'));
  cajas = await crearConceptoPorUnidad(cuenta, 'CAJA_A_MANO', '6.50');
  const concepto = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: 'EXTRA_ASUETO',
    nombre: 'Recargo de asueto a destajo',
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_extraordinario',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: null,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 520,
    imprimir: true,
    activo: true,
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  extraordinario = concepto.cuerpo.id as string;
}, 120_000);

describe('el medio asueto que no se resuelve solo', () => {
  it('a destajo, «No se sabe qué día común» dice cómo anotarlo, y así salen Q455.00 por el día', async () => {
    // La semana anterior deja un promedio de Q260.00 diarios.
    const anterior = await calculada(
      14,
      ['08', '09', '10', '11', '12', '13'].map((dia) => unidades(`2026-06-${dia}`)),
    );
    await exito(anterior, 'aprobar', MOTIVOS);
    const fecha = '2026-06-17';
    const asuetoId = await asuetoDeEmpresa(fecha);
    const id = await calculada(15, [unidades(fecha)]);
    expect((await resolver(id, fecha, 'pagar_con_recargo')).estado).toBe(200);
    await cambiarElAsueto(asuetoId, fecha, true);
    await exito(id, 'calcular');

    const rechazado = await resolver(id, fecha, 'volver_dia_comun');

    expect(rechazado.cuerpo.error?.mensaje).toContain('trabajó a destajo y el asueto quedó de medio día');
    expect(rechazado.cuerpo.error?.mensaje).toContain('diga cuántas fueron de la tarde');
    await anularLoDelDia(id, fecha);
    const monto = { ...novedadDeDias(de, fecha), clase: 'monto', conceptoId: extraordinario, cantidad: null };
    await exito(id, 'novedades', { novedades: [unidades(fecha), { ...monto, monto: '65' }] });
    await exito(id, 'calcular');
    // El monto ya no calla la pregunta: hay que decir que es el recargo y cuántas cajas fueron de la tarde.
    const porResponder = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo;
    expect(porResponder.unidadesEnMedioAsueto[0].personas[0].montoPorResponder).toEqual({ monto: '65.00' });
    expect((await enLaPlanilla(id, 'aprobar', MOTIVOS)).cuerpo.error?.codigo).toBe(
      'unidades_de_medio_asueto_sin_separar',
    );
    const respuesta = await enLaPlanilla(id, 'dias-en-descanso', {
      fecha,
      accion: 'responder_el_monto',
      motivo: 'Es el recargo de la tarde.',
      personas: [{ trabajadorId: de.trabajadorId, esElRecargo: true, cantidad: '20', horas: '4' }],
    });
    expect(respuesta.cuerpo, JSON.stringify(respuesta.cuerpo)).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');

    // Q260.00 + Q65.00 + Q130.00 = Q455.00 por el día.
    expect(await delDia(id, cajas, fecha)).toBe('260.00');
    expect(await delDia(id, extraordinario, fecha)).toBe('65.00');
    expect(await pagado(id, 'asueto_pagado')).toBe('130.00');
    expect((await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo.recargosEnDiaComun).toEqual([]);
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('ya recargado y vuelto día entero, dice qué anular, y así se paga con su precio', async () => {
    const fecha = '2026-07-01';
    const asuetoId = await asuetoDeEmpresa(fecha);
    await cambiarElAsueto(asuetoId, fecha, true);
    const id = await calculada(17, [novedadDeDias(de, fecha)]);
    expect((await resolver(id, fecha, 'pagar_con_recargo')).estado).toBe(200);
    await cambiarElAsueto(asuetoId, fecha, false);
    await exito(id, 'calcular');

    const rechazado = await resolver(id, fecha, 'pagar_con_recargo');

    expect(rechazado.cuerpo.error?.mensaje, JSON.stringify(rechazado.cuerpo)).toContain(
      'del 01/07/2026 ya está anotado por horas, junto a un día común. Vuelva la planilla a borrador',
    );
    await anularLoDelDia(id, fecha);
    await exito(id, 'novedades', { novedades: [novedadDeDias(de, fecha)] });
    await exito(id, 'calcular');
    expect((await resolver(id, fecha, 'pagar_con_recargo')).estado).toBe(200);
    await exito(id, 'calcular');
    // Jornal de Q128.00 x 1.5.
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('192.00');
  }, 180_000);
});
