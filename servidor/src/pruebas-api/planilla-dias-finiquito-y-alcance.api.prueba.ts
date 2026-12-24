import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

/** PL-DIA-5b: el finiquito con días sin completar o sin calcular, y quién calcula sin ver la finca donde se anotó. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let aprobador: ClienteApi;
let porSaco: string;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const PERMISOS_DE_APROBAR = ['planilla.planillas.ver', 'planilla.planillas.aprobar', 'planilla.montos.ver'];
const DE_CALCULAR = ['planilla.planillas.ver', 'planilla.planillas.calcular', 'planilla.montos.ver'];

async function anotar(datos: { fecha: string; persona: string; forma: string; localidadId?: string }) {
  const { fecha, persona, forma, localidadId = de.escenario.localidadId } = datos;
  const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId,
    fecha,
    localidadId,
    personas: [dias.presente(persona)],
    tarjetas: [dias.tarjeta(forma, [persona])],
  });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

async function calculada(cliente: ClienteApi, planillaId: string) {
  const respuesta = await cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { sinRecibo: { trabajadorId: string; codigo: string; aviso?: string }[] };
}

const aprobar = (cliente: ClienteApi, planillaId: string) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día y el finiquito', 'propietariodiafiniquito');
  porSaco = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'saco' });
  aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Finiquitos',
    permisos: [...PERMISOS_DE_APROBAR, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
  });
}, 120_000);

describe('quien anotó en otra finca', () => {
  it('no detiene a quien solo ve la finca de la persona, y quien anotó no aprueba', async () => {
    const otraFinca = (await prepararEscenario(de.cuenta)).localidadId;
    await anotar({ fecha: '2026-03-10', persona: de.gente[1]!, forma: de.formas.porDia, localidadId: otraFinca });
    const localidadIds = [de.escenario.localidadId];
    const usuario = (nombre: string, permisos: string[]) =>
      usuarioDeLocalidades(entorno, de.cuenta, { nombre, permisos, localidadIds });
    const calcula = await usuario('Calcula', DE_CALCULAR);
    const aprueba = await usuario('Firma', PERMISOS_DE_APROBAR);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1);

    await calculada(calcula, planilla.id);
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}/cambios-desde-la-ultima`;
    const delDia = async (cliente: ClienteApi) =>
      ((await cliente.get(ruta)).cuerpo.cambios as { papel: string; referenciaId: string | null }[]).filter(
        ({ papel }) => papel === 'dia_de_cuadrilla',
      );
    const sinVerlo = await delDia(aprueba);
    expect(sinVerlo.length).toBeGreaterThan(0);
    expect(sinVerlo.map(({ referenciaId }) => referenciaId)).toEqual(sinVerlo.map(() => null));
    expect((await delDia(de.cuenta.propietario)).every(({ referenciaId }) => referenciaId !== null)).toBe(true);
    const deQuienAnoto = await aprobar(de.cuenta.propietario, planilla.id);
    const aprobada = await aprobar(aprueba, planilla.id);

    expect(deQuienAnoto.cuerpo.error?.codigo, JSON.stringify(deQuienAnoto.cuerpo)).toBe(
      'interviniente_no_puede_aprobar',
    );
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  }, 60_000);
});

const terminarEl = async (trabajadorId: string, fechaDeFin: string) => {
  const respuesta = await de.cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

describe('quien solo anotó el día', () => {
  it('el caporal que anotó no aprueba la planilla que paga lo que anotó', async () => {
    const persona = de.gente[5]!;
    const caporal = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Caporal',
      apellidos: 'Que anota',
      permisos: [
        ...PERMISOS_DE_APROBAR,
        'planilla.dias-de-cuadrilla.ver',
        'planilla.dias-de-cuadrilla.crear',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId,
      fecha: '2026-03-31',
      personas: [dias.presente(persona)],
      tarjetas: [dias.tarjeta(de.formas.porDia, [persona])],
    });
    expect((await caporal.post(dias.RUTA_DE_DIAS, cuerpo)).estado).toBe(201);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 4);
    await calculada(de.cuenta.propietario, planilla.id);

    const delCaporal = await aprobar(caporal, planilla.id);
    const deOtro = await aprobar(aprobador, planilla.id);

    expect(delCaporal.cuerpo.error?.codigo, JSON.stringify(delCaporal.cuerpo)).toBe('interviniente_no_puede_aprobar');
    expect(deOtro.estado, JSON.stringify(deOtro.cuerpo)).toBe(200);
  }, 60_000);
});

describe('finiquito con un domingo trabajado', () => {
  it('deja fuera a quien tiene el domingo sin atender hasta que se atiende', async () => {
    const persona = de.gente[6]!;
    const DOMINGO = '2026-03-29';
    await terminarEl(persona, DOMINGO);
    await anotar({ fecha: DOMINGO, persona, forma: de.formas.porDia });
    const finiquito = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: de.escenario.grupoDePagoId,
      desde: DOMINGO,
      hasta: DOMINGO,
    });

    const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito.cuerpo.id}/calcular`, {});

    const [sinAtender] = await comoPropietario<{ n: string }>(
      `select count(*) as n from planilla.revisiones_del_dia where trabajador_id = $1 and estado = 'pendiente'`,
      [persona],
    );
    expect(sinAtender!.n).toBe('1');
    expect(JSON.stringify(calculo.cuerpo)).toContain('finiquito_con_salarios_pendientes');
    expect(JSON.stringify(calculo.cuerpo)).toContain('días de cuadrilla');
  }, 90_000);
});

describe('finiquito con días de cuadrilla', () => {
  const terminar = (trabajadorId: string) => terminarEl(trabajadorId, FIN);

  async function ordinariaAprobada(personas: string[]) {
    const { id } = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0);
    const novedades = personas.flatMap((trabajadorId) =>
      ['2026-03-02', '2026-03-03', '2026-03-04'].map((fecha) =>
        novedadDeDias({ ...de.escenario, trabajadorId }, fecha),
      ),
    );
    await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/novedades`, { novedades });
    await calculada(de.cuenta.propietario, id);
    const respuesta = await aprobar(aprobador, id);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  }

  it('deja fuera a quien tiene un día sin precio y no se aprueba con días anotados después de calcular', async () => {
    const [limpia, pendiente] = [de.gente[2]!, de.gente[3]!];
    for (const persona of [limpia, pendiente]) await terminar(persona);
    await ordinariaAprobada([limpia, pendiente]);
    await anotar({ fecha: FIN, persona: pendiente, forma: porSaco });
    const finiquito = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: de.escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    const id = finiquito.cuerpo.id as string;

    const { sinRecibo } = await calculada(de.cuenta.propietario, id);
    const fuera = sinRecibo.find(({ trabajadorId }) => trabajadorId === pendiente);
    expect(fuera?.codigo, JSON.stringify(sinRecibo)).toBe('finiquito_con_salarios_pendientes');
    expect(fuera?.aviso).toContain('días de cuadrilla');

    await anotar({ fecha: '2026-03-05', persona: limpia, forma: de.formas.porDia });
    const sinCalcular = await aprobar(aprobador, id);
    expect(sinCalcular.cuerpo.error?.codigo, JSON.stringify(sinCalcular.cuerpo)).toBe('dias_sin_calcular');

    await anotar({ fecha: FIN, persona: limpia, forma: porSaco });
    const sinPrecio = await aprobar(aprobador, id);
    expect(sinPrecio.cuerpo.error?.codigo, JSON.stringify(sinPrecio.cuerpo)).toBe('dias_por_completar');

    const recalculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
    expect(recalculo.cuerpo.error?.codigo, JSON.stringify(recalculo.cuerpo)).toBe('finiquito_con_salarios_pendientes');
    const [estado] = await comoPropietario<{ estado: string }>('select estado from planilla.planillas where id = $1', [
      id,
    ]);
    expect(estado?.estado).toBe('calculada');
  }, 90_000);

  it('lo que se paga aparte después de calcular obliga a calcular de nuevo antes de aprobar', async () => {
    const persona = de.gente[8]!;
    const DOMINGO = '2026-03-22';
    const { id: semana } = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 2);
    const novedades = [novedadDeDias({ ...de.escenario, trabajadorId: persona }, '2026-03-16')];
    await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana}/novedades`, { novedades });
    await calculada(de.cuenta.propietario, semana);
    expect((await aprobar(aprobador, semana)).estado).toBe(200);
    await terminarEl(persona, DOMINGO);
    const finiquito = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: de.escenario.grupoDePagoId,
      desde: DOMINGO,
      hasta: DOMINGO,
    });
    const id = finiquito.cuerpo.id as string;
    await calculada(de.cuenta.propietario, id);
    await anotar({ fecha: DOMINGO, persona, forma: de.formas.porDia });
    const [revision] = await comoPropietario<{ id: string }>(
      `select id from planilla.revisiones_del_dia where trabajador_id = $1 and vigente`,
      [persona],
    );
    const atendida = await atencion.atender(de.cuenta.propietario, revision!.id, {
      atencion: 'pagada_aparte',
      conceptoId: de.escenario.conceptos.bono,
      monto: '260',
    });
    expect(atendida.estado, JSON.stringify(atendida.cuerpo)).toBe(200);

    const sinCalcular = await aprobar(aprobador, id);
    await calculada(de.cuenta.propietario, id);
    const recalculada = await aprobar(aprobador, id);

    expect(sinCalcular.cuerpo.error?.codigo, JSON.stringify(sinCalcular.cuerpo)).toBe('dias_sin_calcular');
    expect(recalculada.estado, JSON.stringify(recalculada.cuerpo)).toBe(200);
    const [monto] = await comoPropietario<{ planilla_id: string }>(
      `select planilla_id from planilla.novedades where trabajador_id = $1 and clase = 'monto'`,
      [persona],
    );
    expect(monto!.planilla_id).toBe(id);
  }, 90_000);
});
