/** PL-8d (diseño de Planilla §37.5): reintegros, aumento de deuda, inicio de cobro lejano, deuda por daños y vale del período. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const configurar = (clave: string, valor: unknown) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reintegros y vales',
    usuario: 'reintegrosyvales',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Vales',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

const eventosDe = (nombre: string, descuentoId: string) =>
  comoPropietario<{ datos: Record<string, unknown> }>(
    `select datos from core.registro_de_eventos where nombre = $1 and datos->>'descuentoId' = $2`,
    [nombre, descuentoId],
  );

const aprobar = async (planillaId: string) => {
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
};

const lineaDe = async (planillaId: string, descuentoId: string) =>
  (await recibosDe(cuenta.propietario, planillaId))
    .flatMap(({ lineas }) => lineas)
    .find((linea) => linea.descuentoProgramadoId === descuentoId);

describe('un reintegro', () => {
  const MOTIVO = 'Se descontó de más en la planilla';
  let descuentoId: string;

  beforeAll(async () => {
    const descuento = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '50.00', montoTotal: '200.00' }),
    );
    descuentoId = descuento.id;
    await aprobar(await planillaConDias(cuenta, { escenario, semana: 0 }));
  });

  const reintegrar = (monto: string) =>
    cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros`, { monto, motivo: MOTIVO });

  it('no pasa de lo descontado', async () => {
    const respuesta = await reintegrar('50.01');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('reintegro_excede_lo_descontado');
  });

  it('en planilla queda como novedad que no se anula desde Novedades y se retira al anular el reintegro', async () => {
    const registrado = await reintegrar('20.00');
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const novedad = async () =>
      (
        await comoPropietario<{ id: string; estado: string }>(
          `select n.id, n.estado from planilla.novedades n
             join planilla.abonos_y_reintegros a on a.novedad_id = n.id where a.id = $1`,
          [registrado.cuerpo.id],
        )
      )[0]!;

    const directa = await cuenta.propietario.post(`/api/planilla/novedades/${(await novedad()).id}/anular`, {
      motivo: MOTIVO,
    });
    const anulado = await cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros/${registrado.cuerpo.id}/anular`,
      { motivo: MOTIVO },
    );

    expect(directa.cuerpo.error.codigo).toBe('novedad_de_un_descuento');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await novedad()).estado).toBe('anulada');
  });
});

describe('subir una deuda con el patrono', () => {
  const deuda = (cambios: Record<string, unknown> = {}) =>
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00', ...cambios });

  it('avisa, y con exigir_constancia pide una constancia nueva', async () => {
    const { id } = await crearDescuento(cuenta.propietario, deuda());
    const corregir = (cambios: Record<string, unknown>) =>
      cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${id}`, {
        ...deuda(cambios),
        motivo: 'Se amplió el préstamo',
      });

    const avisado = await corregir({ montoTotal: '300.00' });
    await configurar('planilla.descuentos.aumento_de_deuda', 'exigir_constancia');
    const rechazado = await corregir({ montoTotal: '400.00' });
    const conConstancia = await corregir({ montoTotal: '400.00', constanciaNumero: 'P-002' });
    await configurar('planilla.descuentos.aumento_de_deuda', null);

    expect(avisado.cuerpo.advertencias.map(({ codigo }: { codigo: string }) => codigo)).toContain('aumento_de_deuda');
    expect(rechazado.cuerpo.error.codigo).toBe('constancia_del_aumento_obligatoria');
    expect(conConstancia.estado, JSON.stringify(conConstancia.cuerpo)).toBe(200);
  });

  it('avisa si el cobro empieza lejos', async () => {
    const creado = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, deuda({ fechaDeInicio: '2030-01-07' }));

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.advertencias.map(({ codigo }: { codigo: string }) => codigo)).toContain(
      'inicio_de_cobro_lejano',
    );
  });

  it('una deuda por daños publica planilla.deuda_registrada', async () => {
    const { id } = await crearDescuento(
      cuenta.propietario,
      deuda({ subtipoDeDeuda: 'danos', constanciaTipo: 'aceptacion_escrita', constanciaNumero: 'D-1' }),
    );

    expect(await eventosDe('planilla.deuda_registrada', id)).toHaveLength(1);
  });
});

describe('el vale del período', () => {
  const vale = (cambios: Record<string, unknown> = {}) => ({
    trabajadorId: escenario.trabajadorId,
    monto: '5000.00',
    forma: 'efectivo_sin_banco',
    constancia: 'firma',
    pagador: 'Caja de la finca',
    valeDelPeriodo: true,
    fecha: '2026-03-09',
    ...cambios,
  });

  it('se rechaza si la empresa no lo tiene activado', async () => {
    const respuesta = await cuenta.propietario.post('/api/planilla/anticipos', vale());

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('vales_del_periodo_apagados');
  });

  it('cobra lo que alcance en su período y el excedente en los períodos mínimos', async () => {
    await configurar('planilla.anticipos.vales_del_periodo', true);
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', vale());
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const id = registrado.cuerpo.descuento.id as string;

    const primera = await planillaConDias(cuenta, { escenario, semana: 1 });
    await aprobar(primera);
    const segunda = await planillaConDias(cuenta, { escenario, semana: 2 });
    await aprobar(segunda);

    const tomada = await lineaDe(primera, id);
    const tomado = Number(tomada?.monto);
    expect(Number(tomada?.pendienteNoDescontado)).toBeCloseTo(5000 - tomado, 2);
    const cuota = Math.ceil(((5000 - tomado) * 100) / 5) / 100;
    const siguiente = await lineaDe(segunda, id);
    expect(Number(siguiente?.monto) + Number(siguiente?.pendienteNoDescontado)).toBeCloseTo(cuota, 2);
    const avisos = (await recibosDe(cuenta.propietario, primera)).flatMap(({ avisos }) => avisos);
    expect(avisos.map(({ codigo }) => codigo)).toContain('vale_excede_devengado');
  });
});
