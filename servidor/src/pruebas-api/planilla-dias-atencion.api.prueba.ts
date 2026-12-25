import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import { auditoriaDelDia } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { PERIODO_DE_CONTINGENCIA, RUTA_DE_CONTINGENCIA } from './planilla-reportes-contingencia.soporte.js';

/** PL-DIA-6b: atender lo que quedó por revisar y «No se le dio trabajo». */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let aDestajo: string;
let aprobador: ClienteApi;

const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);

async function guardado(cuerpo: unknown) {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string; avisos: { codigo: string }[] };
}

const unaPersonaConPuesto = async (puesto: Parameters<typeof crearPuesto>[1]) => {
  const puestoId = await crearPuesto(de.cuenta, puesto);
  const [id] = await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId });
  return id!;
};

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día atendido', 'propietariodiaatendido');
  aDestajo = await unaPersonaConPuesto({ tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Atendidos',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
}, 120_000);

describe('atender lo que quedó por revisar', () => {
  async function domingo(persona: string, fecha: string) {
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha,
        personas: [dias.presente(persona)],
        tarjetas: [dias.tarjeta(de.formas.porDia, [persona])],
      }),
    );
    const { revisiones } = await atencion.personaDelDia(de.cuenta.propietario, diaId, persona);
    return { diaId, revisionId: revisiones[0]!.id };
  }

  it('las horas sobre el máximo se pagan como extra, una sola vez', async () => {
    const persona = de.gente[4]!;
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-05',
        personas: [dias.presente(persona)],
        tarjetas: [dias.tarjeta(de.formas.porHora, [persona], { renglones: [{ persona, horas: '13' }] })],
      }),
    );
    const { revisiones } = await atencion.personaDelDia(de.cuenta.propietario, diaId, persona);
    const revisionId = revisiones[0]!.id;

    const primera = await atencion.atender(de.cuenta.propietario, revisionId, { atencion: 'pagada_como_extra' });
    const segunda = await atencion.atender(de.cuenta.propietario, revisionId, { atencion: 'pagada_como_extra' });

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    expect(segunda.cuerpo.error?.codigo, JSON.stringify(segunda.cuerpo)).toBe('revision_ya_atendida');
    const horas = (await atencion.novedadesDelDia(diaId)).filter((n) => n.clase === 'horas');
    expect(horas.map((n) => Number(n.cantidad)).sort()).toEqual([1, 4]);
    expect((await auditoriaDelDia(diaId)).map((a) => a.accion)).toContain('confirmar');
  }, 60_000);

  it('el domingo no se paga como extra: se paga aparte con un monto nuevo y la planilla se aprueba', async () => {
    const persona = de.gente[5]!;
    const { diaId, revisionId } = await domingo(persona, '2026-03-15');
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1);
    expect((await atencion.pendientes(de.cuenta.propietario)).porAtender).toContainEqual(
      expect.objectContaining({ revisionId, causa: 'descanso_o_asueto', enDescanso: true }),
    );

    const comoExtra = await atencion.atender(de.cuenta.propietario, revisionId, { atencion: 'pagada_como_extra' });
    const aparte = await atencion.atender(de.cuenta.propietario, revisionId, {
      atencion: 'pagada_aparte',
      conceptoId: de.escenario.conceptos.bono,
      monto: '260',
    });

    expect(comoExtra.cuerpo.error?.codigo).toBe('revision_no_se_paga_como_extra');
    expect(aparte.estado, JSON.stringify(aparte.cuerpo)).toBe(200);
    expect(await atencion.novedadesDelDia(diaId)).toMatchObject([{ clase: 'monto', monto: '260.00' }]);
    const despues = await atencion.personaDelDia(de.cuenta.propietario, diaId, persona);
    expect(despues.revisiones).toMatchObject([{ estado: 'atendida', atencion: 'pagada_aparte' }]);
    await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  }, 90_000);

  it('lo que quedó sin atender de una planilla ya aprobada aparece en la contingencia laboral', async () => {
    const persona = de.gente[10]!;
    await domingo(persona, '2026-03-15');

    const respuesta = await de.cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const filas = respuesta.cuerpo.filas as { aviso: string; detalle: string }[];
    expect(filas.filter((f) => f.aviso === 'trabajo_por_revisar')).toHaveLength(1);
  }, 60_000);

  it('el monto señalado es de esa persona y, atada la revisión, no se anula', async () => {
    const [persona, otra] = [de.gente[6]!, de.gente[7]!];
    const { revisionId } = await domingo(persona, '2026-03-22');
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 2);
    const anotar = async (trabajadorId: string) => {
      const monto = { trabajadorId, fecha: '2026-03-22', clase: 'monto', monto: '200' };
      const respuesta = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
        novedades: [{ ...monto, conceptoId: de.escenario.conceptos.bono }],
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      const [fila] = await comoPropietario<{ id: string }>(
        `select id from planilla.novedades where trabajador_id = $1 and fecha = '2026-03-22' and origen = 'manual'`,
        [trabajadorId],
      );
      return fila!.id;
    };
    const señalar = (novedadId: string) =>
      atencion.atender(de.cuenta.propietario, revisionId, { atencion: 'pagada_aparte', novedadId });

    const ajeno = await señalar(await anotar(otra));
    const novedadId = await anotar(persona);
    const propio = await señalar(novedadId);
    const anulado = await de.cuenta.propietario.post(`/api/planilla/novedades/${novedadId}/anular`, {
      motivo: 'Ya no corresponde pagarlo',
    });

    expect(ajeno.cuerpo.error?.codigo, JSON.stringify(ajeno.cuerpo)).toBe('novedad_no_sirve_para_la_revision');
    expect(propio.estado, JSON.stringify(propio.cuerpo)).toBe(200);
    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('revision_sin_su_pago');
  }, 60_000);

  it('quien no ve montos no atiende, y otra empresa no encuentra la revisión', async () => {
    const { revisionId } = await domingo(de.gente[8]!, '2026-03-29');
    const sinMontos = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: ['planilla.dias-de-cuadrilla.ver', 'planilla.dias-de-cuadrilla.editar'],
    });
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Atiende ajeno',
      usuario: 'propietarioatiendeajeno',
      modulos: ['terceros', 'planilla'],
    });
    const cuerpo = { atencion: 'pagada_como_extra' };

    expect((await atencion.atender(sinMontos, revisionId, cuerpo)).estado).toBe(403);
    expect((await atencion.atender(ajena.propietario, revisionId, cuerpo)).estado).toBe(404);
  }, 60_000);
});

describe('no se le dio trabajo', () => {
  it('caso 30: quien cobra por tarea y vino sin labor cobra el mínimo de ese día, una vez', async () => {
    const jornalero = de.gente[9]!;
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-06',
        personas: [dias.presente(aDestajo), dias.presente(jornalero)],
      }),
    );
    const persona = await atencion.personaDelDia(de.cuenta.propietario, diaId, aDestajo);
    const otro = await atencion.personaDelDia(de.cuenta.propietario, diaId, jornalero);
    expect((await atencion.pendientes(de.cuenta.propietario)).porAtender).toContainEqual(
      expect.objectContaining({ tipo: 'sin_labor', trabajadorId: aDestajo }),
    );

    const noAplica = await atencion.sinTrabajo(de.cuenta.propietario, otro.asistenciaId);
    const marcado = await atencion.sinTrabajo(de.cuenta.propietario, persona.asistenciaId);
    const repetido = await atencion.sinTrabajo(de.cuenta.propietario, persona.asistenciaId);

    expect(noAplica.cuerpo.error?.codigo, JSON.stringify(noAplica.cuerpo)).toBe('sin_trabajo_no_aplica');
    expect(marcado.estado, JSON.stringify(marcado.cuerpo)).toBe(200);
    expect(repetido.cuerpo.error?.codigo).toBe('sin_trabajo_no_aplica');
    const suyas = (await atencion.novedadesDelDia(diaId)).filter((n) => n.trabajador_id === aDestajo);
    const [minimo] = await comoPropietario<{ precio: string }>(
      `select precio::text as precio from planilla.novedades where id = $1`,
      [suyas[0]!.id],
    );
    expect(suyas).toMatchObject([{ clase: 'dias', cantidad: '1.00' }]);
    expect(Number(minimo!.precio)).toBeGreaterThan(100);
    expect((await atencion.personaDelDia(de.cuenta.propietario, diaId, aDestajo)).sinTrabajoAsignado).toBe(true);
    expect((await atencion.pendientes(de.cuenta.propietario)).porAtender.map((p) => p.trabajadorId)).not.toContain(
      aDestajo,
    );
  }, 60_000);
});
