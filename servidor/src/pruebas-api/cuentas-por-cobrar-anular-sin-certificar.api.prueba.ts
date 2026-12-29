/** FEL-C5: la venta sin certificar se anula sin que su factura salga después; sin Factura electrónica nada cambia. */
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import {
  prepararConCertificador,
  rastroDe,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { anular, eventos } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let nit: string;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'anulasincertificar');
  const [conexion] = await comoPropietario<{ nit_del_emisor: string }>(
    'select nit_del_emisor from facturacion_fel.conexiones where id = $1',
    [e.conexionId],
  );
  nit = conexion!.nit_del_emisor;
});

beforeEach(async () => {
  // Lo que dejó una prueba no lo vuelve a tomar el motor en la siguiente.
  await comoPropietario(`update facturacion_fel.solicitudes set estado = 'cancelada' where estado = 'pendiente'`, []);
  await comoPropietario(
    'update facturacion_fel.solicitudes set entregada_al_dueno_en = now() where entregada_al_dueno_en is null',
    [],
  );
  motor = new MotorDePrueba();
});

/** El motor con el aviso de verdad al dueño de la solicitud. */
async function trabajar(): Promise<void> {
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

const vender = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};

async function venderYQueLaRechacen(cambios: Record<string, unknown> = {}) {
  const venta = await vender(cambios);
  motor.certificador.elegirRespuesta(nit, 'rechaza');
  await trabajar();
  expect((await rastroDe(venta.id)).estado_fiscal).toBe('rechazado');
  return venta;
}

interface Solicitud {
  id: string;
  estado: string;
  reemplaza_a_id: string | null;
  atendida_en: Date | null;
  emitida: string;
}

const solicitudesDe = (ventaId: string) =>
  comoPropietario<Solicitud>(
    `select id, estado, reemplaza_a_id, atendida_en,
            (emitido_en at time zone 'America/Guatemala')::date::text as emitida
       from facturacion_fel.solicitudes where documento_dueno_id = $1 order by creado_en`,
    [ventaId],
  );

const corregir = (ventaId: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(`${VENTAS}/${ventaId}/corregir-factura`, cambios);

const anularCertificada = (venta: { id: string; total: string }, cambios: Record<string, unknown> = {}) =>
  anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true }, ...cambios } });

const estadoDeLaDescarga = async (ventaId: string) =>
  (
    await comoPropietario<{ estado_de_descarga: string }>(
      'select estado_de_descarga from cuentas_por_cobrar.lineas_de_venta where venta_id = $1',
      [ventaId],
    )
  ).map((linea) => linea.estado_de_descarga);

describe('anular una venta sin certificar', () => {
  it('cancela la factura, regresa la mercadería y avisa a Contabilidad que nunca tuvo factura', async () => {
    const antes = await existenciaDe(e.articuloId);
    const venta = await vender();

    const respuesta = await anularCertificada(venta);

    expect(await existenciaDe(e.articuloId)).toBe(antes);
    expect(await pagosVigentesDe(venta.id)).toBe(0);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'anulada', facturaElectronica: { estado: 'sin_factura' } });
    expect(respuesta.cuerpo).not.toHaveProperty('pendienteDeCertificar');
    expect(await solicitudesDe(venta.id)).toMatchObject([{ estado: 'cancelada' }]);
    expect(await estadoDeLaDescarga(venta.id)).toEqual(['revertida']);
    expect((await eventos('venta_anulada', 'ventaId', venta.id))[0]).toMatchObject({
      pendienteDeCertificar: true,
      entregada: true,
    });
    await trabajar();
    expect(await rastroDe(venta.id)).toMatchObject({ estado_fiscal: 'por_certificar', medio: null });
  });

  it('también la rechazada, que deja de pedir atención', async () => {
    const venta = await venderYQueLaRechacen();

    expect((await anularCertificada(venta)).estado).toBe(200);
    const [rechazada] = await solicitudesDe(venta.id);
    expect(rechazada!.atendida_en).not.toBeNull();
    expect((await corregir(venta.id)).cuerpo.error.codigo).toBe('venta_ya_anulada');
  });

  it('exige que vuelva toda la mercadería y no admite causa de la SAT', async () => {
    const venta = await vender();
    const sin = { motivo: 'Se echó a perder', autorizacionId: randomUUID() };

    const merma = await e.dueno.post(`${VENTAS}/${venta.id}/anular`, {
      ...{ ...sin, mercaderia: { volvio: false, causa: 'merma', causaConcreta: 'robo_o_hurto' } },
    });
    const conCausa = await e.dueno.post(`${VENTAS}/${venta.id}/anular`, {
      ...{ ...sin, mercaderia: { volvio: true }, causa: 'error_de_captura' },
    });

    expect(merma.cuerpo.error?.codigo, JSON.stringify(merma.cuerpo)).toBe('cancelacion_exige_la_mercaderia');
    expect(conCausa.cuerpo.error.codigo).toBe('venta_invalida');
    expect(await solicitudesDe(venta.id)).toMatchObject([{ estado: 'pendiente' }]);
  });

  it.each([
    ['incierta', ['enviando', 'incierta']],
    ['en_revision', ['enviando', 'incierta', 'en_revision']],
  ])('con la factura en «%s» no se anula', async (_, pasos) => {
    const venta = await vender();
    for (const estado of pasos) {
      await comoPropietario(
        `update facturacion_fel.solicitudes
            set estado = $2::text, motivo_de_revision = case when $2::text = 'en_revision' then 'sin_respuesta' end
          where documento_dueno_id = $1`,
        [venta.id, estado],
      );
    }

    expect((await anularCertificada(venta)).cuerpo.error.codigo).toBe('solicitud_en_curso');
  });

  it('mientras el certificador no conteste, o si ya certificó y falta registrarla, no se anula', async () => {
    const enviandose = await vender();
    await comoPropietario(`update facturacion_fel.solicitudes set estado = 'enviando' where documento_dueno_id = $1`, [
      enviandose.id,
    ]);
    expect((await anularCertificada(enviandose)).cuerpo.error.codigo).toBe('solicitud_en_curso');

    const certificada = await vender();
    await motor.vuelta({ dueno: { avisar: async () => undefined } });
    const respuesta = await anularCertificada(certificada);
    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'solicitud_en_curso' });
    expect(respuesta.cuerpo.error.mensaje).toContain('ya está certificada');
  });

  it('un pedido sin entregar se anula con su anticipo', async () => {
    const pedido = await vender({
      ...{ clienteId: e.clienteId, entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });

    const respuesta = await anular(e, pedido, { solicita: e.dueno });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await rastroDe(pedido.id)).recibos).toHaveLength(1);
    const credito = await e.dueno.get(`/api/cuentas-por-cobrar/mostrador/clientes/${e.clienteId}/credito`);
    expect(credito.cuerpo.porFacturar ?? '0.00').toBe('0.00');
    const [recibo] = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.cobros where venta_id = $1',
      [pedido.id],
    );
    expect(recibo!.estado).toBe('anulado');
  });
});

describe('el cliente empieza a retener después de tomado el pedido de contado', () => {
  it('ya no se puede entregar, pero sí anular y devolver su anticipo', async () => {
    const agente = await registrarCliente(e.cuenta, 'Retiene despues', { nit: '11111119' });
    const pedido = await vender({
      ...{ clienteId: agente.clienteId, entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
      lineas: [{ productoId: e.maizId, cantidad: '100' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });
    await hacerAgenteElCliente(
      { ...e, terceroId: agente.terceroId } as unknown as Parameters<typeof hacerAgenteElCliente>[0],
      { agenteDeRetencionIva: 'contribuyente_especial' },
    );

    const entregado = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '10700.00' }],
    });
    const anulado = await anular(e, pedido, { solicita: e.dueno });

    expect(entregado.cuerpo.error?.codigo, JSON.stringify(entregado.cuerpo)).toBe('cobro_sobre_el_neto_de_retencion');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});

const pagosVigentesDe = async (ventaId: string) =>
  (
    await comoPropietario<{ n: number }>(
      'select count(*)::int as n from cuentas_por_cobrar.pagos_de_venta where venta_id = $1 and vigente',
      [ventaId],
    )
  )[0]!.n;

describe('sin Factura electrónica no cambia nada', () => {
  it('la empresa no tiene la corrección, ni para su propietario', async () => {
    const portal = await darDeAltaCuenta(entorno, {
      ...{ nombre: 'Portal', usuario: 'facturaenelportal' },
      modulos: ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'],
    });

    const respuesta = await portal.propietario.post(`${VENTAS}/${randomUUID()}/corregir-factura`, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect((await portal.propietario.get(`${VENTAS}?pagina=1&limite=10`)).estado).toBe(200);
  });
});
