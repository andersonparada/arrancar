/**
 * GOCE-1b: la planilla de vacaciones (crear, calcular, aprobar, anular), la ordinaria que salta los días del goce y lo
 * que no se puede hacer entre las dos. Sueldo de Q4,200.00 y un goce de jueves a sábado (caso 6 del plan).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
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
});
