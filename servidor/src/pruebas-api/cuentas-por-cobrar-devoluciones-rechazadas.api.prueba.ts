/**
 * FEL-C11: la nota de una devolución que el certificador rechaza no cambia nada, y deja de pedir atención cuando se
 * repite la devolución o se anula la venta.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { devolucionesDeLaBase, solicitudesDeNotas, tramiteDe } from './ventas-devolver-certificada.soporte.js';
import { darPorEntregadas, SOLICITUDES, trabajar } from './ventas-anular-certificada.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { anular } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const devoluciones = usarDevolucionesCertificadas(entorno);
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await devoluciones.preparar('devolverrechazada');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = devoluciones.motorNuevo();
});

const { aNit, pedido, devolver } = devoluciones;

const maiz = async () => Number(await existenciaDe(e.articuloId));
const rechazarLaNota = () => {
  motor.certificador.emitir = async () => ({
    resultado: 'rechazado',
    ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
  });
};
describe('la nota rechazada', () => {
  it('si la rechazan no cambia nada y se puede volver a pedir', async () => {
    const { id, lineaId } = await aNit();
    const antes = await maiz();
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    rechazarLaNota();

    await trabajar(motor);

    expect(await tramiteDe(id)).toMatchObject({ estado: 'rechazado', por_que_falta: 'La SAT no la admite.' });
    expect(await maiz()).toBe(antes);
    expect(await devolucionesDeLaBase(id)).toEqual([]);
    expect(await solicitudesDeNotas(id)).toMatchObject([{ estado: 'rechazada', atendida_en: null }]);
    expect((await devolver(id, pedido(lineaId, '3'))).cuerpo.estado).toBe('pedida');

    const [primera, segunda] = await solicitudesDeNotas(id);
    expect(primera!.atendida_en).not.toBeNull();
    expect(segunda).toMatchObject({ estado: 'pendiente', atendida_en: null });
    const bandeja = await e.dueno.get(SOLICITUDES);
    expect(bandeja.cuerpo.solicitudes).toContainEqual(expect.objectContaining({ id: primera!.id, atendida: true }));
  });

  it('«No la voy a repetir» pide motivo y la bodega, y solo vale una vez', async () => {
    const { id, lineaId } = await aNit();
    const descartar = (cuerpo: object) => e.dueno.post(`${VENTAS}/${id}/devolucion-rechazada/descartar`, cuerpo);
    const datos = { motivo: 'El cliente ya no la devuelve', mercaderiaEnBodega: false };
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    expect((await descartar(datos)).cuerpo.error.codigo).toBe('no_hay_rechazo_que_descartar');
    rechazarLaNota();
    await trabajar(motor);
    expect((await descartar({ motivo: datos.motivo })).estado).toBe(400);
    const soporte = await entorno.soporte.post(`${VENTAS}/${id}/devolucion-rechazada/descartar`, datos);
    expect(soporte.estado).toBeGreaterThanOrEqual(400);

    expect((await descartar(datos)).estado).toBe(204);

    const [rechazada] = await solicitudesDeNotas(id);
    expect(rechazada!.atendida_en).not.toBeNull();
    const ficha = (await e.dueno.get(`${VENTAS}/${id}`)).cuerpo.facturaElectronica;
    expect(ficha.devolucion).toMatchObject({ estado: 'rechazado', descartada: true });
    expect((await descartar(datos)).cuerpo.error.codigo).toBe('no_hay_rechazo_que_descartar');
    expect((await devolver(id, pedido(lineaId, '3'))).cuerpo.estado).toBe('pedida');
  });

  it('si la rechazan y se anula la venta en vez de repetirla, la rechazada queda atendida', async () => {
    const { id, lineaId } = await aNit();
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    rechazarLaNota();
    await trabajar(motor);

    const venta = { id, total: '1120.00' };
    const pedida = await anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    const [rechazada] = await solicitudesDeNotas(id);
    expect(rechazada!.atendida_en).not.toBeNull();
  });
});
