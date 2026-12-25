/** PL-EMB-1, paso 5b (§43.16 G, «5b, anular y fechas»): anular un pago y lo que sus fechas dejan hacer después. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { aprobarSemana, codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  PERMISOS_DE_CAJERO,
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
  lineasPorPagar,
  pagarPorApi,
  porTransferencia,
  prepararPagoDeRetencion,
  usuarioDeRetenciones,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se anotó por equivocación';
const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
let base: Awaited<ReturnType<typeof prepararPagoDeRetencion>>;
let cajero: Awaited<ReturnType<typeof usuarioDeRetenciones>>;

beforeAll(async () => {
  base = await prepararPagoDeRetencion(entorno, 'Anulacion de retenciones');
  cajero = await usuarioDeRetenciones(entorno, {
    base,
    nombres: 'Anula',
    permisos: [...PERMISOS_DE_CAJERO, 'planilla.retenciones.anular'],
  });
});

const anular = (pagoId: string, cuerpo: Record<string, unknown> = {}, cliente = cajero) =>
  cliente.post(`${PAGOS}/${pagoId}/anular`, { motivo: MOTIVO, ...cuerpo });

const anularPlanilla = (planillaId: string, fecha?: string) =>
  base.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: MOTIVO, fecha });

const mensajeDe = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { error?: { mensaje: string } }).error?.mensaje ?? '';

describe('la fecha guardada es la contable', () => {
  it('con «misma fecha» en Bancos, la anulación queda el día del pago', async () => {
    const [linea] = await lineasPorPagar(cajero);
    const pago = await pagarPorApi(cajero, porTransferencia(base, [linea!.lineaId], { fecha: '2026-04-01' }));
    await base.configurar('bancos.anulaciones.misma_fecha', true);

    const anulado = await anular(pago.id);

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', fechaDeAnulacion: '2026-04-01' });
    await base.configurar('bancos.anulaciones.misma_fecha', null);
  });
});

describe('anular el pago de un embargo', () => {
  let pago: { id: string; movimientoId: string; numero: number; anio: number };

  beforeAll(async () => {
    pago = await pagarPorApi(cajero, porTransferencia(base, [base.linea.id]));
  });

  it('con el pago vigente, ni Bancos toca el movimiento ni la planilla se anula', async () => {
    const enBancos = await base.cuenta.propietario.post(`/api/bancos/notas/${pago.movimientoId}/anular`, {
      motivo: MOTIVO,
    });
    expect(codigoDe(enBancos)).toBe('movimiento_de_planilla');
    expect((await anularPlanilla(base.planillaId)).estado).toBe(422);
  });

  it('pide permiso y una fecha que no sea anterior al pago', async () => {
    expect((await anular(pago.id, {}, base.cajero)).estado).toBe(403);
    expect(codigoDe(await anular(pago.id, { fecha: '2026-03-10' }))).toBe('pago_de_retencion_invalido');
  });

  it('lo devuelve a lo por entregar, anula en Bancos sin nombres y deja el rastro', async () => {
    const respuesta = await anular(pago.id);

    expect(respuesta.cuerpo).toMatchObject({ estado: 'anulado', fechaDeAnulacion: HOY, motivoDeAnulacion: MOTIVO });
    expect((await lineasPorPagar(cajero)).map(({ porPagar }) => porPagar)).toEqual(['100.00']);
    const [movimiento] = await comoPropietario<{ anulado_en: string | null }>(
      `select coalesce(anulado_en, revertido_en)::text as anulado_en from bancos.movimientos where id = $1`,
      [pago.movimientoId],
    );
    expect(movimiento!.anulado_en).not.toBeNull();
    const rastro = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'planilla.pagos-de-retenciones' and registro_id = $1
          and accion = 'anular'`,
      [pago.id],
    );
    expect(rastro).toHaveLength(1);
    expect(codigoDe(await anular(pago.id))).toBe('pago_de_retencion_invalido');
  });

  it('la planilla solo se anula con la fecha de esa anulación o posterior', async () => {
    const antes = await anularPlanilla(base.planillaId, '2026-03-10');

    expect(codigoDe(antes)).toBe('planilla_con_descuentos_por_revisar');
    expect(mensajeDe(antes)).toContain('se puede anular con fecha');
    expect((await anularPlanilla(base.planillaId, HOY)).estado).toBe(200);
  });
});

describe('una cuota sindical ya entregada', () => {
  let cuota: string;
  let pagoId: string;

  const reintegrar = (cuerpo: Record<string, unknown> = {}) =>
    base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${cuota}/reintegros`, {
      monto: '15.00',
      motivo: 'Se descontó de más al trabajador',
      forma: 'transferencia',
      cuentaBancariaId: base.cuentaBancariaId,
      ...cuerpo,
    });

  beforeAll(async () => {
    const sindicato = await crearTerceroDePrueba(base.cuenta.propietario, 'Sindicato de prueba');
    cuota = (
      await crearDescuento(
        base.cuenta.propietario,
        prestamoDe(base.escenario, { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' }),
      )
    ).id;
    await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    await aprobarSemana(base, 1);
    const linea = (await lineasPorPagar(cajero)).find(({ clase }) => clase === 'cuota_sindical')!;
    pagoId = (await pagarPorApi(cajero, porTransferencia(base, [linea.lineaId]))).id;
  });

  it('no se puede reintegrar', async () => {
    expect(codigoDe(await reintegrar())).toBe('reintegro_excede_lo_retenido');
  });

  it('anulado el pago se reintegra, pero no con una fecha anterior a la anulación', async () => {
    expect((await anular(pagoId)).estado).toBe(200);

    const atrasado = await reintegrar({ fecha: '2026-03-20' });
    expect(codigoDe(atrasado), JSON.stringify(atrasado.cuerpo)).toBe('reintegro_con_fecha_anterior');
    expect((await reintegrar()).estado).toBe(201);
  });
});
