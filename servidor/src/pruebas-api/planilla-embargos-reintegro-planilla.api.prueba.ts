/**
 * PL-EMB-1, 3b: la devolución que va con la planilla se vuelve a medir al aprobarla (disparador 10), y la fecha mínima y
 * el tope de todo reintegro los cuida la base (disparadores 8 y 11).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario, insertar } from './soporte/transaccion-de-embargos.js';
import { crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { crearDescuento, prestamoDe, RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  MOTIVO_DE_DEVOLUCION,
  aprobar,
  aprobarSemana,
  autorizarDevolver,
  calcular,
  codigoDe,
  otraOrden,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

/** La semana del escenario que cubre hoy: ahí entra la novedad de una devolución recién registrada. */
const SEMANA_DE_HOY = Math.floor((Date.now() - Date.UTC(2026, 2, 2, 6)) / (7 * 86_400_000));
let base: EmbargoRetenido;
let prestamoId: string;
let autorizacionId: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Aprobar devoluciones');
  const prestamo = prestamoDe(base.escenario, { cuota: '50.00', montoTotal: '500.00' });
  prestamoId = (await crearDescuento(base.cuenta.propietario, prestamo)).id;
  await aprobarSemana(base, 1);
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'en_planilla');
  autorizacionId = await autorizarDevolver(base, '40.00');
});

/** El reintegro escrito por fuera del caso de uso, con el rol de la aplicación. */
async function escribirReintegro(descuentoId: string, cambios: Record<string, unknown>) {
  const [orden] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string; creado_por: string }>(
    'select localidad_id, grupo_de_pago_id, creado_por from planilla.descuentos_programados where id = $1',
    [descuentoId],
  );
  return comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, (sql) =>
    insertar(sql, 'abonos_y_reintegros', {
      empresa_id: base.cuenta.empresaId,
      descuento_id: descuentoId,
      localidad_id: orden!.localidad_id,
      grupo_de_pago_id: orden!.grupo_de_pago_id,
      tipo: 'reintegro',
      forma: 'por_banco',
      estado: 'por_pagar',
      fecha: new Date().toISOString().slice(0, 10),
      monto: '10.00',
      motivo: MOTIVO_DE_DEVOLUCION,
      ...cambios,
    }),
  );
}

describe('lo que cuida la base', () => {
  it('no admite una fecha anterior a la autorización', async () => {
    const escribir = escribirReintegro(base.embargoId, { fecha: '2026-03-01', autorizacion_id: autorizacionId });

    await expect(escribir).rejects.toThrow(/devolucion_con_fecha_anterior/);
  });

  it('la API responde lo mismo', async () => {
    const respuesta = await reintegrarEmbargo(base, { fecha: '2026-03-01' });

    expect(codigoDe(respuesta)).toBe('devolucion_con_fecha_anterior');
  });

  it('ningún reintegro de un préstamo de tercero pasa de lo retenido', async () => {
    const escribir = escribirReintegro(prestamoId, { monto: '100.01' });

    await expect(escribir).rejects.toThrow(/reintegro_excede_lo_retenido/);
  });
});

describe('aprobar con una devolución que otra orden ya alcanza', () => {
  it('se rechaza sin nombrar el embargo, a quien no los ve', async () => {
    const planillaId = (await crearPlanillaDeLaSemana(base.cuenta, base.escenario, SEMANA_DE_HOY)).id;
    const registrado = await reintegrarEmbargo(base);
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    await otraOrden(base);
    await calcular(base, planillaId);

    const rechazo = await aprobar(base, planillaId);

    expect(codigoDe(rechazo), JSON.stringify(rechazo.cuerpo)).toBe('planilla_con_descuentos_por_revisar');
    expect(JSON.stringify(rechazo.cuerpo)).not.toMatch(/embargo|orden/i);
    const anulado = await base.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${registrado.cuerpo.id}/anular`,
      { motivo: MOTIVO_DE_DEVOLUCION },
    );
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});
