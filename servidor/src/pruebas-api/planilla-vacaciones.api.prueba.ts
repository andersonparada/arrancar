/** GOCE-1a: calcular, registrar y anular el goce de vacaciones, sus bloqueos y lo que le resta al finiquito. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto, rastroDe } from './planilla-trabajadores.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let goceId: string;

/** Dos días desde el martes 3 de marzo de 2026, dentro de la semana cuya ordinaria se aprueba. */
const goce = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  primerDia: '2026-03-03',
  diasHabiles: '2',
  pago: 'con_su_sueldo',
  ...cambios,
});

async function conSueldoFijo() {
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(500, { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' }),
  );
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
  const base = await prepararPlanilla(cuenta);
  const trabajador = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  return { ...trabajador, conceptos: base.conceptos };
}

async function aprobarLaPrimeraSemana() {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Goces',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Goces PL', usuario: 'propietariogoces', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Ajena de goces', usuario: 'propietarioajenogoces', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  escenario = await conSueldoFijo();
}, 120_000);

describe('calcular un goce', () => {
  it('da los días calendario, el regreso y lo que se pagaría, sin guardar nada', async () => {
    const calculado = await cuenta.propietario.post(`${RUTA}/calcular`, goce());

    expect(calculado.estado, JSON.stringify(calculado.cuerpo)).toBe(200);
    expect(calculado.cuerpo).toMatchObject({ ultimoDia: '2026-03-04', regreso: '2026-03-05', parte: 1 });
    expect(calculado.cuerpo.pago).toMatchObject({ total: '280.00' });
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from planilla.novedades where motivo_de_ausencia = 'vacaciones'`,
      [],
    );
    expect(fila!.n).toBe(0);
  });

  it('otra cuenta no ve a la persona', async () => {
    const respuesta = await ajena.propietario.post(`${RUTA}/calcular`, goce());

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
  });
});

describe('registrar un goce', () => {
  it('mientras no haya planilla de vacaciones no admite «planilla» ni «ya pagado»', async () => {
    for (const pago of ['planilla', 'ya_pagado']) {
      const respuesta = await cuenta.propietario.post(RUTA, goce({ pago }));
      expect(respuesta.cuerpo.error.codigo).toBe('goce_pendiente_de_planilla');
    }
  });

  it('«con su sueldo» exige la planilla de esos días aprobada', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, goce());

    expect(respuesta.cuerpo.error.codigo).toBe('goce_sin_sueldo_pagado');
  });

  it('se guarda como ausencia con motivo «vacaciones» y queda en la auditoría', async () => {
    await aprobarLaPrimeraSemana();

    const respuesta = await cuenta.propietario.post(RUTA, goce());

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    goceId = respuesta.cuerpo.novedadId;
    const [fila] = await comoPropietario(
      `select clase, motivo_de_ausencia, cantidad::float as cantidad, dias_habiles::float as habiles, pago_de_vacaciones
         from planilla.novedades where id = $1`,
      [goceId],
    );
    expect(fila).toMatchObject({ clase: 'ausencia', motivo_de_ausencia: 'vacaciones', cantidad: 2, habiles: 2 });
    expect((await rastroDe('planilla.novedades', goceId)).map(({ accion }) => accion)).toEqual(['crear']);
  });

  it('no se cruza con otro goce', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, goce({ primerDia: '2026-03-04' }));

    expect(respuesta.cuerpo.error.codigo).toBe('goce_se_cruza');
  });

  it('en un día de vacaciones no se anota otra ausencia', async () => {
    const respuesta = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: escenario.trabajadorId,
          fecha: '2026-03-04',
          clase: 'ausencia',
          motivoDeAusencia: 'injustificada',
          cantidad: '1',
        },
      ],
    });

    expect(JSON.stringify(respuesta.cuerpo)).toContain('vacaciones');
    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
  });

  it('las vacaciones gozadas no se pagan como monto con la relación vigente', async () => {
    const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
      id: string;
      naturaleza: string;
    }>;
    const concepto = conceptos.find(({ naturaleza }) => naturaleza === 'vacaciones_gozadas')!;

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: escenario.trabajadorId,
          fecha: '2026-03-10',
          clase: 'monto',
          conceptoId: concepto.id,
          monto: '500',
        },
      ],
    });

    expect(JSON.stringify(respuesta.cuerpo)).toContain('como goce');
    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
  });
});

describe('el finiquito y la anulación', () => {
  it('el finiquito resta los días hábiles del goce', async () => {
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: '2026-03-08',
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: '2026-03-08',
      hasta: '2026-03-08',
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const computos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/computos-de-finiquito`))
      .cuerpo as Array<{ prestacion: string; diasGozados: string }>;
    expect(computos.find(({ prestacion }) => prestacion === 'vacaciones')).toMatchObject({ diasGozados: '2.00' });
  });

  it('anulado el goce, las fechas quedan libres', async () => {
    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);

    const calculado = await cuenta.propietario.post(`${RUTA}/calcular`, goce());

    expect(calculado.cuerpo.cruces).toEqual([]);
  });
});
