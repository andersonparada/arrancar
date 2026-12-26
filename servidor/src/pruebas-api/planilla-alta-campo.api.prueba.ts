/**
 * ALTA-CAMPO por la API: con los jornales saliendo de Planilla, la Oficina crea una labor nueva, dice en qué se trabaja y
 * le pone precio; se anota el día, la planilla se aprueba y el costo llega a la siembra. Antes de aprobar se avisan los
 * días sin anotar y se detiene la localidad sin departamento.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  DE_LA_OFICINA,
  abrirOtraCuadrilla,
  anotar,
  anotarLaSemana,
  anotarHorasExtraDelMiercoles,
  calcularLaPlanilla,
  cambiarLaCuadrilla,
  creado,
  cuerpoDeLabor,
  fijarElSabadoCorto,
  ponerDepartamento,
  revisionDe,
} from './planilla-alta-campo.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const LABORES = '/api/planilla/labores';
const MOTIVOS = { motivoBajoMinimo: 'Acuerdo de la finca por temporada', motivoSinDocumento: 'Documentos en trámite' };
const DIAS = 'Ese miércoles llovió todo el día';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let oficina: ClienteApi;
let duena: ClienteApi;
let chapeoDeCultivos: string;
let chapeo: { laborId: string; formaId: string };
let planillaId: string;
let diaDelLunes: string;

const usuario = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'De Campo', permisos });

const uno = () => e.gente[1]!;
const todosMenos = (...fuera: string[]) => e.gente.filter((id) => !fuera.includes(id));

const calcular = (id: string) => calcularLaPlanilla(e, id);

const revision = (id: string) => revisionDe(e, id);

const aprobar = (cambios: Record<string, unknown> = {}) =>
  duena.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { ...MOTIVOS, ...cambios });

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'altacampo');
  await cultivos.jornalesDePlanilla(e.cuenta);
  await configurar({ entorno, cuenta: e.cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', true);
  // Quien es de planta se avisa aunque no tenga ni un día; un temporal, solo si viene seguido.
  await comoPropietario(
    `update planilla.relaciones_laborales set tipo_de_contrato = 'indefinido', fecha_de_fin_estimada = null where trabajador_id = $1`,
    [uno()],
  );
  const rubros = (await e.cuenta.propietario.get('/api/cultivos/rubros')).cuerpo as { id: string }[];
  const tipo = { nombre: 'Chapeo de ronda', rubroId: rubros[0]!.id, activo: true };
  const banderas = { aplicaInsumos: false, esCosecha: false, esTransformacion: false };
  chapeoDeCultivos = (await creado(e.cuenta.propietario, '/api/cultivos/tipos-de-labor', { ...tipo, ...banderas })).id;
  oficina = await usuario('Oficina', DE_LA_OFICINA);
  // Como en la finca: a la Oficina se le asignan sus localidades.
  const { usuario: suya } = (await oficina.get('/api/sesion')).cuerpo;
  const acceso = { localidadIds: [e.escenario.localidadId] };
  const asignada = await e.cuenta.propietario.put(`/api/empresas/localidades/accesos/${suya.id}`, acceso);
  expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBeLessThan(300);
  duena = await usuario('Duena', [
    'planilla.planillas.ver',
    'planilla.planillas.aprobar',
    'planilla.montos.ver',
    'planilla.grupos-de-pago.ver-todos',
    'empresas.localidades.ver-todas',
  ]);
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('una labor nueva', () => {
  it('pregunta en qué se trabaja y ofrece las labores de Cultivos libres', async () => {
    const enlaces = (await oficina.get(`${LABORES}/en-cultivos`)).cuerpo;

    expect(enlaces.preguntar).toBe(true);
    expect(enlaces.libres).toContainEqual(expect.objectContaining({ tipoDeLaborId: chapeoDeCultivos }));
    expect(enlaces.enlazadas).toEqual([expect.objectContaining({ nombre: 'Deshije' })]);
  });

  it('la Oficina la crea en una siembra, con su forma de pago', async () => {
    const labor = await creado(oficina, LABORES, cuerpoDeLabor('Chapeo de lote', { tipoDeLaborId: chapeoDeCultivos }));
    const forma = { forma: 'dia', usaJornalDeLaPersona: true };
    const conForma = await creado(oficina, `${LABORES}/${labor.id}/formas`, forma);
    chapeo = { laborId: labor.id, formaId: conForma.formas[0].id };

    expect(labor.destinoDelCosto).toBe('comun_del_campo');
    const enlaces = (await oficina.get(`${LABORES}/en-cultivos`)).cuerpo;
    expect(enlaces.enlazadas).toContainEqual({
      tipoDeLaborId: chapeoDeCultivos,
      nombre: 'Chapeo de ronda',
      laborId: labor.id,
    });
  });

  it('otra labor no puede tomar la misma de Cultivos, y no queda creada', async () => {
    const segunda = await oficina.post(LABORES, cuerpoDeLabor('Otra', { tipoDeLaborId: chapeoDeCultivos }));

    expect(segunda.cuerpo.error.codigo).toBe('labor_de_cultivos_ya_enlazada');
    const nombres = (await oficina.get(LABORES)).cuerpo.map((l: { nombre: string }) => l.nombre);
    expect(nombres).not.toContain('Otra');
  });
});

describe('el día, la planilla y el costo en la siembra', () => {
  beforeAll(async () => {
    diaDelLunes = await anotarLaSemana(e, chapeo.formaId, uno());
    planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10)).id;
    await anotarHorasExtraDelMiercoles(e, planillaId, uno());
    await calcular(planillaId);
  }, 180_000);

  it('la Oficina abre el día del caporal y lo corrige', async () => {
    // Ya calculada, la Oficina la devuelve a borrador para corregir el día.
    const devuelta = await oficina.post(`${RUTA_DE_PLANILLAS}/${planillaId}/volver-a-borrador`, {});
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(200);
    const abierto = await oficina.get(`${dias.RUTA_DE_DIAS}/${diaDelLunes}`);
    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(200);
    const lugar = cultivos.enLaSiembra(e.cicloId, e.lotes[1]);
    const escrito = dias.cuerpoDelDia(e.escenario, {
      ...{ cuadrillaId: e.cuadrillaId, fecha: '2026-05-11' },
      personas: todosMenos(uno()).map((id) => dias.presente(id)),
      tarjetas: [dias.tarjeta(chapeo.formaId, todosMenos(uno()), { lugar })],
    });
    const { localidadId: _l, cuadrillaId: _c, fecha: _f, ...cuerpo } = escrito;
    const corregido = await oficina.put(`${dias.RUTA_DE_DIAS}/${diaDelLunes}`, {
      ...{ ...cuerpo, claveDeIdempotencia: randomUUID() },
      ...{ version: abierto.cuerpo.version, motivo: 'Fue en el otro lote' },
    });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    await calcular(planillaId);
  });

  it('avisa los días sin anotar por cuadrilla y por persona, tenga recibo o no', async () => {
    const { diasSinAnotar, exigeMotivoDeDias } = await revision(planillaId);

    expect(exigeMotivoDeDias).toBe(true);
    expect(diasSinAnotar.cuadrillas).toEqual([expect.objectContaining({ fechas: ['2026-05-13'] })]);
    const deUno = diasSinAnotar.personas.find((p: { trabajadorId: string }) => p.trabajadorId === uno());
    const semana = ['2026-05-11', '2026-05-12', '2026-05-13', '2026-05-14', '2026-05-15'];
    expect(deUno.fechas).toEqual(semana);
    expect(diasSinAnotar.personas).toHaveLength(e.gente.length);
  });

  it('no espera días anteriores al inicio de la cuadrilla', async () => {
    await cambiarLaCuadrilla(e, `vigente_desde = '2026-05-14'`);

    const { diasSinAnotar } = await revision(planillaId);

    expect(diasSinAnotar.cuadrillas).toEqual([]);
    const fechas = diasSinAnotar.personas.flatMap((p: { fechas: string[] }) => p.fechas);
    expect(fechas.sort()[0]).toBe('2026-05-14');
    await cambiarLaCuadrilla(e, `vigente_desde = '2026-01-01'`);
  });

  it('avisa igual con la cuadrilla cerrada antes de aprobar', async () => {
    await cambiarLaCuadrilla(e, `estado = 'cerrada', vigente_hasta = '2026-05-17'`);

    const { diasSinAnotar } = await revision(planillaId);

    expect(diasSinAnotar.cuadrillas).toEqual([expect.objectContaining({ fechas: ['2026-05-13'] })]);
    expect(diasSinAnotar.personas).toHaveLength(e.gente.length);
    await cambiarLaCuadrilla(e, `estado = 'abierta', vigente_hasta = null`);
  });

  it('cerrada a mitad de semana, los días siguientes se esperan de la cuadrilla que sigue', async () => {
    const otraId = await abrirOtraCuadrilla(e, '2026-05-13');
    await cambiarLaCuadrilla(e, `estado = 'cerrada', vigente_hasta = '2026-05-12'`);

    const { diasSinAnotar } = await revision(planillaId);

    const siguientes = ['2026-05-13', '2026-05-14', '2026-05-15'];
    expect(diasSinAnotar.cuadrillas).toEqual([expect.objectContaining({ cuadrillaId: otraId, fechas: siguientes })]);
    const ruta = `${dias.RUTA_DE_DIAS}/sin-anotar?cuadrillaId=${otraId}&fecha=2026-05-15`;
    expect((await e.cuenta.propietario.get(ruta)).cuerpo).toEqual(siguientes.slice(0, 2));

    await comoPropietario('delete from planilla.cuadrillas where id = $1', [otraId]);
    const sinOtra = (await revision(planillaId)).diasSinAnotar;
    const deUno = sinOtra.personas.filter((p: { trabajadorId: string }) => p.trabajadorId === uno());
    expect(deUno).toContainEqual(expect.objectContaining({ cuadrillaId: null, fechas: siguientes }));
    await cambiarLaCuadrilla(e, `estado = 'abierta', vigente_hasta = null`);
  });

  it('al caporal le dice qué día de la semana falta anotar, sin contar el que tiene abierto', async () => {
    const ruta = `${dias.RUTA_DE_DIAS}/sin-anotar?cuadrillaId=${e.cuadrillaId}&fecha=`;

    expect((await e.cuenta.propietario.get(`${ruta}2026-05-15`)).cuerpo).toEqual(['2026-05-13']);
    expect((await e.cuenta.propietario.get(`${ruta}2026-05-13`)).cuerpo).toEqual(['2026-05-07']);
  });

  it('el sábado con horario fijado se espera aunque nadie haya trabajado ninguno', async () => {
    const anular = await fijarElSabadoCorto(e);

    const { cuadrillas } = (await revision(planillaId)).diasSinAnotar;
    await anular();
    expect(cuadrillas).toEqual([expect.objectContaining({ fechas: ['2026-05-13', '2026-05-16'] })]);
  });

  it('sin departamento en la localidad calcula, pero no deja aprobar', async () => {
    await ponerDepartamento(e, null);
    await calcular(planillaId);

    const rechazada = await aprobar({ motivoDiasSinAnotar: DIAS });

    expect(rechazada.cuerpo.error.codigo).toBe('localidad_sin_departamento');
    expect(rechazada.cuerpo.error.mensaje).toContain('no tiene departamento');
    const { localidadesSinDepartamento } = await revision(planillaId);
    expect(localidadesSinDepartamento).toEqual([expect.objectContaining({ id: e.escenario.localidadId })]);
    await ponerDepartamento(e, '01');
    await calcular(planillaId);
  });

  it('con días sin anotar pide un motivo y deja la lista en la auditoría', async () => {
    const sinMotivo = await aprobar();
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_dias_sin_anotar_requerido');

    const aprobada = await aprobar({ motivoDiasSinAnotar: DIAS });

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const [rastro] = await comoPropietario<{ anterior: { motivo: string; diasSinAnotar: { personas: unknown[] } } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'confirmar'`,
      [planillaId],
    );
    expect(rastro!.anterior.motivo).toBe(DIAS);
    expect(rastro!.anterior.diasSinAnotar.personas).toHaveLength(e.gente.length);
  });

  it('el costo llega a la siembra', async () => {
    const { costoReal } = (await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`)).cuerpo;

    expect(Number(costoReal)).toBeGreaterThan(0);
  });
});

describe('las labores sin decir en qué se trabajan', () => {
  let laborId: string;
  let otraPlanilla: string;
  let tipoDeRiego: string;

  beforeAll(async () => {
    const labor = await creado(e.cuenta.propietario, LABORES, cuerpoDeLabor('Riego suelto'));
    laborId = labor.id;
    const forma = { forma: 'dia', usaJornalDeLaPersona: true };
    const conForma = await creado(e.cuenta.propietario, `${LABORES}/${laborId}/formas`, forma);
    const tarjetas = [dias.tarjeta(conForma.formas[0].id, todosMenos())];
    await anotar(e, '2026-05-18', { personas: todosMenos(), tarjetas });
    otraPlanilla = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 11)).id;
    await calcular(otraPlanilla);
    // De planta otra vez, como en el primer bloque.
    await comoPropietario(
      `update planilla.relaciones_laborales set tipo_de_contrato = 'indefinido', fecha_de_fin_estimada = null where trabajador_id = $1`,
      [uno()],
    );
    const rubros = (await e.cuenta.propietario.get('/api/cultivos/rubros')).cuerpo as { id: string }[];
    const tipo = { nombre: 'Riego de ronda', rubroId: rubros[0]!.id, activo: true };
    const banderas = { aplicaInsumos: false, esCosecha: false, esTransformacion: false };
    tipoDeRiego = (await creado(e.cuenta.propietario, '/api/cultivos/tipos-de-labor', { ...tipo, ...banderas })).id;
  }, 120_000);

  it('se avisan en la planilla', async () => {
    expect((await revision(otraPlanilla)).laboresSinDestino).toEqual(['Riego suelto']);
  });

  it('al enlazarla dice qué días no cambian solos', async () => {
    const enlazada = await oficina.put(`${LABORES}/${laborId}`, cuerpoDeLabor('Riego suelto'));
    expect(enlazada.estado).toBe(403);
    const respuesta = await e.cuenta.propietario.put(
      `${LABORES}/${laborId}`,
      cuerpoDeLabor('Riego suelto', { tipoDeLaborId: tipoDeRiego }),
    );

    expect(respuesta.cuerpo.diasSinSiembra).toEqual(['2026-05-18']);
    expect((await revision(otraPlanilla)).laboresSinDestino).toEqual([]);
  });

  it('con la configuración apagada aprueba sin motivo, y la lista queda igual', async () => {
    await configurar({ entorno, cuenta: e.cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);

    const aprobada = await duena.post(`${RUTA_DE_PLANILLAS}/${otraPlanilla}/aprobar`, MOTIVOS);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const filas = await comoPropietario(
      `select 1 from core.auditoria where registro_id = $1 and accion = 'confirmar'`,
      [otraPlanilla],
    );
    expect(filas).toHaveLength(1);
  });
});
