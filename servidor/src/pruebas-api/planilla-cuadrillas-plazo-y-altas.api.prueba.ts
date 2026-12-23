import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  personaNueva,
  repartir,
  RUTA_DE_CUADRILLAS,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import { configurar, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';

/** El plazo del contrato, el primer día trabajado y lo que se consulta antes de dar de alta al repartir (PL-CU). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let permanente: string;
let temporal: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Plazos de cuadrilla',
    usuario: 'propietarioplazoscuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  permanente = await crearPuesto(cuenta, { naturalezaDeLaLabor: 'permanente', actividad: 'no_agricola' });
  temporal = await crearPuesto(cuenta, { actividad: 'no_agricola' });
});

const unDato = { conceptoDeUnidadesId: null, unidad: null };
const nuevaCuadrilla = (cambios: Record<string, unknown>) =>
  crearCuadrilla(cuenta, cuadrillaPropia(escenario, { ...unDato, ...cambios }));

const jornada = (cuadrillaId: string, fecha: string) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, personas: 1 });

const darDeAlta = (jornadaId: string, cambios: Record<string, unknown> = {}) =>
  repartir(cuenta, jornadaId, { asistentes: [{ personaNueva: personaNueva(), jornales: '1', ...cambios }] });

const relacionDe = async (respuesta: { cuerpo: any }) => {
  const [asistente] = respuesta.cuerpo.jornada.asistentes;
  const ficha = await cuenta.propietario.get(`/api/planilla/trabajadores/${asistente.trabajadorId}`);
  return { trabajadorId: asistente.trabajadorId as string, ...ficha.cuerpo.relaciones[0] };
};

const cuadrillaDe = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_CUADRILLAS}/${id}`)).cuerpo;

describe('el plazo del contrato de quien se da de alta al repartir', () => {
  it('un puesto permanente da contrato indefinido, con la cuadrilla con fecha, con hecho o cerrada', async () => {
    const id = await nuevaCuadrilla({ puestoId: permanente });
    const antes = await jornada(id, '2026-03-03');
    const despues = await jornada(id, '2026-03-04');
    const conFecha = await darDeAlta(antes);
    await cuenta.propietario.post(`${RUTA_DE_CUADRILLAS}/${id}/cerrar`, { vigenteHasta: '2026-03-31' });

    const cerrada = await darDeAlta(despues);

    expect([conFecha.estado, cerrada.estado], JSON.stringify([conFecha.cuerpo, cerrada.cuerpo])).toEqual([200, 200]);
    expect(await relacionDe(cerrada)).toMatchObject({ tipoDeContrato: 'indefinido', fechaDeFinEstimada: null });
    expect((await cuadrillaDe(id)).avisos).not.toContain('cuadrilla_sin_plazo');
  });

  it('un puesto temporal con fecha y hecho da contrato por el hecho, y sale en la contingencia si es verbal', async () => {
    const id = await nuevaCuadrilla({ puestoId: temporal });

    const respuesta = await darDeAlta(await jornada(id, '2026-03-05'));
    const contingencia = await cuenta.propietario.get(
      '/api/planilla/reportes/contingencia-laboral?desde=2026-03-01&hasta=2026-12-20',
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await relacionDe(respuesta)).toMatchObject({ tipoDeContrato: 'plazo_fijo', modalidadDelPlazo: 'hecho' });
    expect(JSON.stringify(contingencia.cuerpo)).toContain('contrato_verbal_no_permitido');
  });

  it('sin la fecha o sin el hecho avisa qué falta y el alta lo pide', async () => {
    const sinFecha = await nuevaCuadrilla({ puestoId: temporal, vigenteHasta: null });
    const sinHecho = await nuevaCuadrilla({ puestoId: temporal, descripcionDelHecho: null });

    const primera = await darDeAlta(await jornada(sinFecha, '2026-03-06'));
    const segunda = await darDeAlta(await jornada(sinHecho, '2026-03-06'));

    expect((await cuadrillaDe(sinFecha)).faltaParaElPlazo).toEqual(['vigenteHasta']);
    expect((await cuadrillaDe(sinHecho)).faltaParaElPlazo).toEqual(['descripcionDelHecho']);
    expect((await cuadrillaDe(sinHecho)).avisos).toContain('cuadrilla_sin_plazo');
    expect(primera.cuerpo.error.mensaje).toContain('fecha de fin estimada');
    expect(segunda.cuerpo.error.codigo).toBe('descripcion_del_hecho_requerida');
  });

  it('con la modalidad por fecha, un temporal solo con fecha da contrato hasta esa fecha', async () => {
    await configurar({ entorno, cuenta }, 'planilla.contratos.modalidad_temporal_predeterminada', 'fecha');
    const id = await nuevaCuadrilla({ puestoId: temporal, descripcionDelHecho: null });

    const respuesta = await darDeAlta(await jornada(id, '2026-03-09'));
    await configurar({ entorno, cuenta }, 'planilla.contratos.modalidad_temporal_predeterminada', 'hecho');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await relacionDe(respuesta)).toMatchObject({ tipoDeContrato: 'plazo_fijo', modalidadDelPlazo: 'fecha' });
  });
});

describe('el primer día que trabajó y lo que se revisa antes del alta', () => {
  it('antes de la jornada pide motivo y queda auditado; nunca antes de la cuadrilla', async () => {
    const id = await nuevaCuadrilla({ puestoId: permanente });
    const jornadaId = await jornada(id, '2026-03-20');

    const sinMotivo = await darDeAlta(jornadaId, { primerDia: '2026-03-18' });
    const muyAntes = await darDeAlta(jornadaId, { primerDia: '2026-03-01', motivoDelPrimerDia: 'Empezó antes' });
    const despues = await darDeAlta(jornadaId, { primerDia: '2026-03-21', motivoDelPrimerDia: 'Empezó antes' });
    const bien = await darDeAlta(jornadaId, { primerDia: '2026-03-18', motivoDelPrimerDia: 'Llegó dos días antes' });

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_del_primer_dia_requerido');
    expect([muyAntes.cuerpo.error.codigo, despues.cuerpo.error.codigo]).toEqual([
      'primer_dia_invalido',
      'primer_dia_invalido',
    ]);
    const relacion = await relacionDe(bien);
    expect(relacion).toMatchObject({ fechaDeInicio: '2026-03-18', antiguedadDesde: '2026-03-18' });
    const rastro = await rastroDe('planilla.trabajadores', relacion.trabajadorId);
    expect(JSON.stringify(rastro)).toContain('Llegó dos días antes');
  });

  it('con jornadas anteriores sin repartir avisa, o bloquea si así se configuró', async () => {
    const id = await nuevaCuadrilla({ puestoId: permanente });
    await jornada(id, '2026-03-10');
    const hoy = await jornada(id, '2026-03-11');
    const datos = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${hoy}/datos-para-altas`);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.altas_con_jornadas_anteriores', 'bloquear');

    const bloqueada = await darDeAlta(hoy);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.altas_con_jornadas_anteriores', 'avisar');
    const avisada = await darDeAlta(hoy);

    expect(datos.cuerpo).toMatchObject({
      faltaParaElPlazo: [],
      tipoDePago: 'jornal',
      altasConJornadasAnteriores: 'avisar',
      jornadasAnteriores: [{ fecha: '2026-03-10', personas: 1 }],
      jornadasAnterioresFueraDeAlcance: 0,
      jornadaAntigua: true,
    });
    expect(bloqueada.cuerpo.error.codigo).toBe('jornadas_anteriores_sin_repartir');
    expect(avisada.estado, JSON.stringify(avisada.cuerpo)).toBe(200);
    expect(avisada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('jornada_antigua');
  });

  it('la búsqueda dice desde cuándo trabaja quien no estaba ese día y el duplicado se avisa antes', async () => {
    const id = await nuevaCuadrilla({ puestoId: permanente });
    const nueva = personaNueva();
    const tarde = await jornada(id, '2026-03-25');
    await repartir(cuenta, tarde, { asistentes: [{ personaNueva: nueva, jornales: '1' }] });
    const antes = await jornada(id, '2026-03-24');

    const fuera = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${antes}/personas-fuera?buscar=${nueva.nombres}`);
    const repetida = await cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${antes}/posibles-duplicados`, {
      personas: [{ ...nueva, dpi: null, nit: null }, personaNueva()].map((p) => ({ nit: null, ...p })),
    });

    expect(fuera.cuerpo).toEqual([expect.objectContaining({ trabajaDesde: '2026-03-25', terminoEl: null })]);
    expect(repetida.cuerpo, JSON.stringify(repetida.cuerpo)).toEqual({ posibles: [true, false] });
  });

  it('sin permiso de registrar trabajadores no da de alta', async () => {
    const id = await nuevaCuadrilla({ puestoId: permanente });
    const jornadaId = await jornada(id, '2026-03-27');
    const repartidor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Reparte',
      permisos: [
        'planilla.jornadas-de-cuadrilla.ver',
        'planilla.jornadas-de-cuadrilla.repartir',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });

    const respuesta = await repartidor.put(`${RUTA_DE_JORNADAS}/${jornadaId}/reparto`, {
      repartidaEn: null,
      asistentes: [{ personaNueva: personaNueva(), jornales: '1' }],
    });

    expect(respuesta.estado).toBe(403);
  });
});
