import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  personaNueva,
  repartir,
  RUTA_DE_CUADRILLAS,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';

/** Lo que se avisa o se rechaza al anotar, cerrar, reabrir y anular, y quién puede buscar parecidos (PL-CU). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Avisos de cuadrilla',
    usuario: 'propietarioavisoscuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
});

const nuevaCuadrilla = (cambios: Record<string, unknown> = {}) =>
  crearCuadrilla(cuenta, cuadrillaPropia(escenario, cambios));

const anotar = (cuadrillaId: string, fecha: string) =>
  cuenta.propietario.post(RUTA_DE_JORNADAS, {
    cuadrillaId,
    localidadId: escenario.localidadId,
    fecha,
    personas: 1,
  });

const jornada = (cuadrillaId: string, fecha: string) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, personas: 1 });

const codigos = (respuesta: { cuerpo: any }) => respuesta.cuerpo.avisos.map((a: { codigo: string }) => a.codigo);

const usuarioCon = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'De avisos',
    permisos: [...permisos, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
  });

describe('los avisos al anotar una jornada', () => {
  it('dice si la planilla de esa fecha ya está calculada o aprobada', async () => {
    const id = await nuevaCuadrilla();
    const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 3)).id;
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
      novedades: [novedadDeDias(escenario, semana(3).desde)],
    });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    const calculada = await anotar(id, '2026-03-24');
    await cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${calculada.cuerpo.jornada.id}/anular`, { motivo: 'Prueba' });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    const aprobador = await usuarioCon('Aprueba', [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
    ]);
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de temporada',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const despues = await anotar(id, '2026-03-25');

    expect(codigos(calculada)).toContain('fecha_de_planilla_calculada');
    expect(codigos(calculada)).not.toContain('fecha_de_planilla_aprobada');
    expect(codigos(despues), JSON.stringify(despues.cuerpo)).toContain('fecha_de_planilla_aprobada');
  });

  it('avisa que ya hay otra jornada de la cuadrilla ese día', async () => {
    const id = await nuevaCuadrilla();

    const primera = await anotar(id, '2026-04-07');
    const segunda = await anotar(id, '2026-04-07');

    expect(codigos(primera)).not.toContain('jornada_repetida');
    expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(201);
    expect(codigos(segunda)).toContain('jornada_repetida');
  });
});

describe('cerrar, reabrir y anular', () => {
  it('cerrar avisa de las jornadas sin repartir y cerrada ya no admite otra', async () => {
    const id = await nuevaCuadrilla();
    await jornada(id, '2026-04-08');

    const cerrada = await cuenta.propietario.post(`${RUTA_DE_CUADRILLAS}/${id}/cerrar`, { vigenteHasta: '2026-04-30' });
    const tarde = await anotar(id, '2026-04-09');

    expect(cerrada.cuerpo.avisos, JSON.stringify(cerrada.cuerpo)).toContain('jornadas_sin_repartir_al_cerrar');
    expect(tarde.cuerpo.error?.codigo, JSON.stringify(tarde.cuerpo)).toBe('cuadrilla_cerrada');
  });

  it('reabrir no deja la fecha final antes de la última jornada', async () => {
    const id = await nuevaCuadrilla();
    await jornada(id, '2026-04-14');
    await cuenta.propietario.post(`${RUTA_DE_CUADRILLAS}/${id}/cerrar`, { vigenteHasta: '2026-04-30' });
    const reabrir = (vigenteHasta: string) =>
      cuenta.propietario.post(`${RUTA_DE_CUADRILLAS}/${id}/reabrir`, { vigenteHasta });

    const corta = await reabrir('2026-04-13');
    const justa = await reabrir('2026-04-14');

    expect(corta.cuerpo.error?.codigo, JSON.stringify(corta.cuerpo)).toBe('fecha_fuera_de_la_cuadrilla');
    expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(200);
  });

  it('sin el permiso de anular no se anula', async () => {
    const jornadaId = await jornada(await nuevaCuadrilla(), '2026-04-15');
    const sinAnular = await usuarioCon('Anota', [
      'planilla.jornadas-de-cuadrilla.ver',
      'planilla.jornadas-de-cuadrilla.crear',
      'planilla.jornadas-de-cuadrilla.repartir',
    ]);

    const respuesta = await sinAnular.post(`${RUTA_DE_JORNADAS}/${jornadaId}/anular`, { motivo: 'No me toca' });

    expect(respuesta.estado).toBe(403);
    expect((await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${jornadaId}`)).cuerpo.situacion).toBe('sin_repartir');
  });
});

describe('el encargado y la ausencia', () => {
  it('una propia se crea sin encargado y avisa que falta decir quién la dirige', async () => {
    const id = await nuevaCuadrilla({ encargadoTrabajadorId: null });

    const cuadrilla = await cuenta.propietario.get(`${RUTA_DE_CUADRILLAS}/${id}`);

    expect(cuadrilla.cuerpo.avisos).toContain('cuadrilla_sin_encargado');
  });

  it('una ausencia de varios días avisa en todos ellos y no en el siguiente', async () => {
    const ausencia = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: escenario.trabajadorId,
          fecha: '2026-04-20',
          clase: 'ausencia',
          conceptoId: null,
          motivoDeAusencia: 'injustificada',
          cantidad: '2',
        },
      ],
    });
    expect(ausencia.estado, JSON.stringify(ausencia.cuerpo)).toBe(201);
    const id = await nuevaCuadrilla();
    const avisosDe = async (fecha: string) =>
      codigos(
        await repartir(cuenta, await jornada(id, fecha), {
          asistentes: [{ trabajadorId: escenario.trabajadorId, jornales: '1' }],
        }),
      );

    expect(await avisosDe('2026-04-21')).toContain('asistente_con_ausencia');
    expect(await avisosDe('2026-04-22')).not.toContain('asistente_con_ausencia');
  });
});

describe('los posibles duplicados', () => {
  const personas = () => ({ personas: [{ ...personaNueva(), nit: null }] });

  it('buscan en toda la empresa: piden además registrar trabajadores y tienen límite por minuto', async () => {
    const jornadaId = await jornada(await nuevaCuadrilla(), '2026-04-23');
    const ruta = `${RUTA_DE_JORNADAS}/${jornadaId}/posibles-duplicados`;
    const soloReparte = await usuarioCon('Reparte', [
      'planilla.jornadas-de-cuadrilla.ver',
      'planilla.jornadas-de-cuadrilla.repartir',
    ]);

    const negada = await soloReparte.post(ruta, personas());
    const estados: number[] = [];
    for (let i = 0; i < 11; i += 1) estados.push((await cuenta.propietario.post(ruta, personas())).estado);

    expect(negada.estado).toBe(403);
    expect(estados.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(estados[10]).toBe(429);
  });
});
