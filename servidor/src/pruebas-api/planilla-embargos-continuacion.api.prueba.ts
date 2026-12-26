/** PL-EMB-2: la orden que continúa a otra conserva su fecha y cuenta lo que ya se retuvo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { continuar, terminarPorReduccion } from './planilla-embargos-continuacion.soporte.js';
import {
  aprobarSemana,
  codigoDe,
  prepararEmbargoRetenido,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();

const retenidoPor = async (descuentoId: string) => {
  const [fila] = await comoPropietario<{ total: string | null }>(
    'select sum(monto)::text as total from planilla.lineas_de_recibo where descuento_programado_id = $1',
    [descuentoId],
  );
  return fila!.total;
};

const fichaDe = async (base: EmbargoRetenido, id: string) =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo;

describe('una reducción de la cuota mensual', () => {
  let base: EmbargoRetenido;
  let nuevaId: string;

  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Continuar mensual', { forma: 'monto_mensual', cuota: '150.00' });
  });

  it('no se continúa una orden que sigue vigente', async () => {
    const respuesta = await continuar(base, { forma: 'monto_mensual', cuota: '200.00' });

    expect(codigoDe(respuesta)).toBe('continuacion_invalida');
  });

  it('conserva la fecha de la primera, pide confirmarla y lo dice la lista de continuables', async () => {
    await terminarPorReduccion(base);
    const lista = await base.cuenta.propietario.get(
      `${RUTA_DE_DESCUENTOS}/continuables?trabajadorId=${base.escenario.trabajadorId}&clase=embargo_comun`,
    );
    expect(lista.cuerpo).toMatchObject([{ descuentoId: base.embargoId, puedeContinuarse: true }]);

    const creada = await continuar(base, { forma: 'monto_mensual', cuota: '200.00' });

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    nuevaId = creada.cuerpo.id;
    const ficha = await fichaDe(base, nuevaId);
    expect(ficha.fechaDeNotificacion).toBe('2026-02-20');
    expect(ficha.orden.ordenOriginalId).toBe(base.embargoId);
    const [pedida] = await comoPropietario<{ tipo: string }>(
      'select tipo from planilla.autorizaciones_de_embargos where descuento_id = $1',
      [nuevaId],
    );
    expect(pedida?.tipo).toBe('alta_anterior');
  });

  it('en el mes solo pide lo que falta contando lo que retuvo la primera', async () => {
    await aprobarSemana(base, 1);

    expect(await retenidoPor(nuevaId)).toBe('50.00');
  });

  it('su fecha de recepción no se corrige', async () => {
    const respuesta = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${nuevaId}/recepcion`, {
      fechaDeNotificacion: '2026-02-25',
      motivo: 'Se anotó mal la fecha',
    });

    expect(codigoDe(respuesta)).toBe('recepcion_de_cadena');
  });
});

describe('un total nuevo', () => {
  it('cuenta lo retenido por la primera y se cierra al cubrirse', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Continuar total', { montoTotal: '1000.00' });
    await terminarPorReduccion(base);
    const creada = await continuar(base, { cuota: '100.00', montoTotal: '150.00' });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    await aprobarSemana(base, 1);

    expect(await retenidoPor(creada.cuerpo.id)).toBe('50.00');
    expect((await fichaDe(base, creada.cuerpo.id)).estado).toBe('terminado');
  });
});
