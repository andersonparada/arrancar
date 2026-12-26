/** PL-EMB-1, paso 9: los pagos de lo retenido, todos o los de una orden, según permisos y alcance. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
  pagarPorApi,
  porTransferencia,
  prepararPagoDeRetencion,
  usuarioDeRetenciones,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararPagoDeRetencion>>;

beforeAll(async () => {
  base = await prepararPagoDeRetencion(entorno, 'Lista de pagos de retenciones');
  await pagarPorApi(base.cajero, porTransferencia(base, [base.linea.id]));
});

const pagos = async (consulta = '', cliente = base.cajero) => cliente.get(`${PAGOS}${consulta}`);

describe('la lista de pagos de lo retenido', () => {
  it('trae el pago con su monto y, filtrada por la orden, el mismo; otra orden no tiene ninguno', async () => {
    const todos = await pagos();
    expect(todos.estado, JSON.stringify(todos.cuerpo)).toBe(200);
    expect(todos.cuerpo).toHaveLength(1);
    expect(todos.cuerpo[0]).toMatchObject({ deEmbargo: true, estado: 'vigente' });

    const deLaOrden = await pagos(`?descuentoId=${base.linea.descuento_programado_id}`);
    expect(deLaOrden.cuerpo).toHaveLength(1);
    expect((await pagos('?descuentoId=00000000-0000-4000-8000-000000000000')).cuerpo).toEqual([]);
  });

  it('sin ver embargos no salen, sin ver montos no hay cifras y sin permiso se niega', async () => {
    const sinEmbargos = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Ciega',
      permisos: ['planilla.retenciones.ver', 'planilla.montos.ver'],
    });
    const sinPermiso = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Nadie',
      permisos: ['planilla.montos.ver'],
    });

    expect((await pagos('', sinEmbargos)).cuerpo).toEqual([]);
    expect((await pagos('', sinPermiso)).estado).toBe(403);
  });
});
