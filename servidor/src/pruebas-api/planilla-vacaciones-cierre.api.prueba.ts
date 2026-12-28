/**
 * GOCE-1b: la planilla de vacaciones se paga por banco o en efectivo; tras un finiquito aprobado (de la relación o de una
 * posterior de la cadena) no se toca el goce ni su pago; y dos solicitudes a la vez no registran dos veces.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { reingresar } from './planilla-finiquito-dos-relaciones.soporte.js';
import { darCuentaBancaria, estadoDe, PERMISOS_DE_PAGOS, RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { cruzarConElCandado } from './planilla-vacaciones.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();

interface Empresa {
  cuenta: CuentaDePrueba;
  aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
  puestoId: string;
}

let conBancos: Empresa;
let sinBancos: Empresa;
let consecutivo = 700;

async function empresa(nombre: string, usuario: string, modulos: string[]): Promise<Empresa> {
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const sueldo = { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' };
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(consecutivo++, sueldo));
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: nombre,
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  return { cuenta, aprobador, puestoId: puesto.cuerpo.id };
}

const persona = ({ cuenta, puestoId }: Empresa) => prepararPlanilla(cuenta, { condicion: { puestoId } });

const goce = (escenario: EscenarioDePlanilla, primerDia: string, diasHabiles = '3') => ({
  trabajadorId: escenario.trabajadorId,
  primerDia,
  diasHabiles,
  pago: 'planilla',
  observaciones: 'Pidió partirlas',
});

/** Registra el goce y deja aprobada la planilla de vacaciones que lo paga. */
async function vacacionesAprobadas(de: Empresa, escenario: EscenarioDePlanilla, primerDia: string) {
  const { propietario } = de.cuenta;
  const registrado = await propietario.post(RUTA, goce(escenario, primerDia));
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  const creada = await propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: escenario.grupoDePagoId,
    tipo: 'vacaciones',
    desde: primerDia,
    hasta: primerDia,
  });
  await aprobar(de, creada.cuerpo.id);
  const [recibo] = (await propietario.get(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/recibos`)).cuerpo;
  return { planillaId: creada.cuerpo.id as string, reciboId: recibo.id as string, goceId: registrado.cuerpo.novedadId };
}

async function terminar({ cuenta }: Empresa, escenario: EscenarioDePlanilla, fechaDeFin: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** El finiquito exige el salario al día: calcula y aprueba la ordinaria de la semana `n`. */
async function ordinariaAprobada(de: Empresa, escenario: EscenarioDePlanilla, n: number): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(de.cuenta, escenario, n);
  await aprobar(de, planilla.id);
}

async function aprobar(de: Empresa, planillaId: string): Promise<void> {
  const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}`;
  const calculada = await de.cuenta.propietario.post(`${ruta}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await de.aprobador.post(`${ruta}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

async function finiquitoAprobado(de: Empresa, escenario: EscenarioDePlanilla, fechaDeFin: string): Promise<void> {
  const { propietario } = de.cuenta;
  const creada = await propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: fechaDeFin,
    hasta: fechaDeFin,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await aprobar(de, creada.cuerpo.id);
}

const anularGoce = ({ cuenta }: Empresa, goceId: string) =>
  cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});

beforeAll(async () => {
  conBancos = await empresa('Vacaciones por banco', 'gocebanco', ['terceros', 'planilla', 'bancos']);
  sinBancos = await empresa('Vacaciones en efectivo', 'goceefectivo', ['terceros', 'planilla']);
}, 120_000);

describe('pagar una planilla de vacaciones', () => {
  it('por transferencia queda pagada', async () => {
    const escenario = await persona(conBancos);
    await darCuentaBancaria(conBancos.cuenta, escenario.trabajadorId);
    const { planillaId, reciboId } = await vacacionesAprobadas(conBancos, escenario, '2026-03-12');
    const { propietario } = conBancos.cuenta;
    const { cuentaBancariaId } = await cuentaConChequera(propietario, 'Vacaciones', '50000.00');

    const pago = await propietario.post(`${RUTA_DE_PAGOS}/transferencia`, { reciboIds: [reciboId], cuentaBancariaId });

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
  });

  it('en efectivo queda pagada', async () => {
    const escenario = await persona(sinBancos);
    const { planillaId, reciboId } = await vacacionesAprobadas(sinBancos, escenario, '2026-03-12');

    const pago = await sinBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      recibos: [{ reciboId, constancia: 'huella' }],
      pagador: 'Encargada de la finca',
    });

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
  });
});

describe('tras un finiquito aprobado', () => {
  it('no se anula la planilla de vacaciones ni su goce', async () => {
    const escenario = await persona(sinBancos);
    const { planillaId, goceId } = await vacacionesAprobadas(sinBancos, escenario, '2026-03-12');
    await ordinariaAprobada(sinBancos, escenario, 0);
    await ordinariaAprobada(sinBancos, escenario, 1);
    await terminar(sinBancos, escenario, '2026-03-15');
    await finiquitoAprobado(sinBancos, escenario, '2026-03-15');

    const planilla = await sinBancos.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, {
      motivo: 'Se calculó de más',
    });
    const anulacion = await anularGoce(sinBancos, goceId);

    expect(planilla.cuerpo.error?.codigo, JSON.stringify(planilla.cuerpo)).toBe('pago_ya_restado_por_otra_planilla');
    expect(anulacion.estado).toBeGreaterThanOrEqual(400);
    expect(anulacion.estado).toBeLessThan(500);
  });

  it('el de la relación que conserva la antigüedad también cierra los goces de la anterior', async () => {
    const escenario = await persona(sinBancos);
    const anterior = { ...goce(escenario, '2026-03-02', '1'), pago: 'ya_pagado' };
    const registrado = await sinBancos.cuenta.propietario.post(RUTA, anterior);
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    // La A termina sin finiquito y la B conserva su antigüedad.
    await ordinariaAprobada(sinBancos, escenario, 0);
    await terminar(sinBancos, escenario, '2026-03-08');
    const delSueldo = { ...escenario, puestoId: sinBancos.puestoId };
    const contabilidad = { cuenta: sinBancos.cuenta, escenario: delSueldo } as ContabilidadDePlanilla;
    await reingresar(contabilidad, { antiguedadDesde: '2026-03-02' });
    await ordinariaAprobada(sinBancos, escenario, 1);
    await terminar(sinBancos, escenario, '2026-03-15');
    await finiquitoAprobado(sinBancos, escenario, '2026-03-15');

    const alta = await sinBancos.cuenta.propietario.post(RUTA, goce(escenario, '2026-03-05', '1'));

    expect(alta.cuerpo.error?.codigo, JSON.stringify(alta.cuerpo)).toBe('goce_tras_finiquito');
  });
});

describe('dos solicitudes a la vez', () => {
  it('el mismo goce dos veces: uno se registra y el otro se cruza', async () => {
    const escenario = await persona(sinBancos);
    const enviar = () => sinBancos.cuenta.propietario.post(RUTA, goce(escenario, '2026-03-12'));

    const respuestas = await Promise.all([enviar(), enviar()]);

    const codigos = respuestas.map(({ estado, cuerpo }) => (estado === 201 ? 'registrado' : cuerpo.error?.codigo));
    expect(codigos.sort()).toEqual(['goce_se_cruza', 'registrado']);
  });

  it('el registro espera el candado de la persona y ve lo que la otra dejó', async () => {
    const escenario = await persona(sinBancos);
    const { trabajadorId } = escenario;
    const otroGoce = `insert into planilla.novedades (empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, fecha,
        clase, motivo_de_ausencia, cantidad, dias_habiles, pago_de_vacaciones, origen)
      values ($1, $2, $3, $4, date '2026-03-12', 'ausencia', 'vacaciones', 3, 3, 'planilla', 'manual')`;
    const { empresaId } = sinBancos.cuenta;

    const respuesta = await cruzarConElCandado(
      () => sinBancos.cuenta.propietario.post(RUTA, goce(escenario, '2026-03-12')),
      {
        empresaId,
        trabajadorId,
        cambio: otroGoce,
        parametros: [empresaId, trabajadorId, escenario.localidadId, escenario.grupoDePagoId],
      },
    );

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('goce_se_cruza');
  });

  it('la anulación espera el mismo candado y no anula dos veces', async () => {
    const escenario = await persona(sinBancos);
    const registrado = await sinBancos.cuenta.propietario.post(RUTA, goce(escenario, '2026-03-12'));
    const goceId = registrado.cuerpo.novedadId as string;

    const respuesta = await cruzarConElCandado(() => anularGoce(sinBancos, goceId), {
      empresaId: sinBancos.cuenta.empresaId,
      trabajadorId: escenario.trabajadorId,
      cambio: `update planilla.novedades set estado = 'anulada' where id = $1`,
      parametros: [goceId],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
  });
});
