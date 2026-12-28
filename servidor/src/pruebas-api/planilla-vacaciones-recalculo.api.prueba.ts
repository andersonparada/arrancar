/**
 * VAC-2c: ajustar a mano la ordinaria después de registrar el goce no oculta que se calculó sin él, y el séptimo se paga
 * igual en un grupo quincenal cuya semana cruza de período. Además, los pasos para anular ponen antes la complementaria sin
 * aprobar y la fecha de pago propuesta a las vacaciones salta descansos y asuetos. Jornal de Q150.00.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let puestoId: string;
let grupos = 0;

async function crear(ruta: string, cuerpo: object) {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function persona(periodicidad: 'semanal' | 'quincenal' = 'semanal'): Promise<EscenarioDePlanilla> {
  if (periodicidad === 'semanal') return prepararPlanilla(cuenta, { condicion: { puestoId } });
  const codigo = `QUI-${++grupos}`;
  const grupo = await crear('/api/planilla/grupos-de-pago', {
    ...{ codigo, nombre: codigo, periodicidad, diaDeDescanso: 0, localidadId: null, activo: true },
  });
  const preparado = await prepararPlanilla(cuenta, { condicion: { puestoId, grupoDePagoId: grupo.id } });
  return { ...preparado, grupoDePagoId: grupo.id };
}

const anotar = (de: EscenarioDePlanilla, fechas: string[]) =>
  crear(`${RUTA_DE_NOVEDADES}/campo`, { novedades: fechas.map((fecha) => novedadDeDias(de, fecha)) });

const registrarGoce = (de: EscenarioDePlanilla, primerDia: string, cambios: object = {}) =>
  crear(RUTA, { trabajadorId: de.trabajadorId, primerDia, diasHabiles: '3', ...cambios });

async function calcular(planillaId: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const aprobacion = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo' });

async function exigirRecalculo(planillaId: string): Promise<void> {
  expect((await aprobacion(planillaId)).cuerpo.error?.codigo).toBe('septimo_por_recalcular');
}

async function aprobar(planillaId: string): Promise<void> {
  const respuesta = await aprobacion(planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function planillaCalculada(de: EscenarioDePlanilla, datos: object): Promise<string> {
  const { id } = await crear(RUTA_DE_PLANILLAS, { grupoDePagoId: de.grupoDePagoId, ...datos });
  await calcular(id);
  return id;
}

async function deVacaciones(de: EscenarioDePlanilla, primerDia: string): Promise<string> {
  const id = await planillaCalculada(de, { tipo: 'vacaciones', desde: primerDia, hasta: primerDia });
  await aprobar(id);
  return id;
}

/** El séptimo que paga una planilla y la mitad del diario del goce, en centavos. */
async function cifrasDe(planillaId: string): Promise<{ septimo: number; medioDiario: number }> {
  const [fila] = await comoPropietario<{ septimo: number; medio: number }>(
    `select coalesce(sum(round(l.monto * 100)) filter (where c.clave_de_sistema = 'septimo_dia'), 0)::int as septimo,
            coalesce(max(round(l.valor * 100 / 2)) filter (where l.naturaleza = 'vacaciones_gozadas'), 0)::int as medio
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1`,
    [planillaId],
  );
  return { septimo: fila!.septimo, medioDiario: fila!.medio };
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Recálculo goce', usuario: 'propietariorecalculogoce', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  puestoId = (await crear('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '150' }))).id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Recalculo',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
}, 120_000);

describe('una línea ajustada después de registrar el goce', () => {
  it('no oculta que la ordinaria se calculó sin él: pide recalcularla y paga el séptimo completo', async () => {
    const de = await persona('quincenal');
    // La semana del 15 al 21 de junio termina en la segunda quincena; el goce es el lunes 15, de la primera.
    await anotar(de, ['2026-06-16', '2026-06-17', '2026-06-18', '2026-06-19', '2026-06-20']);
    const ordinaria = await planillaCalculada(de, { desde: '2026-06-16', hasta: '2026-06-30' });
    await registrarGoce(de, '2026-06-15', { diasHabiles: '1' });

    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${ordinaria}/recibos`)).cuerpo;
    // Se ajusta la bonificación, que no entra en el séptimo.
    const linea = recibo.lineas.find((l: { codigo: string }) => l.codigo.startsWith('BONI'));
    const ajustado = await cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${ordinaria}/recibos/${recibo.id}/lineas/${linea.id}`,
      { monto: '1.00', motivo: 'Se revisó la asistencia' },
    );
    expect(ajustado.estado, JSON.stringify(ajustado.cuerpo)).toBe(200);
    await exigirRecalculo(ordinaria);
    await calcular(ordinaria);
    await aprobar(ordinaria);
    const vacaciones = await cifrasDe(await deVacaciones(de, '2026-06-15'));

    // Cinco días de Q150.00 más el diario del goce, entre seis.
    expect(vacaciones.septimo).toBe(0);
    const completo = 12_500 + vacaciones.medioDiario / 3;
    expect(Math.abs((await cifrasDe(ordinaria)).septimo - completo)).toBeLessThanOrEqual(1);
  });
});

describe('la de vacaciones calculada antes de aprobar la ordinaria', () => {
  /** La quincena del 16 calculada, el goce del lunes 15 registrado después y su planilla de vacaciones ya calculada. */
  async function calculadasSinElSeptimo() {
    const de = await persona('quincenal');
    await anotar(de, ['2026-06-16', '2026-06-17', '2026-06-18', '2026-06-19', '2026-06-20']);
    const ordinaria = await planillaCalculada(de, { desde: '2026-06-16', hasta: '2026-06-30' });
    const { novedadId } = await registrarGoce(de, '2026-06-15', { diasHabiles: '1' });
    const vacaciones = await planillaCalculada(de, { tipo: 'vacaciones', desde: '2026-06-15', hasta: '2026-06-15' });
    return { novedadId, ordinaria, vacaciones };
  }

  async function rehacerYAprobar(ordinaria: string) {
    await exigirRecalculo(ordinaria);
    await calcular(ordinaria);
    await aprobar(ordinaria);
  }

  /** La ordinaria paga el séptimo completo de la semana y la de vacaciones nada. */
  async function exigirSeptimoUnaVez(ordinaria: string, vacaciones: string) {
    const deGoce = await cifrasDe(vacaciones);
    expect(deGoce.septimo).toBe(0);
    const completo = 12_500 + deGoce.medioDiario / 3;
    expect(Math.abs((await cifrasDe(ordinaria)).septimo - completo)).toBeLessThanOrEqual(1);
  }

  it('la ordinaria pide recalcular y paga el séptimo completo', async () => {
    const { ordinaria, vacaciones } = await calculadasSinElSeptimo();

    await rehacerYAprobar(ordinaria);
    await aprobar(vacaciones);

    await exigirSeptimoUnaVez(ordinaria, vacaciones);
  });

  it('también si la de vacaciones se aprobó primero', async () => {
    const { ordinaria, vacaciones } = await calculadasSinElSeptimo();

    await aprobar(vacaciones);
    await rehacerYAprobar(ordinaria);

    await exigirSeptimoUnaVez(ordinaria, vacaciones);
  });

  it('con una ordinaria sin el goce aprobada antes de este control, la de vacaciones pide recalcular', async () => {
    const { novedadId, ordinaria, vacaciones } = await calculadasSinElSeptimo();
    await calcular(ordinaria);
    await aprobar(ordinaria);
    // Como quedó una aprobada antes del control: calculada sin saber del goce. La aprobada no se toca; se mueve el goce.
    await comoPropietario(
      `update planilla.novedades n set creado_en = p.calculada_en + interval '1 millisecond'
         from planilla.planillas p where p.id = $1 and n.id = $2`,
      [ordinaria, novedadId],
    );

    await exigirRecalculo(vacaciones);
    await calcular(vacaciones);
    await aprobar(vacaciones);
  });
});

/** Lunes 15 a miércoles 17 de junio trabajados (el 15 cierra la primera quincena) y goce de jueves a sábado. */
async function quincenal(goceAntes: boolean) {
  const de = await persona('quincenal');
  await anotar(de, ['2026-06-15']);
  const primera = await planillaCalculada(de, { desde: '2026-06-01', hasta: '2026-06-15' });
  await aprobar(primera);
  await anotar(de, ['2026-06-16', '2026-06-17']);
  if (goceAntes) await registrarGoce(de, '2026-06-18');
  const segunda = await planillaCalculada(de, { desde: '2026-06-16', hasta: '2026-06-30' });
  await aprobar(segunda);
  if (!goceAntes) await registrarGoce(de, '2026-06-18');
  const vacaciones = await deVacaciones(de, '2026-06-18');
  return { ordinaria: await cifrasDe(segunda), vacaciones: await cifrasDe(vacaciones) };
}

describe('grupo quincenal con la semana que cruza de período', () => {
  it('paga lo mismo de séptimo con el goce registrado antes o después de aprobar la quincena', async () => {
    const antes = await quincenal(true);
    const despues = await quincenal(false);

    expect(antes.vacaciones.septimo).toBe(0);
    expect(despues.vacaciones.septimo).toBe(despues.vacaciones.medioDiario);
    expect(despues.ordinaria.septimo + despues.vacaciones.septimo).toBe(antes.ordinaria.septimo);
  });
});

describe('los pasos para anular con una complementaria sin aprobar', () => {
  it('ponen antes descartarla, porque mientras exista la ordinaria no se anula', async () => {
    const de = await persona();
    await anotar(de, ['2026-03-02', '2026-03-03', '2026-03-04']);
    const { novedadId } = await registrarGoce(de, '2026-03-05');
    const { id: ordinaria } = await crearPlanillaDeLaSemana(cuenta, de, 0);
    await calcular(ordinaria);
    await aprobar(ordinaria);
    const complementaria = await crear(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});

    const { cuerpo } = await cuenta.propietario.get(`${RUTA}/${novedadId}/pasos-para-anular`);

    const pasos = cuerpo.pasos as Array<{ accion: string; planilla: { id: string } }>;
    expect(pasos.map(({ accion, planilla }) => `${accion}:${planilla.id}`)).toEqual([
      `descartar_planilla:${complementaria.id}`,
      `anular_planilla:${ordinaria}`,
    ]);
  });
});

describe('la fecha de pago propuesta a las vacaciones', () => {
  let grupoDePagoId: string;
  const propuesta = async (desde: string) =>
    crear(RUTA_DE_PLANILLAS, { grupoDePagoId, tipo: 'vacaciones', desde, hasta: desde });

  beforeAll(async () => {
    ({ grupoDePagoId } = await persona());
  });

  it('saliendo el lunes es el sábado, y el mes del IGSS la sigue al cambiar de mes', async () => {
    expect(await propuesta('2030-07-01')).toMatchObject({
      fechaDePago: '2030-06-29',
      mesDeSeguridadSocial: '2030-06-01',
    });
  });

  it('salta el asueto completo y se queda en el medio asueto', async () => {
    // El 1 de mayo de 2030 es miércoles y asueto; el 24 de diciembre, martes y medio asueto.
    expect(await propuesta('2030-05-02')).toMatchObject({ fechaDePago: '2030-04-30' });
    expect(await propuesta('2030-12-26')).toMatchObject({ fechaDePago: '2030-12-24' });
  });

  it('si ese día ya pasó, propone hoy', async () => {
    const [fila] = await comoPropietario<{ hoy: string }>(
      `select to_char(now() at time zone 'America/Guatemala', 'YYYY-MM-DD') as hoy`,
      [],
    );

    expect(await propuesta('2026-03-12')).toMatchObject({ fechaDePago: fila!.hoy });
  });
});
