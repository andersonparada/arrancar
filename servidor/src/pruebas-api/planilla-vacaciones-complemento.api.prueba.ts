/**
 * PL-COM-e: quien hace horas extra y goza «con su sueldo» cobra el complemento una sola vez, en la planilla de
 * vacaciones o, si la relación termina antes, en el finiquito. Sueldo de Q4,200.00: los 2 días del goce son Q280.00.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let goceId: string;
let vacacionesId: string;
let complemento: number;
let ordinariaDelGoceId: string;
let semanaDelGoce: { desde: string; hasta: string; fechaDePago: string };

const goce = () => ({
  trabajadorId: escenario.trabajadorId,
  primerDia: '2026-03-10',
  diasHabiles: '2',
  pago: 'con_su_sueldo',
});

const centavos = (monto: string) => Math.round(Number(monto) * 100);

const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

async function aprobar(planillaId: string) {
  const respuesta = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function lineasDe(planillaId: string): Promise<Array<{ codigo: string; monto: number; novedad: string | null }>> {
  return comoPropietario(
    `select c.codigo, round(l.monto * 100)::int as monto, l.novedad_id as novedad
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1`,
    [planillaId],
  );
}

const planillaDelGoce = async () => {
  const [fila] = await comoPropietario<{ planilla: string | null }>(
    `select planilla_id as planilla from planilla.novedades where id = $1`,
    [goceId],
  );
  return fila!.planilla;
};

async function crearPlanillaDeVacaciones() {
  const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: escenario.grupoDePagoId,
    tipo: 'vacaciones',
    desde: '2026-03-10',
    hasta: '2026-03-10',
    fechaDePago: '2026-03-16',
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** Dos semanas aprobadas: la primera con horas extra y la segunda, la del goce. */
async function aprobarDosSemanas() {
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  for (const semana of [0, 1]) {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, semana);
    if (semana === 0) {
      const anotada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
        novedades: [
          {
            trabajadorId: escenario.trabajadorId,
            fecha: '2026-03-03',
            clase: 'horas',
            conceptoId: conceptos.find(({ codigo }) => codigo === 'HORAS_EXTRA')!.id,
            cantidad: '4',
          },
        ],
      });
      expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBeLessThan(300);
    }
    expect((await calcular(planilla.id)).estado).toBe(200);
    await aprobar(planilla.id);
    if (semana === 1) await recordarLaOrdinaria(planilla.id);
  }
}

async function recordarLaOrdinaria(planillaId: string) {
  ordinariaDelGoceId = planillaId;
  const [fila] = await comoPropietario<typeof semanaDelGoce>(
    `select desde::text as desde, hasta::text as hasta, fecha_de_pago::text as "fechaDePago"
       from planilla.planillas where id = $1`,
    [planillaId],
  );
  semanaDelGoce = fila!;
}

const anularLaOrdinaria = async () => {
  const anulada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinariaDelGoceId}/anular`, {
    motivo: 'Se corrige',
  });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
};

/** Con `sueldoAjustado`, la ordinaria rehecha paga otro sueldo por esa semana. */
const rehacerLaOrdinaria = async (sueldoAjustado?: string) => {
  const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: escenario.grupoDePagoId,
    tipo: 'ordinaria',
    ...semanaDelGoce,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  ordinariaDelGoceId = creada.cuerpo.id;
  expect((await calcular(ordinariaDelGoceId)).estado).toBe(200);
  if (sueldoAjustado) await ajustarElSueldo(ordinariaDelGoceId, sueldoAjustado);
  await aprobar(ordinariaDelGoceId);
};

async function ajustarElSueldo(planillaId: string, monto: string) {
  const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos`;
  const [recibo] = (await cuenta.propietario.get(ruta)).cuerpo;
  const sueldo = recibo.lineas.find(({ codigo }: { codigo: string }) => codigo === 'SUELDO');
  expect(sueldo, JSON.stringify(recibo.lineas)).toBeDefined();
  const ajustada = await cuenta.propietario.patch(`${ruta}/${recibo.id}/lineas/${sueldo.id}`, {
    monto,
    motivo: 'Se corrige el sueldo de la semana',
  });
  expect(ajustada.estado, JSON.stringify(ajustada.cuerpo)).toBeLessThan(300);
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Complemento', usuario: 'propietariocomplemento', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(500, { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' }),
  );
  escenario = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Complemento',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  await aprobarDosSemanas();
}, 120_000);

describe('el complemento de las vacaciones «con su sueldo»', () => {
  it('con horas extra ya no se impide: se registra y dice cuánto falta', async () => {
    const calculado = await cuenta.propietario.post(`${RUTA}/calcular`, goce());
    expect(calculado.estado, JSON.stringify(calculado.cuerpo)).toBe(200);
    complemento = centavos(calculado.cuerpo.pago.total) - 28_000;
    expect(complemento).toBeGreaterThan(0);
    const aviso = calculado.cuerpo.avisos.find(({ codigo }: { codigo: string }) => codigo === 'goce_con_complemento');
    expect(centavos(aviso.detalle)).toBe(complemento);

    const registrado = await cuenta.propietario.post(RUTA, goce());

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    goceId = registrado.cuerpo.novedadId;
  });

  it('la planilla de vacaciones paga una línea enlazada al goce, sin bonificación, y lo toma', async () => {
    vacacionesId = await crearPlanillaDeVacaciones();

    const calculada = await calcular(vacacionesId);
    await calcular(vacacionesId);

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const lineas = await lineasDe(vacacionesId);
    expect(lineas).toContainEqual({ codigo: 'COMPL_VACACIONES', monto: complemento, novedad: goceId });
    expect(lineas.map(({ codigo }) => codigo)).not.toContain('BONIF_INCENTIVO');
    expect(await planillaDelGoce()).toBe(vacacionesId);
  });

  it('con la ordinaria de esos días anulada no se calcula ni se aprueba: se pagaría dos veces', async () => {
    await anularLaOrdinaria();

    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${vacacionesId}/aprobar`, {});
    const calculada = await calcular(vacacionesId);

    expect(aprobada.cuerpo.error?.codigo).toBe('complemento_sin_sueldo_pagado');
    expect(calculada.cuerpo.error?.codigo).toBe('complemento_sin_sueldo_pagado');
    await rehacerLaOrdinaria();
    expect((await calcular(vacacionesId)).estado).toBe(200);
    expect(await lineasDe(vacacionesId)).toContainEqual({
      codigo: 'COMPL_VACACIONES',
      monto: complemento,
      novedad: goceId,
    });
  });

  it('con la ordinaria rehecha con otro sueldo no se aprueba la cifra vieja: pide recalcular', async () => {
    await anularLaOrdinaria();
    await rehacerLaOrdinaria('900.00');

    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${vacacionesId}/aprobar`, {});

    expect(aprobada.cuerpo.error?.codigo, JSON.stringify(aprobada.cuerpo)).toBe('complemento_por_recalcular');
    expect((await calcular(vacacionesId)).estado).toBe(200);
    const recalculado = (await lineasDe(vacacionesId)).find(({ codigo }) => codigo === 'COMPL_VACACIONES');
    expect(recalculado?.monto).not.toBe(complemento);
    await anularLaOrdinaria();
    await rehacerLaOrdinaria();
    expect((await calcular(vacacionesId)).estado).toBe(200);
  });

  it('se paga una sola vez: otra planilla no lo encuentra y el goce no se anula sin devolver su pago', async () => {
    const otra = await crearPlanillaDeVacaciones();

    const calculada = await calcular(otra);
    const anulacion = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});

    expect(calculada.cuerpo.error?.codigo).toBe('planilla_sin_recibos');
    expect(anulacion.estado).toBeGreaterThanOrEqual(400);
    await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${otra}`);
  });

  it('si la relación termina sin haberlo pagado, entra en el finiquito, con la misma cifra', async () => {
    const descartada = await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${vacacionesId}`);
    expect(descartada.estado, JSON.stringify(descartada.cuerpo)).toBeLessThan(300);
    // La relación termina la semana siguiente: la del goce no es la de la fecha de fin.
    const siguiente = await crearPlanillaDeLaSemana(cuenta, escenario, 2);
    expect((await calcular(siguiente.id)).estado).toBe(200);
    await aprobar(siguiente.id);
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: '2026-03-22',
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: '2026-03-22',
      hasta: '2026-03-22',
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await anularLaOrdinaria();
    const sinLaOrdinaria = await calcular(creada.cuerpo.id);
    expect(sinLaOrdinaria.cuerpo.error?.codigo).toBe('complemento_sin_sueldo_pagado');
    await rehacerLaOrdinaria();

    const calculada = await calcular(creada.cuerpo.id);

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect(await lineasDe(creada.cuerpo.id)).toContainEqual({
      codigo: 'COMPL_VACACIONES',
      monto: complemento,
      novedad: goceId,
    });
    expect(await planillaDelGoce()).toBe(creada.cuerpo.id);
    const computos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/computos-de-finiquito`);
    const vacaciones = computos.cuerpo.find(({ prestacion }: { prestacion: string }) => prestacion === 'vacaciones');
    // El complemento no vuelve a restar los días del goce.
    expect(vacaciones.diasGozados).toBe('2.00');
    await aprobar(creada.cuerpo.id);
  });
});
