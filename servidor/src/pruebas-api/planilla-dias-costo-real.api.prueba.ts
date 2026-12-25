/**
 * PL-11b por la API: al aprobar la planilla, la mano de obra llega a la siembra, a la plantación en formación y a la
 * bolsa del trabajo común, y «Mano de obra por asignar» queda en cero; al anularla, todo se deshace.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let contabilidad: ContabilidadDePlanilla;
let formacion: { id: string; cicloId: string };
let planillaId: string;
const roles = {
  enProceso: 'cultivos_en_proceso',
  formacion: 'plantaciones_en_formacion',
  porAsignar: 'mano_de_obra_por_asignar',
  bolsa: 'costos_agricolas_por_distribuir',
} as const;
const cuentas = {} as Record<keyof typeof roles, string>;

async function enlazarCultivos(): Promise<void> {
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

/** Lunes: deshije en el lote y trabajo común del campo. Martes: deshije en la plantación. */
async function anotarLaSemana(): Promise<void> {
  const comun = await formaDeTrabajoComun();
  const [uno, dos, tres, cuatro] = e.gente as [string, string, string, string];
  const enElLote = dias.tarjeta(e.deshije, [uno, dos], { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) });
  const delCampo = dias.tarjeta(comun, [tres], { orden: 2, dondeTexto: 'Cercos' });
  await anotar('2026-05-11', [uno, dos, tres], [enElLote, delCampo]);
  const enFormacion = dias.tarjeta(e.deshije, [cuatro], { lugar: cultivos.enLaSiembra(formacion.cicloId) });
  await anotar('2026-05-12', [cuatro], [enFormacion]);
}

async function formaDeTrabajoComun(): Promise<string> {
  const labor = await e.cuenta.propietario.post('/api/planilla/labores', {
    ...{ nombre: 'Cercos', destinoDelCosto: 'comun_del_campo', actividad: 'agricola' },
  });
  expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);
  const conForma = await e.cuenta.propietario.post(`/api/planilla/labores/${labor.cuerpo.id}/formas`, {
    ...{ forma: 'dia', usaJornalDeLaPersona: true },
  });
  return conForma.cuerpo.formas[0].id as string;
}

async function anotar(fecha: string, personas: string[], tarjetas: unknown[]): Promise<void> {
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha, tarjetas },
    personas: personas.map((id) => dias.presente(id)),
  });
  const respuesta = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

const aprobar = () =>
  contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });

const ciclo = (cicloId: string, estado: string, fechaDeCierre: string | null) =>
  comoPropietario('update cultivos.ciclos set estado = $2, fecha_de_cierre = $3 where id = $1', [
    ...[cicloId, estado, fechaDeCierre],
  ]);

const costosDe = async (cicloId: string) =>
  (await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

const saldos = async () => ({
  enProceso: await saldoDeLaCuenta(cuentas.enProceso),
  formacion: await saldoDeLaCuenta(cuentas.formacion),
  porAsignar: await saldoDeLaCuenta(cuentas.porAsignar),
  bolsa: await saldoDeLaCuenta(cuentas.bolsa),
});

const NOTA_POR_SUMAR = 'Falta sumar la mano de obra de los días cuya planilla no se ha aprobado.';

const notasDeRentabilidad = async () => {
  const ruta = '/api/cultivos/reportes/rentabilidad?desde=2026-01-01&hasta=2026-12-31';
  const { estado, cuerpo } = await e.cuenta.propietario.get(ruta);
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo.notas as string[];
};

const centavos = (monto: string) => Math.round(Number(monto) * 100);

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diacostoreal', ['activos-fijos', 'bancos', 'contabilidad']);
  await cultivos.jornalesDePlanilla(e.cuenta);
  contabilidad = await armarContabilidadDePlanilla(entorno, e, { nombre: 'Costo real' });
  await enlazarCultivos();
  formacion = await cultivos.nuevaPlantacion(e);
  await anotarLaSemana();
  planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10)).id;
  const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('el costo real de la mano de obra', () => {
  it('con una siembra ya cerrada la planilla no se aprueba y dice cuál reabrir', async () => {
    await ciclo(e.cicloId, 'cerrado', '2026-05-30');

    const rechazo = await aprobar();
    await ciclo(e.cicloId, 'en_curso', null);

    expect(rechazo.cuerpo.error).toMatchObject({ codigo: 'siembra_cerrada_para_la_planilla' });
    expect(rechazo.cuerpo.error.mensaje).toContain('Maíz de primera» se cerró el 30/05/2026');
  });

  it('sin aprobar, la rentabilidad avisa que falta sumar la mano de obra', async () => {
    expect(await notasDeRentabilidad()).toContain(NOTA_POR_SUMAR);
  });

  it('al aprobar llega a cada siembra y a la bolsa, y la transitoria queda en cero', async () => {
    const aprobada = await aprobar();
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const enCultivos = await saldos();
    const siembra = await costosDe(e.cicloId);
    const enFormacion = await costosDe(formacion.cicloId);

    expect(enCultivos.porAsignar).toBe(0);
    expect(enCultivos.enProceso).toBeGreaterThan(0);
    expect(enCultivos.enProceso).toBe(centavos(siembra.costoReal));
    expect(enCultivos.formacion).toBe(centavos(enFormacion.costoReal));
    expect(enCultivos.bolsa).toBeGreaterThan(0);
    expect(siembra.manoDeObraEstimada).toBeNull();
    expect(siembra.filas).toEqual([expect.objectContaining({ origen: 'planilla', origenId: planillaId })]);
    expect(await notasDeRentabilidad()).not.toContain(NOTA_POR_SUMAR);
  });

  it('con una parte aprobada y otra no, la rentabilidad lo vuelve a avisar', async () => {
    const [uno] = e.gente as [string];
    const lugar = cultivos.enLaSiembra(formacion.cicloId);
    await anotar('2026-05-26', [uno], [dias.tarjeta(e.deshije, [uno], { lugar })]);

    expect(await notasDeRentabilidad()).toContain(NOTA_POR_SUMAR);
  });

  it('al anular la planilla sale de las siembras y de la bolsa, y el estimado vuelve', async () => {
    const anulacion = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, {
      motivo: 'Faltó una persona',
    });
    expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBe(200);

    const siembra = await costosDe(e.cicloId);

    expect(await saldos()).toEqual({ enProceso: 0, formacion: 0, porAsignar: 0, bolsa: 0 });
    expect(siembra.costoReal).toBe('0.00');
    expect(siembra.manoDeObraEstimada).toMatchObject({ laboresPendientes: 1 });
    expect(await notasDeRentabilidad()).toContain(NOTA_POR_SUMAR);
  });

  it('el rastro de la anulación lleva totales por siembra o bolsa, sin labor, día ni salario', async () => {
    const [rastro] = await comoPropietario<{ anterior: Record<string, unknown>[] }>(
      `select anterior from core.auditoria where recurso = 'cultivos.costos-de-planilla' and registro_id = $1`,
      [planillaId],
    );

    expect(rastro!.anterior).toHaveLength(3);
    for (const total of rastro!.anterior) expect(Object.keys(total).sort()).toEqual(['cicloId', 'localidadId', 'neto']);
  });

  it('«De Planilla» no puede empezar dentro de una planilla aprobada que solo llevó trabajo común a la bolsa', async () => {
    await aprobadaSinCosto(planillaId, { desde: '2026-05-18', hasta: '2026-05-24' });
    await soloConTrabajoComun('2026-05-24');
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    const antes = await fijarElInicio('2026-05-24');
    const despues = await fijarElInicio('2026-05-25');

    expect(antes.cuerpo.error).toMatchObject({ codigo: 'inicio_de_jornales_en_una_planilla_aprobada' });
    expect(antes.cuerpo.error.mensaje).toContain('el 25/05/2026 o una fecha posterior');
    // Pasada la planilla, todavía la detienen los días de la cuadrilla que quedarían antes del inicio.
    expect(despues.cuerpo.error).toMatchObject({ codigo: 'inicio_de_jornales_despues_de_lo_anotado_en_el_dia' });
  });
});

const fijarElInicio = (valor: string) =>
  entorno.soporte.put('/api/configuracion/cultivos.jornales.origen_desde', {
    nivel: 'empresa',
    valor,
    motivo: 'Cambio de inicio',
  });

/** Una planilla aprobada de la que no salió costo (la copia de otra), como la de una oficina sin siembras. */
const aprobadaSinCosto = (modelo: string, periodo: { desde: string; hasta: string }) =>
  comoPropietario(
    `insert into planilla.planillas
       select (jsonb_populate_record(p, jsonb_build_object('id', gen_random_uuid(), 'numero', p.numero + 100,
         'estado', 'aprobada', 'desde', $2::text, 'hasta', $3::text))).*
       from planilla.planillas p where p.id = $1`,
    [modelo, periodo.desde, periodo.hasta],
  );

/** La planilla que termina ese día recibe una copia de una fila de la bolsa: costo sin siembra. */
const soloConTrabajoComun = (hasta: string) =>
  comoPropietario(
    `insert into cultivos.costos_de_planilla
       select (jsonb_populate_record(null::cultivos.costos_de_planilla,
         to_jsonb(c) || jsonb_build_object('id', gen_random_uuid(), 'planilla_id', p.id))).*
       from planilla.planillas p,
         lateral (select * from cultivos.costos_de_planilla
                   where empresa_id = p.empresa_id and ciclo_id is null and tipo <> 'reversa' limit 1) c
      where p.empresa_id = $1 and p.hasta = $2`,
    [e.cuenta.empresaId, hasta],
  );
