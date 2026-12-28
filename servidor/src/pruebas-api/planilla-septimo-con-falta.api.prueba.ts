/**
 * SEP-1: la empresa elige si una falta sin justificar rebaja el séptimo o lo quita. Jornal de Q128.00: con cinco días y
 * una falta, en proporción se pagan Q746.67 y, si se pierde, Q640.00; lo perdido lo completa la complementaria cuando la
 * falta se justifica o se anula.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar, crearConceptoPorUnidad, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  apagarElComplemento,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const CLAVE = 'planilla.septimo.falta_injustificada';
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

const elegir = (modo: 'proporcional' | 'se_pierde') => configurar({ entorno, cuenta }, CLAVE, modo);

async function persona(
  periodicidad: 'semanal' | 'quincenal' = 'semanal',
  puesto = puestoId,
): Promise<EscenarioDePlanilla> {
  if (periodicidad === 'semanal') return prepararPlanilla(cuenta, { condicion: { puestoId: puesto } });
  const codigo = `QUI-${++grupos}`;
  const grupo = await crear('/api/planilla/grupos-de-pago', {
    ...{ codigo, nombre: codigo, periodicidad, diaDeDescanso: 0, localidadId: null, activo: true },
  });
  const condicion = { puestoId: puesto, grupoDePagoId: grupo.id };
  const preparado = await prepararPlanilla(cuenta, { condicion });
  return { ...preparado, grupoDePagoId: grupo.id };
}

const falta = (de: EscenarioDePlanilla, fecha: string, motivoDeAusencia = 'injustificada') => ({
  trabajadorId: de.trabajadorId,
  fecha,
  clase: 'ausencia',
  motivoDeAusencia,
  cantidad: '1',
});

const anotar = (novedades: object[]) => crear(`${RUTA_DE_NOVEDADES}/campo`, { novedades });

const dias = (de: EscenarioDePlanilla, fechas: string[]) => fechas.map((fecha) => novedadDeDias(de, fecha));

/** Lunes a viernes trabajados y falta el sábado, en la semana del 2 de marzo de 2026. */
const semanaConFalta = async (de: EscenarioDePlanilla) =>
  anotar([
    ...dias(de, ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06']),
    falta(de, '2026-03-07'),
  ]);

async function calcular(planillaId: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function aprobar(planillaId: string): Promise<void> {
  const respuesta = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function planillaCalculada(de: EscenarioDePlanilla, datos: object = semana(0)): Promise<string> {
  const { id } = await crear(RUTA_DE_PLANILLAS, { grupoDePagoId: de.grupoDePagoId, ...datos });
  await calcular(id);
  return id;
}

async function complementariaCalculada(ordinaria: string): Promise<string> {
  const { id } = await crear(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
  await calcular(id);
  return id;
}

/** Lo que paga una planilla por concepto de sistema, en centavos. */
async function pagado(planillaId: string, clave: string): Promise<number> {
  const [fila] = await comoPropietario<{ monto: number }>(
    `select coalesce(sum(round(l.monto * 100)), 0)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and (c.clave_de_sistema = $2 or c.codigo = $2)`,
    [planillaId, clave],
  );
  return fila!.monto;
}

const anular = (planillaId: string) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se rehace la planilla' });

/** Con la complementaria aprobada, la ordinaria no se anula antes que ella: el séptimo no sale dos veces. */
async function exigirAnularAntesLaComplementaria(ordinaria: string, complementaria: string): Promise<void> {
  expect((await anular(ordinaria)).cuerpo.error?.codigo).toBe('septimo_completado_en_complementaria');
  expect((await anular(complementaria)).estado).toBe(200);
  expect((await anular(ordinaria)).estado).toBe(200);
}

const avisosDe = async (planillaId: string) => {
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  return recibo.avisos as { codigo: string; detalle: string | null; monto?: string }[];
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Séptimo con falta',
    usuario: 'propietarioseptimofalta',
    modulos: ['terceros', 'planilla'],
  });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '128' }));
  puestoId = puesto.cuerpo.id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Septimo',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
}, 120_000);

describe('la variable del séptimo con falta', () => {
  it('por omisión paga Q746.67 y no avisa', async () => {
    const de = await persona();
    await semanaConFalta(de);
    const planilla = await planillaCalculada(de);

    expect((await pagado(planilla, 'JORNAL')) + (await pagado(planilla, 'septimo_dia'))).toBe(74_667);
    expect((await avisosDe(planilla)).map(({ codigo }) => codigo)).not.toContain('septimo_perdido_por_falta');
  });

  it('si se pierde paga Q640.00 y avisa la fecha con el monto', async () => {
    await elegir('se_pierde');
    const de = await persona();
    await semanaConFalta(de);
    const planilla = await planillaCalculada(de);

    expect((await pagado(planilla, 'JORNAL')) + (await pagado(planilla, 'septimo_dia'))).toBe(64_000);
    expect(await avisosDe(planilla)).toContainEqual(
      expect.objectContaining({ codigo: 'septimo_perdido_por_falta', detalle: '2026-03-07', monto: '106.67' }),
    );
  });
});

describe('la falta que se justifica o se anula después de aprobar', () => {
  it('justificada con un permiso sin goce, la complementaria completa el séptimo', async () => {
    await elegir('se_pierde');
    const de = await persona();
    await semanaConFalta(de);
    const ordinaria = await planillaCalculada(de);
    await aprobar(ordinaria);
    await anotar([falta(de, '2026-03-07', 'permiso_sin_goce')]);

    const complementaria = await complementariaCalculada(ordinaria);

    expect(await pagado(ordinaria, 'septimo_dia')).toBe(0);
    expect(await pagado(complementaria, 'septimo_dia')).toBe(10_667);
    await aprobar(complementaria);
    await exigirAnularAntesLaComplementaria(ordinaria, complementaria);
  });

  it('anulada la del tramo de la quincena anterior, la complementaria completa el séptimo una sola vez', async () => {
    await elegir('se_pierde');
    const de = await persona('quincenal');
    // La semana del 27 de julio al 2 de agosto termina en la primera quincena de agosto.
    const [anotada] = await anotar([falta(de, '2026-07-27')]);
    await anotar(dias(de, ['2026-07-28', '2026-07-29', '2026-07-30', '2026-07-31', '2026-08-01']));
    const ordinaria = await planillaCalculada(de, { desde: '2026-08-01', hasta: '2026-08-15' });
    await aprobar(ordinaria);
    await crear(`${RUTA_DE_NOVEDADES}/${anotada.id}/anular`, {});

    const complementaria = await complementariaCalculada(ordinaria);
    await aprobar(complementaria);

    expect(await pagado(ordinaria, 'septimo_dia')).toBe(0);
    expect(await pagado(complementaria, 'septimo_dia')).toBe(10_667);
    const otra = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${otra.cuerpo.id}/calcular`, {});
    expect(calculo.cuerpo.error?.codigo).toBe('planilla_sin_recibos');
  });

  it('en el mixto, la ordinaria pagó el séptimo del destajo y la complementaria completa la parte de jornal', async () => {
    await elegir('se_pierde');
    const mixto = await crearPuesto(cuenta, { tipoDePago: 'mixto', salarioBase: '128' });
    const porTarea = await crearConceptoPorUnidad(cuenta, 'TAREA_SEP', '32');
    const de = await persona('quincenal', mixto);
    const tarea = (fecha: string) => ({
      trabajadorId: de.trabajadorId,
      fecha,
      clase: 'unidades',
      conceptoId: porTarea,
      cantidad: '4',
    });
    // La semana del 27 de julio al 2 de agosto termina en la primera quincena de agosto.
    const [anotada] = await anotar([falta(de, '2026-07-27')]);
    await anotar([...dias(de, ['2026-07-28', '2026-07-29']), ...['2026-07-30', '2026-07-31', '2026-08-01'].map(tarea)]);
    const ordinaria = await planillaCalculada(de, { desde: '2026-08-01', hasta: '2026-08-15' });
    await aprobar(ordinaria);
    await crear(`${RUTA_DE_NOVEDADES}/${anotada.id}/anular`, {});

    const complementaria = await complementariaCalculada(ordinaria);

    expect(await pagado(ordinaria, 'septimo_dia')).toBe(6_400);
    expect(await pagado(complementaria, 'septimo_dia')).toBe(4_267);
    await aprobar(complementaria);
    await exigirAnularAntesLaComplementaria(ordinaria, complementaria);
  });

  it('un día trabajado anotado tarde, en proporción: la ordinaria no se anula antes que su complementaria', async () => {
    const de = await persona();
    await anotar(dias(de, ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06']));
    const ordinaria = await planillaCalculada(de);
    await aprobar(ordinaria);
    await anotar(dias(de, ['2026-03-07']));

    const complementaria = await complementariaCalculada(ordinaria);

    expect(await pagado(ordinaria, 'septimo_dia')).toBe(10_667);
    expect(await pagado(complementaria, 'septimo_dia')).toBe(2_133);
    await aprobar(complementaria);
    await exigirAnularAntesLaComplementaria(ordinaria, complementaria);
    const rehecha = await planillaCalculada(de);
    expect(await pagado(rehecha, 'septimo_dia')).toBe(12_800);
  });

  it('una falta de varios días justificada completa también el séptimo de la semana siguiente', async () => {
    await elegir('se_pierde');
    const de = await persona();
    // Del jueves 5 al lunes 9 de marzo: jueves, viernes, sábado y lunes (el domingo es el descanso).
    await anotar([
      ...dias(de, ['2026-03-02', '2026-03-03', '2026-03-04']),
      { ...falta(de, '2026-03-05'), cantidad: '4' },
    ]);
    await aprobar(await planillaCalculada(de));
    await anotar(dias(de, ['2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14']));
    const siguiente = await planillaCalculada(de, semana(1));
    await aprobar(siguiente);
    await anotar([{ ...falta(de, '2026-03-05', 'permiso_sin_goce'), cantidad: '4' }]);

    const complementaria = await complementariaCalculada(siguiente);

    expect(await pagado(siguiente, 'septimo_dia')).toBe(0);
    expect(await pagado(complementaria, 'septimo_dia')).toBe(10_667);
    await aprobar(complementaria);
    await exigirAnularAntesLaComplementaria(siguiente, complementaria);
  });
});

describe('la salida que se ofrece a la oficina', () => {
  it('el rechazo de anular una falta ya tomada dice cómo justificarla', async () => {
    const de = await persona();
    const [anotada] = await anotar([falta(de, '2026-03-07')]);
    await anotar(dias(de, ['2026-03-02', '2026-03-03']));
    await aprobar(await planillaCalculada(de));

    const rechazo = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${anotada.id}/anular`, {});

    expect(rechazo.cuerpo.error?.codigo).toBe('novedad_tomada');
    expect(rechazo.cuerpo.error?.mensaje).toContain('Justificar');
    expect(rechazo.cuerpo.error?.mensaje).toContain('complementaria');
  });

  it('con sueldo, la complementaria de un permiso con goce no devuelve el día ya descontado', async () => {
    const puesto = await cuenta.propietario.post(
      '/api/planilla/puestos',
      datosDePuesto(702, {
        tipoDePago: 'sueldo',
        salarioBase: '4000',
        unidadDelSalario: 'mes',
        periodicidad: 'quincenal',
      }),
    );
    const de = await persona('quincenal', puesto.cuerpo.id);
    await anotar([falta(de, '2026-08-04')]);
    const ordinaria = await planillaCalculada(de, { desde: '2026-08-01', hasta: '2026-08-15' });
    await aprobar(ordinaria);
    await anotar([falta(de, '2026-08-04', 'permiso_con_goce')]);

    const { id } = await crear(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});

    expect(calculo.cuerpo.planilla.totalDevengado).toBe('0.00');
  });
});
