/**
 * LC-DP-9: una compra que mueve el dinero guardado toma su candado antes de publicar a Contabilidad (al revés que las
 * salidas, se trabarían), y lo pagado antes de empezar la contabilidad no lo mueve.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cruzarConUnaSalida } from './soporte/candado-del-guardado.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  bien,
  ComprasConLoGuardado,
  EFECTIVO,
  entradaDe,
  PAGOS,
  salidaDe,
} from './soporte/escenario-de-compras-con-lo-guardado.js';

const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);

beforeAll(() => c.preparar('CandadoDeCompras'));

afterAll(() => {
  vi.useRealTimers();
});

describe('una compra y una salida del dinero guardado a la vez', () => {
  const cruzar = (operacion: Parameters<typeof cruzarConUnaSalida>[1]) =>
    cruzarConUnaSalida(c.g.cuenta.empresaId, operacion);
  const nuncaSePago = { causa: 'error_de_captura', motivo: 'Mal', dinero: { respuesta: 'nunca_se_pago' } };

  it('registrar, corregir y quitar esperan el dinero sin tener el candado de contabilizar', async () => {
    await cruzar(() => c.enviar());
    const { pagoId } = await c.registrar();
    let nuevo = '';

    await cruzar(async () => {
      const respuesta = await c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, { datos: EFECTIVO, motivo: 'Otra vez' });
      nuevo = respuesta.cuerpo.pagoId;
      return respuesta;
    });
    await cruzar(() => c.quitar(nuevo));
  });

  it('la nota con devolución y la anulación, también', async () => {
    const { id } = await c.registrar();
    await cruzar(() => c.nota(id, '112.00', { respuesta: 'devuelto', devolucion: EFECTIVO }));
    const otra = await c.registrar();

    await cruzar(() => c.g.dueno.post(`${RUTA_DOCUMENTOS}/${otra.id}/anular`, nuncaSePago));
  });
});

describe('con la contabilidad empezada después que la empresa', () => {
  const AVISO = 'Se pagó antes de empezar la contabilidad en Arrancar.';

  beforeAll(async () => {
    await c.irA('2027-01-15');
    await comoPropietario(
      `update contabilidad.inicios set fecha = '2027-01-12', caso = 'posterior' where empresa_id = $1`,
      [c.g.cuenta.empresaId],
    );
  });

  it('lo pagado antes no sale ni al registrar ni al aclararlo', async () => {
    const antes = await c.guardado();

    const pagada = await c.registrar({ fecha: '2027-01-11' });
    const porAclarar = await c.registrar({ fecha: '2027-01-11', pago: { situacion: 'pagada', forma: 'por_aclarar' } });
    const aclarado = await bien(c.g.dueno.post(`${PAGOS}/${porAclarar.pagoId}/aclarar`, EFECTIVO));

    expect(pagada.avisos.join(' ')).toContain(AVISO);
    expect(aclarado.avisos.join(' ')).toContain(AVISO);
    expect(await salidaDe(pagada.pagoId)).toBeUndefined();
    expect(await salidaDe(aclarado.pagoId)).toBeUndefined();
    expect(await c.guardado()).toBe(antes);
    expect(await c.saldo('salidas_por_clasificar')).toBe(0);
  });

  it('las opciones del pago preguntan por el dinero guardado solo desde ese día', async () => {
    const lleva = async (fecha: string) =>
      (await bien(c.g.dueno.get(`/api/libro-de-compras/opciones-de-pago?sentido=pago&fecha=${fecha}`))).dineroGuardado
        .lleva;

    expect([await lleva('2027-01-11'), await lleva('2027-01-12')]).toEqual([false, true]);
  });

  it('lo devuelto antes tampoco entra; lo pagado desde ese día sí sale', async () => {
    const { id } = await c.registrar({ fecha: '2027-01-11' });
    const antes = await c.guardado();
    const devolucion = { ...EFECTIVO, fecha: '2027-01-11' };
    const nota = c.compra({
      ...{ total: '112.00', fecha: '2027-01-11', pago: null },
      cambios: { tipo: 'nota_de_credito', documentoAfectadoId: id, dinero: { respuesta: 'devuelto', devolucion } },
    });

    await bien(c.g.dueno.post(RUTA_DOCUMENTOS, nota));

    expect(await entradaDe(id)).toEqual([]);
    expect(await c.guardado()).toBe(antes);
    const despues = await c.registrar({ fecha: '2027-01-12' });
    expect(await salidaDe(despues.pagoId)).toMatchObject({ estado: 'vigente' });
  });
});
