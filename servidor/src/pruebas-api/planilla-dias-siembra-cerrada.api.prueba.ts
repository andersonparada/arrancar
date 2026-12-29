/**
 * PL-11c por la API: con la siembra ya cerrada se sigue anotando el trabajo de antes del cierre, la planilla se aprueba y
 * se anula, el costo tardío va a la variación de producción sin tocar la siembra y vuelve a ella al reabrirla. Y el aviso
 * de las labores de meses anteriores sin planilla aprobada.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let contabilidad: ContabilidadDePlanilla;
const roles = {
  enProceso: 'cultivos_en_proceso',
  variacion: 'variacion_de_produccion_agricola',
  porAsignar: 'mano_de_obra_por_asignar',
} as const;
const cuentas = {} as Record<keyof typeof roles, string>;
const planillas: string[] = [];

async function enlazar(): Promise<void> {
  const propietario = e.cuenta.propietario;
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '3', nombre: 'Cultivos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  for (const [posicion, [clave, rol]] of Object.entries(roles).entries()) {
    const cuenta = { codigo: `3.${posicion + 1}`, nombre: rol, rubro: 'otros_activos' as const };
    cuentas[clave as keyof typeof roles] = await crearCuentaDeDetalle(propietario, cuenta);
    await contabilidad.enlazar(rol, null, cuentas[clave as keyof typeof roles]);
  }
}

async function anotar(fecha: string) {
  const [uno, dos] = e.gente as [string, string];
  const lugar = cultivos.enLaSiembra(e.cicloId, e.lotes[0]);
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha, tarjetas: [dias.tarjeta(e.deshije, [uno, dos], { lugar })] },
    personas: [dias.presente(uno), dias.presente(dos)],
  });
  return e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
}

async function calcular(semana: number): Promise<string> {
  const { id } = await crearPlanillaDeLaSemana(e.cuenta, e.escenario, semana);
  const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  planillas.push(id);
  return id;
}

async function aprobar(planillaId: string) {
  const respuesta = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

async function anular(planillaId: string): Promise<void> {
  const respuesta = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, {
    motivo: 'Faltó una persona',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function enElCiclo(accion: 'cerrar' | 'reabrir', cuerpo: object = {}) {
  const respuesta = await e.cuenta.propietario.post(`${RUTA_DE_CICLOS}/${e.cicloId}/${accion}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

const costos = async () => (await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`)).cuerpo;

const saldos = async () => ({
  enProceso: await saldoDeLaCuenta(cuentas.enProceso),
  variacion: await saldoDeLaCuenta(cuentas.variacion),
  porAsignar: await saldoDeLaCuenta(cuentas.porAsignar),
});

const centavos = (monto: string) => Math.round(Number(monto) * 100);

/** Con cosecha la siembra se puede cerrar y, con lotes, sale en la rentabilidad. */
async function cosechar(): Promise<void> {
  const { propietario } = e.cuenta;
  const bodegaId = await crearBodega(propietario);
  const referencias = await crearReferencias(propietario);
  const maizId = await crearArticuloDe(e.cuenta, referencias, {
    ...{ tipoDeInventario: 'producto_terminado', manejaLotes: true },
  });
  const { cuerpo } = await propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}`);
  await propietario.put(`/api/cultivos/cultivos/${cuerpo.cultivoId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: e.cicloId, fecha: '2026-05-18', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
}

/** Lo que la ficha de la planilla sigue avisando. */
const advertenciasDe = async (planillaId: string): Promise<string> => {
  const ficha = await e.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}`);
  return ((ficha.cuerpo.advertencias ?? []) as { codigo: string }[]).map(({ codigo }) => codigo).join();
};

const notasDeRentabilidad = async (): Promise<string> => {
  const reporte = await leerReporte('rentabilidad', e.cuenta.propietario);
  return reporte.notas.filter((nota) => nota.includes('siembra ya cerrada')).join();
};

const sinPlanilla = async () => (await e.cuenta.propietario.get('/api/planilla/labores-sin-planilla')).cuerpo;

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diacerrada', ['activos-fijos', 'bancos', 'contabilidad']);
  await cultivos.jornalesDePlanilla(e.cuenta);
  contabilidad = await armarContabilidadDePlanilla(entorno, e, { nombre: 'Siembra cerrada' });
  await enlazar();
  expect((await anotar('2026-05-11')).estado).toBe(201);
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('el aviso de las labores sin planilla aprobada', () => {
  it('cuenta lo de meses anteriores con su estimado, también en la revisión del mes', async () => {
    const aviso = await sinPlanilla();
    const revision = await e.cuenta.propietario.post('/api/contabilidad/periodos/2026/5/revision');

    expect(aviso).toMatchObject({ labores: 1, incompletas: 0 });
    expect(centavos(aviso.estimado)).toBeGreaterThan(26_000);
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    expect(revision.cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({
        codigo: 'labores_sin_planilla',
        mensaje: expect.stringContaining('Labores sin planilla aprobada: 1 (estimado Q '),
      }),
    );
  });

  it('desaparece al aprobar la planilla', async () => {
    await aprobar(await calcular(10));

    expect(await sinPlanilla()).toMatchObject({ labores: 0, estimado: null });
  });
});

describe('los asuetos de la hoja semanal', () => {
  it('salen los de la semana pedida, también si es futura', async () => {
    const consulta = `cuadrillaId=${e.cuadrillaId}&desde=2026-12-21`;

    const respuesta = await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/asuetos?${consulta}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toContainEqual(expect.objectContaining({ fecha: '2026-12-25', medioDia: false }));
    expect(respuesta.cuerpo).toContainEqual(expect.objectContaining({ fecha: '2026-12-24', medioDia: true }));
  });
});

describe('el trabajo que llega con la siembra ya cerrada', () => {
  let antesDeCerrar: Awaited<ReturnType<typeof costos>>;
  let tardia = '';

  it('se anota si es de antes del cierre, y la planilla se aprueba con el costo a variación', async () => {
    await cosechar();
    await enElCiclo('cerrar');
    antesDeCerrar = await costos();

    const anotado = await anotar('2026-05-19');
    expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
    tardia = await calcular(11);
    const aprobada = await aprobar(tardia);

    expect(aprobada.advertencias).toContainEqual(expect.objectContaining({ codigo: 'mano_de_obra_a_variacion' }));
    const despues = await costos();
    const enContabilidad = await saldos();
    expect(despues.filas).toEqual(antesDeCerrar.filas);
    expect(enContabilidad.porAsignar).toBe(0);
    expect(enContabilidad.variacion).toBeGreaterThan(0);
    expect(centavos(despues.manoDeObraEnVariacion)).toBe(enContabilidad.variacion);
    expect(await notasDeRentabilidad()).toContain(
      `no está sumada al costo de la siembra: Q${despues.manoDeObraEnVariacion} (`,
    );
    expect(await advertenciasDe(tardia)).toContain('mano_de_obra_a_variacion');
  });

  it('al reabrir la siembra entra a su costo y sale de la variación', async () => {
    const { variacion, enProceso } = await saldos();

    const reabierto = await enElCiclo('reabrir', { motivo: 'Llegó mano de obra' });

    expect(reabierto.avisos).toContainEqual(expect.objectContaining({ codigo: 'mano_de_obra_devuelta_al_ciclo' }));
    const ahora = await costos();
    const enContabilidad = await saldos();
    expect(ahora.manoDeObraEnVariacion).toBeUndefined();
    expect(await notasDeRentabilidad()).toBe('');
    expect(await advertenciasDe(tardia)).not.toContain('mano_de_obra_a_variacion');
    expect(centavos(ahora.costoReal) - centavos(antesDeCerrar.costoReal)).toBe(variacion);
    expect(enContabilidad.variacion).toBe(0);
    expect(enContabilidad.enProceso).toBeGreaterThan(enProceso);
  });

  it('al anular con la siembra cerrada, la contraria va a variación y la siembra no cambia', async () => {
    await enElCiclo('cerrar');
    const cerrada = await costos();
    const antes = await saldos();

    await anular(tardia);
    const despues = await saldos();

    expect((await costos()).filas).toEqual(cerrada.filas);
    expect(despues.porAsignar).toBe(0);
    expect(despues.enProceso).toBe(antes.enProceso);
    expect(despues.variacion).toBeLessThan(antes.variacion);
    expect(centavos((await costos()).manoDeObraEnVariacion)).toBe(despues.variacion - antes.variacion);
    expect(await notasDeRentabilidad()).toContain(
      'anulada con la siembra ya cerrada que sigue sumada en el costo de la siembra',
    );
  });

  it('al reabrir otra vez sale de su costo, y todo queda como antes de la planilla tardía', async () => {
    await enElCiclo('reabrir', { motivo: 'Sale lo anulado' });

    expect((await costos()).costoReal).toBe(antesDeCerrar.costoReal);
    expect((await costos()).manoDeObraEnVariacion).toBeUndefined();
    const enContabilidad = await saldos();
    expect(enContabilidad.porAsignar).toBe(0);
    expect(enContabilidad.variacion).toBe(0);
  });

  it('el trabajo posterior al cierre no entra', async () => {
    await comoPropietario(
      `update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-05-20' where id = $1`,
      [e.cicloId],
    );

    const rechazo = await anotar('2026-05-21');

    expect(rechazo.cuerpo.error).toMatchObject({ codigo: 'siembra_no_disponible' });
  });
});
