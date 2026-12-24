/**
 * PL-EMB-1 (§43.3 c): con dinero de cualquier embargo de la persona sin entregar, sea cual sea la clase o el estado de la
 * otra orden, una sola persona no mueve las fechas de la orden que frena su devolución.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { terminarConAutorizacion } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { avisosDe, herramientasDe } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
const COMUN = { expediente: '01234-2026-00008' };
const DESPUES = { ...COMUN, fechaDeNotificacion: '2026-06-01', fechaDeInicio: '2026-06-01' };
let base: EmbargoRetenido;
let uso: ReturnType<typeof herramientasDe>;
let comun: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Fechas con dinero', { clase: 'embargo_alimentos' });
  uso = herramientasDe(base);
  comun = (await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, COMUN))).id;
  const quienes = { solicita: base.cuenta.propietario, autoriza: base.autorizador };
  await terminarConAutorizacion(quienes, base.embargoId);
});

describe('los alimentos terminados con dinero sin entregar', () => {
  it('correr las dos fechas de la otra orden queda por autorizar', async () => {
    const corregido = await base.cuenta.propietario.put(
      `${RUTA_DE_DESCUENTOS}/${comun}`,
      embargoDe(base.escenario, DESPUES),
    );
    const tipos = (await uso.pendientes(comun)).map((solicitud) => solicitud.tipo);

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(avisosDe(corregido)).toContain('queda_por_autorizar');
    expect(tipos.sort()).toEqual(['corregir_lo_que_pide', 'corregir_recepcion']);
    expect(await uso.ficha(comun)).toMatchObject({
      fechaDeNotificacion: '2026-02-20',
      fechaDeInicio: '2026-03-02',
    });
  });

  it('tampoco por SQL', async () => {
    for (const asignacion of ["fecha_de_inicio = '2026-06-01'", "fecha_de_notificacion = '2026-06-01'"]) {
      await expect(uso.escribir('descuentos_programados', comun, asignacion)).rejects.toThrow(/cambio_sin_autorizar/);
    }
  });

  it('no deja el `corregir` en la auditoría si todo quedó por autorizar', async () => {
    const auditoria = await base.cuenta.propietario.get(
      `/api/auditoria?recurso=planilla.descuentos&registroId=${comun}`,
    );

    expect(JSON.stringify(auditoria.cuerpo)).not.toContain('"corregir"');
  });
});
