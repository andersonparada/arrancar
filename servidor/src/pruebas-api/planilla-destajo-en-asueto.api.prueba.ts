/**
 * PL-MED (dictamen laboral del 28-12-2026): lo trabajado a destajo en asueto o medio asueto se paga a lo producido × 1.5,
 * y nunca menos que la hora mínima × 1.5. Caja a Q6.50; con un promedio de Q260.00 diarios, el 24 de diciembre del ejemplo
 * (20 cajas en la mañana y 20 en la tarde) son Q130.00 + Q130.00 + Q195.00 = Q455.00.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { conceptoExtraordinario, quienResuelve } from './planilla-destajo-en-asueto.soporte.js';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  pagado,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import { configurar, crearConceptoPorUnidad, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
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

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;
let cajas: string;

const { enLaPlanilla, exito, asuetoDeEmpresa } = accionesDeAsuetos(() => ({ cuenta, de }));

const unidades = (fecha: string, cantidad = '40') => ({
  ...novedadDeDias(de, fecha, cantidad),
  clase: 'unidades',
  conceptoId: cajas,
});

const horas = async (fecha: string, cantidad: string, extra: object = {}) => {
  const [concepto] = await comoPropietario<{ id: string }>(
    `select id from planilla.conceptos where empresa_id = $1 and clave_de_sistema = 'trabajo_en_descanso_o_asueto'`,
    [cuenta.empresaId],
  );
  return {
    ...novedadDeDias(de, fecha, cantidad),
    clase: 'horas_en_descanso_o_asueto',
    conceptoId: concepto!.id,
    ...extra,
  };
};

const resolver = (
  id: string,
  fecha: string,
  { persona, ...cuerpo }: { accion: string; persona: object; [campo: string]: unknown },
) =>
  enLaPlanilla(id, 'dias-en-descanso', {
    fecha,
    motivo: 'Trabajó en asueto.',
    ...cuerpo,
    personas: [{ trabajadorId: de.trabajadorId, ...persona }],
  });

const revision = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo;

async function calculada(n: number, novedades: object[]) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, n);
  const anotadas = await exito(planilla.id, 'novedades', { novedades });
  await exito(planilla.id, 'calcular');
  return { id: planilla.id, anotadas: anotadas as { aviso?: string }[] };
}

async function rechazoAlAprobar(id: string): Promise<string | undefined> {
  return (await enLaPlanilla(id, 'aprobar', MOTIVOS)).cuerpo.error?.codigo;
}

/** Lo que la planilla paga por las unidades. */
async function porLasCajas(planillaId: string): Promise<string> {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::numeric(14,2)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.concepto_id = $2`,
    [planillaId, cajas],
  );
  return fila!.monto;
}

async function medioAsueto(fecha: string): Promise<void> {
  const id = await asuetoDeEmpresa(fecha);
  const cambiado = { ...datosDelAsueto(fecha), medioDia: true };
  expect((await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${id}`, cambiado)).estado).toBe(200);
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Destajo en asueto',
    usuario: 'propietariodestajoasueto',
    modulos: ['terceros', 'planilla'],
  });
  const puestoId = await crearPuesto(cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  de = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  cajas = await crearConceptoPorUnidad(cuenta, 'CAJA_A_MANO', '6.50');
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.misma_persona', true);
  // La semana anterior deja un promedio de Q260.00 diarios.
  const semana = ['08', '09', '10', '11', '12', '13'].map((dia) => unidades(`2026-06-${dia}`));
  const anterior = await calculada(14, semana);
  await exito(anterior.id, 'aprobar', MOTIVOS);
}, 180_000);

describe('lo trabajado a destajo en asueto', () => {
  it('las unidades de un medio asueto impiden aprobar; con 20 de la tarde salen Q455.00', async () => {
    const fecha = '2026-06-17';
    await medioAsueto(fecha);
    const { id, anotadas } = await calculada(15, [unidades(fecha)]);
    expect(anotadas[0]!.aviso).toContain('cuántas unidades fueron de la tarde');
    expect((await revision(id)).unidadesEnMedioAsueto).toMatchObject([
      { fecha, personas: [{ unidades: '40.00', jornada: '8.00', seCorrigeEn: null }] },
    ]);
    expect((await revision(id)).proponerReparto).toBe(true);
    expect(await rechazoAlAprobar(id)).toBe('unidades_de_medio_asueto_sin_separar');

    const reparto = { accion: 'repartir_la_tarde', estimado: true };
    const resuelto = await resolver(id, fecha, { ...reparto, persona: { cantidad: '20', horas: '4' } });

    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');
    expect(await porLasCajas(id)).toBe('130.00');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('195.00');
    expect(await pagado(id, 'asueto_pagado')).toBe('130.00');
    expect((await revision(id)).unidadesEnMedioAsueto).toEqual([]);
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('con las horas de la tarde ya anotadas también pregunta: las 20 de la tarde no se pagan dos veces', async () => {
    const fecha = '2026-07-29';
    await medioAsueto(fecha);
    const tarde = await horas(fecha, '4', { producido: { conceptoId: cajas, cantidad: '20' } });
    const { id } = await calculada(21, [unidades(fecha), tarde]);
    expect((await revision(id)).unidadesEnMedioAsueto).toMatchObject([
      { fecha, personas: [{ unidades: '40.00', yaConRecargo: { horas: '4.00' } }] },
    ]);
    expect(await rechazoAlAprobar(id)).toBe('unidades_de_medio_asueto_sin_separar');

    const resuelto = await resolver(id, fecha, { accion: 'repartir_la_tarde', persona: { cantidad: '20' } });

    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');
    expect(await porLasCajas(id)).toBe('130.00');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('195.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('«No trabajó en la tarde» deja las unidades en la mañana y sin recargo', async () => {
    const fecha = '2026-07-01';
    await medioAsueto(fecha);
    const { id } = await calculada(17, [unidades(fecha, '20')]);

    const resuelto = await resolver(id, fecha, { accion: 'repartir_la_tarde', persona: { cantidad: '0' } });

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    expect(await porLasCajas(id)).toBe('130.00');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('0.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('las horas sin lo producido impiden aprobar; con 20 cajas pagan Q195.00', async () => {
    const fecha = '2026-07-08';
    await asuetoDeEmpresa(fecha);
    const { id, anotadas } = await calculada(18, [await horas(fecha, '4')]);
    expect(anotadas[0]!.aviso).toContain('sin lo que produjo');
    expect((await revision(id)).horasSinProducir).toMatchObject([{ fecha, personas: [{ horas: '4.00' }] }]);
    expect(await rechazoAlAprobar(id)).toBe('horas_a_destajo_sin_producir');

    const producido = { accion: 'anotar_lo_producido', conceptoId: cajas };
    const resuelto = await resolver(id, fecha, { ...producido, persona: { cantidad: '20' } });

    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('195.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('«Otra labor por día» paga la tarifa × 1.5', async () => {
    const fecha = '2026-07-15';
    await asuetoDeEmpresa(fecha);
    const { id } = await calculada(19, [await horas(fecha, '8')]);

    const resuelto = await resolver(id, fecha, { accion: 'otra_labor', persona: { tarifa: '160', por: 'dia' } });

    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    await exito(id, 'calcular');
    // Q160.00 el día × 1.5.
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('240.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('un monto de otra cosa ya no calla la pregunta: si no alcanza dice cuánto falta y con «no» sigue la de siempre', async () => {
    const fecha = '2026-08-05';
    await medioAsueto(fecha);
    const extra = await conceptoExtraordinario(cuenta);
    const monto = { ...novedadDeDias(de, fecha), clase: 'monto', conceptoId: extra, cantidad: null, monto: '30' };
    const { id } = await calculada(22, [unidades(fecha), monto]);
    expect((await revision(id)).unidadesEnMedioAsueto).toMatchObject([
      { fecha, personas: [{ montoPorResponder: { monto: '30.00' } }] },
    ]);
    expect(await rechazoAlAprobar(id)).toBe('unidades_de_medio_asueto_sin_separar');
    const sinResponder = await resolver(id, fecha, { accion: 'repartir_la_tarde', persona: { cantidad: '20' } });
    expect(sinResponder.cuerpo.error?.mensaje).toContain('Diga primero si el monto');

    const delRecargo = { esElRecargo: true, cantidad: '20', horas: '4' };
    const corto = await resolver(id, fecha, { accion: 'responder_el_monto', persona: delRecargo });
    expect(corto.cuerpo.error?.mensaje, JSON.stringify(corto.cuerpo)).toContain('faltan Q 35.00');

    const no = { accion: 'responder_el_monto', persona: { esElRecargo: false } };
    expect((await resolver(id, fecha, no)).cuerpo).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');
    expect((await revision(id)).unidadesEnMedioAsueto).toMatchObject([
      { fecha, personas: [{ unidades: '40.00', montoPorResponder: null }] },
    ]);
  }, 180_000);

  it('no se quitan más cajas de las que dicen las horas con recargo, y menos solo confirmándolo', async () => {
    const fecha = '2026-08-12';
    await medioAsueto(fecha);
    const tarde = await horas(fecha, '4', { producido: { conceptoId: cajas, cantidad: '10' } });
    const { id } = await calculada(23, [unidades(fecha), tarde]);
    const quitar = (persona: object) => resolver(id, fecha, { accion: 'repartir_la_tarde', persona });

    const deMas = await quitar({ cantidad: '20' });
    expect(deMas.cuerpo.error?.mensaje, JSON.stringify(deMas.cuerpo)).toContain('no puede quitar 20');
    const deMenos = await quitar({ cantidad: '5' });
    expect(deMenos.cuerpo.error?.mensaje, JSON.stringify(deMenos.cuerpo)).toContain('Confírmelo');

    expect((await quitar({ cantidad: '5', confirmaDeMenos: true })).cuerpo).toEqual({ resueltas: 1 });
  }, 180_000);

  it('anotado con lo producido desde la ventana no queda pendiente', async () => {
    const fecha = '2026-07-22';
    await asuetoDeEmpresa(fecha);
    const conLoProducido = await horas(fecha, '4', { producido: { conceptoId: cajas, cantidad: '20' } });

    const { id, anotadas } = await calculada(20, [conLoProducido]);

    expect(anotadas[0]!.aviso).toBeUndefined();
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('195.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 180_000);

  it('quien resuelve algo en el panel, aunque solo quite un pago, no aprueba esa planilla', async () => {
    const fecha = '2026-08-19';
    await medioAsueto(fecha);
    const { id } = await calculada(24, [unidades(fecha, '20')]);
    const otra = await quienResuelve(entorno, cuenta);
    const resuelto = await otra.post(`${RUTA_DE_PLANILLAS}/${id}/dias-en-descanso`, {
      fecha,
      accion: 'repartir_la_tarde',
      motivo: 'No se quedó.',
      personas: [{ trabajadorId: de.trabajadorId, cantidad: '0' }],
    });
    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    await exito(id, 'calcular');
    await configurar({ entorno, cuenta }, 'planilla.aprobacion.misma_persona', false);

    const aprobacion = await otra.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVOS);

    expect(aprobacion.cuerpo.error?.codigo, JSON.stringify(aprobacion.cuerpo)).toBe('interviniente_no_puede_aprobar');
  }, 180_000);
});
