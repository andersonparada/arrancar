/**
 * GOCE-1b: la planilla de vacaciones (crear, calcular, aprobar, anular), la ordinaria que salta los días del goce y lo
 * que no se puede hacer entre las dos. Sueldo de Q4,200.00 y un goce de jueves a sábado (caso 6 del plan).
 */
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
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
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let contabilidad: ContabilidadDePlanilla;
let goceId: string;
let ordinariaId: string;
let vacacionesId: string;

const goce = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  primerDia: '2026-03-12',
  diasHabiles: '3',
  pago: 'planilla',
  ...cambios,
});

const planillaDeVacaciones = (desde: string, hasta: string) =>
  cuenta.propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: escenario.grupoDePagoId,
    tipo: 'vacaciones',
    desde,
    hasta,
  });

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const aprobar = async (planillaId: string) => {
  const respuesta = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const anularElGoce = () => cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});

/** Las líneas de los recibos de una planilla, por nombre de naturaleza, en centavos. */
async function lineasDe(planillaId: string): Promise<Record<string, number>> {
  const filas = await comoPropietario<{ naturaleza: string; monto: number }>(
    `select l.naturaleza, sum(round(l.monto * 100))::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 group by l.naturaleza`,
    [planillaId],
  );
  return Object.fromEntries(filas.map(({ naturaleza, monto }) => [naturaleza, monto]));
}

async function avisosDe(planillaId: string): Promise<string> {
  const filas = await comoPropietario<{ avisos: unknown }>(
    `select avisos from planilla.recibos where planilla_id = $1`,
    [planillaId],
  );
  return JSON.stringify(filas);
}

type Respuesta = { estado: number; cuerpo: any };

/** Espera a que alguna transacción de esta base quede detenida por un candado. */
async function hastaQueEspere(): Promise<void> {
  for (let intento = 0; intento < 200; intento++) {
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
      [],
    );
    if (fila!.n > 0) return;
    await new Promise((listo) => setTimeout(listo, 50));
  }
  throw new Error('La operación no esperó el candado de la persona');
}

/** Hace de quien registra o anula un goce: tiene el candado de la persona y confirma cuando la operación ya espera. */
async function cruzarConUnGoce(operacion: () => Promise<Respuesta>, cambio: string, parametros: unknown[]) {
  const otra = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await otra.connect();
  try {
    await otra.query('begin');
    await otra.query(`select id from planilla.trabajadores where id = $1 for no key update`, [escenario.trabajadorId]);
    const pendiente = operacion();
    await hastaQueEspere();
    await otra.query(`select set_config('app.empresa_id', $1, true)`, [cuenta.empresaId]);
    await otra.query(cambio, parametros);
    await otra.query('commit');
    return await pendiente;
  } finally {
    await otra.end();
  }
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pago de goces', usuario: 'propietariopagogoces', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(500, { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' }),
  );
  escenario = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre: 'Goces pagados' });
}, 120_000);

describe('la ordinaria frente a un goce que se paga aparte', () => {
  it('«ya pagado» pide decir cuándo se pagó', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, goce({ pago: 'ya_pagado' }));

    expect(respuesta.cuerpo.error?.codigo).toBe('goce_invalido');
  });

  it('salta los días del goce y avisa que las vacaciones no se han pagado', async () => {
    const registrado = await cuenta.propietario.post(RUTA, goce());
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    goceId = registrado.cuerpo.novedadId;
    ordinariaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 1)).id;

    await calcular(ordinariaId);

    expect(await lineasDe(ordinariaId)).toMatchObject({ salario_ordinario: 56_000 });
    expect(await avisosDe(ordinariaId)).toContain('vacaciones_sin_pagar');
  });

  it('calculada, no deja anular el goce ni registrar otro sobre sus días', async () => {
    const anulacion = await anularElGoce();
    const otro = await cuenta.propietario.post(RUTA, goce({ primerDia: '2026-03-09', diasHabiles: '1' }));

    expect(anulacion.cuerpo.error?.codigo).toBe('goce_en_ordinaria_calculada');
    expect(otro.cuerpo.error?.codigo).toBe('goce_en_ordinaria_calculada');
  });
});

describe('la planilla de vacaciones', () => {
  it('sus primeros días van en un mismo mes', async () => {
    const respuesta = await planillaDeVacaciones('2026-03-01', '2026-04-30');

    expect(respuesta.cuerpo.error?.codigo).toBe('planilla_invalida');
  });

  it('se paga la víspera y se declara en ese mes', async () => {
    const creada = await planillaDeVacaciones('2026-03-12', '2026-03-31');

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      tipo: 'vacaciones',
      fechaDePago: '2026-03-11',
      fechaDeDevengo: '2026-03-11',
      mesDeSeguridadSocial: '2026-03-01',
    });
    vacacionesId = creada.cuerpo.id;
  });

  it('un recibo por goce: Q420.00, bonificación Q25.00 y, sin IGSS, neto Q445.00', async () => {
    await calcular(vacacionesId);
    await calcular(vacacionesId);

    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${vacacionesId}/recibos`)).cuerpo;
    expect(recibos).toHaveLength(1);
    expect(recibos[0]).toMatchObject({ neto: '445.00' });
    expect(await lineasDe(vacacionesId)).toMatchObject({
      vacaciones_gozadas: 42_000,
      bonificacion_incentivo: 2_500,
    });
  });

  it('tomado el goce, no se anula sin devolver su planilla', async () => {
    const respuesta = await anularElGoce();

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
  });

  it('aprobada llega a Contabilidad, cuadrada, y la ordinaria ya no avisa', async () => {
    await aprobar(vacacionesId);
    await calcular(ordinariaId);

    const [partida] = await comoPropietario<{ glosa: string; debe: number; haber: number }>(
      `select p.glosa, sum(round(l.debe * 100))::int as debe, sum(round(l.haber * 100))::int as haber
         from contabilidad.partidas p join contabilidad.lineas_de_partida l on l.partida_id = p.id
        where p.origen_documento_id = $1 group by p.id, p.glosa`,
      [vacacionesId],
    );
    expect(partida!.glosa).toContain('vacaciones');
    expect(partida!.debe).toBe(partida!.haber);
    expect(await avisosDe(ordinariaId)).not.toContain('vacaciones_sin_pagar');
    // La bonificación del mes no pasa de Q250.00 entre las dos.
    expect(await lineasDe(ordinariaId)).toMatchObject({ salario_ordinario: 56_000, bonificacion_incentivo: 3_333 });
  });

  it('otra planilla de vacaciones del mismo mes no lo vuelve a pagar', async () => {
    const otra = await planillaDeVacaciones('2026-03-01', '2026-03-31');

    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${otra.cuerpo.id}/calcular`, {});

    expect(calculada.cuerpo.error?.codigo).toBe('planilla_sin_recibos');
  });

  it('anulada, el goce vuelve a quedar por pagar', async () => {
    const anulada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${vacacionesId}/anular`, {
      motivo: 'Se calculó de más',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const [fila] = await comoPropietario<{ planilla_id: string | null }>(
      `select planilla_id from planilla.novedades where id = $1`,
      [goceId],
    );
    expect(fila!.planilla_id).toBeNull();
  });
});

describe('el goce «con su sueldo»', () => {
  it('con la ordinaria aprobada, «planilla» se rechaza y «con su sueldo» avisa en la cuadratura', async () => {
    await calcular(ordinariaId);
    await aprobar(ordinariaId);
    const dia = { primerDia: '2026-03-10', diasHabiles: '1', observaciones: 'Pidió el día' };

    const doble = await cuenta.propietario.post(RUTA, goce(dia));
    const conSueldo = await cuenta.propietario.post(RUTA, goce({ ...dia, pago: 'con_su_sueldo' }));
    const cuadraturas = await cuenta.propietario.get('/api/contabilidad/reportes/cuadraturas?corte=2026-03-31');

    expect(doble.cuerpo.error?.codigo).toBe('goce_en_sueldo_pagado');
    expect(conSueldo.estado, JSON.stringify(conSueldo.cuerpo)).toBe(201);
    expect(JSON.stringify(cuadraturas.cuerpo)).toContain('con su sueldo');
  });

  it('aprobada la ordinaria que saltó los días de un goce, ya no se anula: quedarían sin pagar', async () => {
    const respuesta = await anularElGoce();

    expect(respuesta.cuerpo.error?.codigo).toBe('goce_saltado_en_planilla');
  });
});

describe('a jornal, con la ordinaria aprobada', () => {
  it('no se registra un goce que vuelve a pagar el descanso de su séptimo', async () => {
    const jornalero = await prepararPlanilla(cuenta);
    for (const fecha of ['2026-03-02', '2026-03-03', '2026-03-04']) {
      await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [novedadDeDias(jornalero, fecha)] });
    }
    const planilla = await crearPlanillaDeLaSemana(cuenta, jornalero, 0);
    await calcular(planilla.id);
    await aprobar(planilla.id);

    const conDomingo = goce({ trabajadorId: jornalero.trabajadorId, primerDia: '2026-03-05', diasHabiles: '6' });
    const respuesta = await cuenta.propietario.post(RUTA, conDomingo);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('goce_en_dias_pagados');
  });
});

describe('calcular a la vez que se toca un goce', () => {
  it('la ordinaria espera y salta los días del goce recién registrado', async () => {
    const semana = await crearPlanillaDeLaSemana(cuenta, escenario, 2);
    const registrar = `insert into planilla.novedades (empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, fecha,
        clase, motivo_de_ausencia, cantidad, dias_habiles, pago_de_vacaciones, origen)
      select empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, date '2026-03-17', clase, motivo_de_ausencia, 1, 1,
             'planilla', origen from planilla.novedades where id = $1`;

    const calculada = await cruzarConUnGoce(
      () => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana.id}/calcular`, {}),
      registrar,
      [goceId],
    );

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect(await lineasDe(semana.id)).toMatchObject({ salario_ordinario: 84_000 });
  });

  it('la de vacaciones no paga el goce que se anuló mientras esperaba', async () => {
    const creada = await planillaDeVacaciones('2026-03-17', '2026-03-17');
    const anular = `update planilla.novedades set estado = 'anulada'
      where trabajador_id = $1 and fecha = date '2026-03-17' and motivo_de_ausencia = 'vacaciones'`;

    const calculada = await cruzarConUnGoce(
      () => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {}),
      anular,
      [escenario.trabajadorId],
    );

    expect(calculada.cuerpo.error?.codigo, JSON.stringify(calculada.cuerpo)).toBe('planilla_sin_recibos');
  });
});
