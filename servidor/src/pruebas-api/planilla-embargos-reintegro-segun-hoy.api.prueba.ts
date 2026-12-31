/**
 * PL-EMB-2d (§43.19): si la persona ya no trabaja aquí se decide con hoy y no con la fecha que se escriba en el reintegro.
 * El reloj de la aplicación va un día adelante del de la base: así el día de la autorización es una fecha atrasada válida.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  aprobar,
  autorizarDevolver,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const UN_DIA = 86_400_000;
vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + UN_DIA });

const entorno = usarEntornoApi();
const enGuatemala = (instante: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date(instante));
const HOY = enGuatemala(Date.now());
const AYER = enGuatemala(Date.now() - UN_DIA);

/** El finiquito pide la ordinaria de la semana del retiro ya aprobada. */
async function aprobarLaSemanaDeHoy(base: EmbargoRetenido): Promise<void> {
  const semana = Math.floor((Date.parse(HOY) - Date.UTC(2026, 2, 2)) / (7 * UN_DIA));
  // El día trabajado es el lunes de esa semana: hoy puede ser asueto o domingo, que se paga distinto y no viene al caso.
  const lunes = new Date(Date.UTC(2026, 2, 2) + semana * 7 * UN_DIA).toISOString().slice(0, 10);
  const { id } = await crearPlanillaDeLaSemana(base.cuenta, base.escenario, semana);
  const novedades = [novedadDeDias(base.escenario, lunes)];
  const registro = await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/novedades`, { novedades });
  expect(registro.estado, JSON.stringify(registro.cuerpo)).toBe(201);
  const calculada = await calcular(base, id);
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobar(base, id);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const trabajador = (base: EmbargoRetenido) => `/api/planilla/trabajadores/${base.escenario.trabajadorId}`;

async function terminar(base: EmbargoRetenido, fechaDeFin: string): Promise<void> {
  const terminado = await base.cuenta.propietario.post(`${trabajador(base)}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
}

const porBanco = (base: EmbargoRetenido, cambios: Record<string, unknown> = {}) =>
  reintegrarEmbargo(base, {
    forma: 'transferencia',
    cuentaBancariaId: base.cuentaBancariaId,
    referencia: 'T-1',
    ...cambios,
  });
const enEfectivo = (base: EmbargoRetenido, cambios: Record<string, unknown> = {}) =>
  reintegrarEmbargo(base, { forma: 'efectivo', recibidoPor: 'Juan Pérez', ...cambios });

const anular = async (base: EmbargoRetenido, reintegroId: string): Promise<void> => {
  const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${reintegroId}/anular`;
  const anulado = await base.cuenta.propietario.post(ruta, { motivo: 'Se paga de otra forma' });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
};

const trabajaAqui = async (base: EmbargoRetenido): Promise<unknown> =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`)).cuerpo.trabajaAqui;

const sinBancos = (base: EmbargoRetenido) =>
  comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [
    base.cuenta.cuentaId,
  ]);

function exigirPagoSinNovedad(pagado: { estado: number; cuerpo: unknown }, forma: string): string {
  expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
  expect(pagado.cuerpo).toMatchObject({ forma, pendienteDePago: false });
  return (pagado.cuerpo as { id: string }).id;
}

describe('con la fecha del reintegro anterior al retiro', () => {
  let base: EmbargoRetenido;
  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Fecha atrasada');
    await terminar(base, AYER);
    await autorizarDevolver(base, '40.00');
  });

  it('con el finiquito pendiente, pedir transferencia no se vuelve una novedad en silencio', async () => {
    expect(codigoDe(await porBanco(base, { fecha: AYER }))).toBe('reintegro_sin_medio');
  });

  it('con Bancos y la política con la planilla, sale por Bancos con la fecha escrita', async () => {
    await base.configurar('planilla.finiquito.habilitado', false);

    const pagado = await porBanco(base, { fecha: AYER });

    const id = exigirPagoSinNovedad(pagado, 'transferencia');
    expect(pagado.cuerpo).toMatchObject({ fecha: AYER });
    expect((pagado.cuerpo as { movimientoId: unknown }).movimientoId).toEqual(expect.any(String));
    await anular(base, id);
  });

  it('sin Bancos se acepta el efectivo y deja el rastro de quien paga', async () => {
    await sinBancos(base);

    const pagado = await enEfectivo(base, { fecha: AYER });

    exigirPagoSinNovedad(pagado, 'efectivo');
    expect(pagado.cuerpo).toMatchObject({ advertencias: [{ codigo: 'registra_y_paga' }] });
  });
});

describe('quien termina hoy', () => {
  let base: EmbargoRetenido;
  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Termina hoy');
    await terminar(base, HOY);
    await autorizarDevolver(base, '40.00');
  });

  it('sin finiquito aprobado todavía trabaja: lo de la política', async () => {
    expect(await trabajaAqui(base)).toBe(true);
    expect(codigoDe(await enEfectivo(base))).toBe('reintegro_sin_medio');

    const registrado = await porBanco(base);

    expect(registrado.cuerpo, JSON.stringify(registrado.cuerpo)).toMatchObject({ forma: 'en_planilla' });
    await anular(base, registrado.cuerpo.id as string);
  });

  it('con el finiquito aprobado ya no trabaja: se le paga aparte', async () => {
    await aprobarLaSemanaDeHoy(base);
    const rango = { grupoDePagoId: base.escenario.grupoDePagoId, desde: HOY, hasta: HOY };
    const { cuerpo: finiquito } = await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, rango);
    const calculado = await calcular(base, finiquito.id as string);
    expect(calculado.estado, JSON.stringify(calculado.cuerpo)).toBe(200);
    const aprobado = await aprobar(base, finiquito.id as string);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(await trabajaAqui(base)).toBe(false);

    exigirPagoSinNovedad(await porBanco(base), 'transferencia');
  });
});
