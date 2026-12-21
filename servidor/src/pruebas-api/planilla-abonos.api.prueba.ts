/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.4): el abono es lo que el trabajador devuelve de un anticipo o una deuda con
 * el patrono. Baja el saldo, termina el descuento si lo deja en cero (sin condonar) y se anula con rastro.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'El trabajador devolvió el dinero';
const PERMISOS = [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.descuentos.ver', 'planilla.montos.ver'];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let abonador: ClienteApi;
let sinPermiso: ClienteApi;
let aprobador: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de abonos'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de abonos',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Abonos',
    usuario: 'propietarioabonos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  abonador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Abona',
    permisos: [...PERMISOS, 'planilla.anticipos.abonar'],
  });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Abonar',
    permisos: PERMISOS,
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Abonos',
    permisos: [...PERMISOS, 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de abonos'`, []);
});

const deudaDe = (cambios: Record<string, unknown> = {}) =>
  crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00', ...cambios }),
  );
const abonar = (descuentoId: string, monto: string, cambios: Record<string, unknown> = {}) =>
  abonador.post(`${RUTA}/${descuentoId}/abonos`, {
    monto,
    recibidoPor: 'Marta López',
    motivo: MOTIVO,
    ...cambios,
  });
const obtener = async (descuentoId: string) => (await cuenta.propietario.get(`${RUTA}/${descuentoId}`)).cuerpo;
const nuevaSemana = () => planillaConDias(cuenta, { escenario, semana: semana++ });

describe('registrar un abono', () => {
  it('baja el saldo, deja el descuento vigente y queda en la auditoría', async () => {
    const descuento = await deudaDe();
    const respuesta = await abonar(descuento.id, '30.00');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ monto: '30.00', forma: 'efectivo', terminoElDescuento: false });
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', abonado: '30.00', saldo: '70.00' });
    const rastro = await rastroDe('planilla.descuentos', descuento.id);
    expect(rastro.at(-1)).toMatchObject({ accion: 'crear', anterior: { saldoAntes: '100.00', saldoDespues: '70.00' } });
  });

  it('el abono que deja el saldo en cero termina el descuento sin condonar', async () => {
    const descuento = await deudaDe();
    const respuesta = await abonar(descuento.id, '100.00');

    expect(respuesta.cuerpo.terminoElDescuento).toBe(true);
    expect(await obtener(descuento.id)).toMatchObject({
      estado: 'terminado',
      motivo: 'Saldo pagado con abono',
      saldo: '0.00',
    });
    const rastro = await rastroDe('planilla.descuentos', descuento.id);
    expect(rastro.map((entrada) => entrada.accion)).not.toContain('cerrar');
  });

  it('no pasa del saldo, ni de un descuento que no es anticipo ni deuda, ni sin el permiso', async () => {
    const descuento = await deudaDe();
    const demasiado = await abonar(descuento.id, '100.01');
    const prestamo = await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '10.00' }));
    const ajeno = await abonar(prestamo.id, '5.00');
    const sinElPermiso = await sinPermiso.post(`${RUTA}/${descuento.id}/abonos`, {
      monto: '5.00',
      recibidoPor: 'Marta López',
      motivo: MOTIVO,
    });

    expect(demasiado.cuerpo.error.codigo).toBe('abono_excede_el_saldo');
    expect(ajeno.cuerpo.error.codigo).toBe('descuento_no_se_abona');
    expect(sinElPermiso.estado).toBe(403);
  });

  it('pide quién recibió el efectivo, el motivo y un monto válido', async () => {
    const descuento = await deudaDe();
    const casos = [
      abonar(descuento.id, '0.00'),
      abonar(descuento.id, '5.001'),
      abonar(descuento.id, '5.00', { recibidoPor: 'M' }),
      abonar(descuento.id, '5.00', { motivo: 'corto' }),
    ];

    for (const respuesta of await Promise.all(casos)) {
      expect(respuesta.estado).toBe(400);
      expect(respuesta.cuerpo.error.codigo).toBe('abono_invalido');
    }
  });

  it('la lista trae los abonos del descuento en orden', async () => {
    const descuento = await deudaDe();
    await abonar(descuento.id, '10.00');
    await abonar(descuento.id, '20.00');

    const lista = await abonador.get(`${RUTA}/${descuento.id}/abonos`);

    expect(lista.cuerpo.map((abono: { monto: string }) => abono.monto)).toEqual(['10.00', '20.00']);
  });
});

describe('anular un abono', () => {
  it('sube el saldo; si había terminado el descuento, lo reabre con su rastro', async () => {
    const descuento = await deudaDe();
    const abono = (await abonar(descuento.id, '100.00')).cuerpo;

    const anulado = await abonador.post(`${RUTA}/${descuento.id}/abonos/${abono.id}/anular`, {
      motivo: 'Se anotó dos veces',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se anotó dos veces' });
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', abonado: '0.00', saldo: '100.00' });
    const acciones = (await rastroDe('planilla.descuentos', descuento.id)).map((entrada) => entrada.accion);
    expect(acciones).toEqual(expect.arrayContaining(['crear', 'anular', 'reabrir']));
  });

  it('no se anula dos veces y pide motivo', async () => {
    const descuento = await deudaDe();
    const abono = (await abonar(descuento.id, '10.00')).cuerpo;
    const ruta = `${RUTA}/${descuento.id}/abonos/${abono.id}/anular`;

    const sinMotivo = await abonador.post(ruta, { motivo: 'corto' });
    await abonador.post(ruta, { motivo: 'Se anotó dos veces' });
    const repetido = await abonador.post(ruta, { motivo: 'Se anotó dos veces' });

    expect(sinMotivo.cuerpo.error.codigo).toBe('abono_invalido');
    expect(repetido.cuerpo.error.codigo).toBe('abono_ya_anulado');
  });
});

describe('el abono y las planillas', () => {
  const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  const aprobar = (planillaId: string) =>
    aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
  const anularPlanilla = (planillaId: string) =>
    aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se calculó mal' });
  const montoDe = async (planillaId: string, descuentoId: string) =>
    (await recibosDe(cuenta.propietario, planillaId))[0]!.lineas.find((l) => l.descuentoProgramadoId === descuentoId)
      ?.monto;

  it('la planilla solo toma lo que falta después del abono y, al cubrirlo, termina el descuento', async () => {
    const descuento = await deudaDe({ cuota: '40.00', montoTotal: '100.00' });
    await abonar(descuento.id, '70.00');
    const planilla = await nuevaSemana();
    await calcular(planilla);

    expect(await montoDe(planilla, descuento.id)).toBe('30.00');
    const aprobada = await aprobar(planilla);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado', saldo: '0.00' });

    await anularPlanilla(planilla);
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', saldo: '30.00' });
  });

  it('un abono que termina el descuento después de aprobar la planilla se reabre al anularla', async () => {
    const descuento = await deudaDe({ cuota: '40.00', montoTotal: '100.00' });
    const planilla = await nuevaSemana();
    await calcular(planilla);
    await aprobar(planilla);
    const saldo = (await obtener(descuento.id)).saldo as string;

    const abono = await abonar(descuento.id, saldo);
    expect(abono.cuerpo.terminoElDescuento).toBe(true);
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'terminado' });

    await anularPlanilla(planilla);
    expect(await obtener(descuento.id)).toMatchObject({ estado: 'vigente', saldo: '40.00' });
  });

  it('abonar después de calcular obliga a volver a calcular la planilla', async () => {
    const descuento = await deudaDe({ cuota: '40.00', montoTotal: '100.00' });
    const planilla = await nuevaSemana();
    await calcular(planilla);
    await abonar(descuento.id, '10.00');

    const rechazada = await aprobar(planilla);

    expect(rechazada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
  });
});
