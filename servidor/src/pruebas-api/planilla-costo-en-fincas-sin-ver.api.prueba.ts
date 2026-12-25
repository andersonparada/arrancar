/**
 * PL-11b por la API: aprobar y anular exigen ver todas las fincas donde la planilla paga labores; si no, el costo de la
 * finca que no se ve se perdería al aprobar o se quedaría en ella al anular.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let deUnaFinca: ClienteApi;
let deTodas: ClienteApi;
let planillaId: string;

const PERMISOS = [
  'planilla.planillas.ver',
  'planilla.planillas.aprobar',
  'planilla.planillas.anular',
  'planilla.montos.ver',
];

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

async function anotar(de: { fecha: string; localidadId: string; persona: string }, tarjeta: unknown): Promise<void> {
  const { fecha, localidadId, persona } = de;
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(e.cuenta, e.escenario),
    ...{ fecha, localidadId, tarjetas: [tarjeta] },
    personas: [dias.presente(persona)],
  });
  const respuesta = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

const aprobar = (cliente: ClienteApi) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });

const anular = (cliente: ClienteApi) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Faltó una persona' });

const cargos = async () =>
  comoPropietario<{ tipo: string; filas: number }>(
    `select tipo, count(*)::int as filas from cultivos.costos_de_planilla where planilla_id = $1 group by 1 order by 1`,
    [planillaId],
  );

/** Las personas son de la primera finca; una trabajó en su siembra y otra en el trabajo común de la segunda. */
beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'fincassinver', ['activos-fijos']);
  await cultivos.jornalesDePlanilla(e.cuenta);
  const [uno, dos] = e.gente as [string, string];
  const otraFinca = (await prepararEscenario(e.cuenta)).localidadId;
  const enElLote = dias.tarjeta(e.deshije, [uno], { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) });
  await anotar({ fecha: '2026-05-11', localidadId: e.escenario.localidadId, persona: uno }, enElLote);
  const delCampo = dias.tarjeta(await formaDeTrabajoComun(), [dos], { dondeTexto: 'Cercos' });
  await anotar({ fecha: '2026-05-12', localidadId: otraFinca, persona: dos }, delCampo);
  deUnaFinca = await usuarioDeLocalidades(entorno, e.cuenta, {
    nombre: 'Parcial',
    permisos: PERMISOS,
    localidadIds: [e.escenario.localidadId],
  });
  deTodas = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Completo',
    apellidos: 'De las fincas',
    permisos: [...PERMISOS, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
  });
  planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10)).id;
  const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('una planilla con labores en una finca que no se ve', () => {
  it('no la aprueba quien no la ve, y no queda nada cargado', async () => {
    const rechazo = await aprobar(deUnaFinca);

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe(
      'labores_de_la_planilla_fuera_de_alcance',
    );
    expect(await cargos()).toEqual([]);
  });

  it('no la anula quien no ve todos sus cargos, ni a medias', async () => {
    const aprobada = await aprobar(deTodas);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const rechazo = await anular(deUnaFinca);

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe('costo_de_la_planilla_no_visible');
    expect(await cargos()).toEqual([{ tipo: 'cargo', filas: 2 }]);
  });

  it('quien las ve todas la anula y quita el costo de las dos', async () => {
    const anulada = await anular(deTodas);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await cargos()).toEqual([
      { tipo: 'cargo', filas: 2 },
      { tipo: 'reversa', filas: 2 },
    ]);
  });
});
