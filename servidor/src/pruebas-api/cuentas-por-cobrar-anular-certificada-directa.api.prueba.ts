/**
 * FEL-C10: la anulación por completar de una venta de caja directa se termina con el motivo que manda la pantalla.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoQueda, darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { ponerBodegaEnLaCaja } from './ventas-con-descarga.soporte.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { anular, funciones } from './ventas-vcj8.soporte.js';
import { autorizarVenta } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'anuladirecta');
  await funciones(e.cuenta.empresaId, { caja: false });
  const conBodega = await ponerBodegaEnLaCaja(e, e.cajaDirectaId, 'Venta directa');
  expect(conBodega.estado, JSON.stringify(conBodega.cuerpo)).toBe(200);
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

async function venderEnLaCajaDirecta() {
  const claveDeIdempotencia = randomUUID();
  const autorizacionDeCobroDirectoId = await autorizarVenta(e, {
    ...{ accion: 'cobro_directo_sobre_tope', cajaId: e.cajaDirectaId },
    ...{ referencia: claveDeIdempotencia, montoEnCentavos: 112_000, solicita: e.dueno },
  });
  const respuesta = await venderCertificada(e, {
    ...{ cajaId: e.cajaDirectaId, claveDeIdempotencia, autorizacionDeCobroDirectoId },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return respuesta.cuerpo as { id: string; total: string };
}

describe('terminar la anulación de una venta de caja directa', () => {
  it('se termina con el motivo que manda la pantalla, y queda el de cuando se pidió', async () => {
    const venta = await venderEnLaCajaDirecta();
    const enCajaDirecta = { solicita: e.dueno, cajaId: e.cajaDirectaId };
    const cambios = { mercaderia: { volvio: true }, devolucion: { recibio: 'Don Chepe' } };
    const pedida = await anular(e, venta, { ...enCajaDirecta, cambios });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    // Como si lo autorizado ya no fuera lo que hay (p. ej. la SAT confirma al día siguiente).
    await comoPropietario(
      `update cuentas_por_cobrar.tramites_fel set datos = jsonb_set(datos, '{huellaDelDinero}', '"otra"')
        where venta_id = $1`,
      [venta.id],
    );
    await trabajar(motor);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', tramite: 'por_completar' });

    const terminada = await anular(e, venta, {
      ...enCajaDirecta,
      cambios: { ...cambios, motivo: 'Terminar la anulación pedida' },
    });

    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', tramite: 'hecho' });
    const [guardada] = await comoPropietario<{ motivo_de_anulacion: string }>(
      'select motivo_de_anulacion from cuentas_por_cobrar.ventas where id = $1',
      [venta.id],
    );
    expect(guardada!.motivo_de_anulacion).not.toContain('Terminar');
  });
});
