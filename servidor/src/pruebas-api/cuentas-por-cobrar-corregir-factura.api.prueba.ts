/**
 * FEL-C5: la factura rechazada se corrige y se vuelve a pedir, pasado el plazo sale con la fecha de hoy, y la venta sin
 * certificar se anula sin que su factura salga después.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import {
  prepararConCertificador,
  rastroDe,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { anular, auditoria, eventos } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let nit: string;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'corrigelafactura');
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

const receptor = { clase: 'nit', identificacion: '1111111-9', nombre: 'Comercial La Ceiba' };

const receptorDe = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ clase: string; identificacion: string; nombre: string }>(
    `select clase_de_receptor as clase, nit_receptor as identificacion, nombre_del_receptor as nombre
       from cuentas_por_cobrar.ventas where id = $1`,
    [ventaId],
  );
  return fila!;
};

/** Como si la venta se hubiera hecho hace esos días. */
const envejecer = (ventaId: string, dias: number) =>
  comoPropietario(
    `update cuentas_por_cobrar.ventas set fecha = fecha - $2::int, fecha_de_entrega = fecha_de_entrega - $2::int
      where id = $1`,
    [ventaId, dias],
  );

describe('corregir una factura rechazada', () => {
  it('cambia a nombre de quién sale, sin cambiar el cliente, y certifica la nueva', async () => {
    const venta = await venderYQueLaRechacen({ clienteId: e.clienteId });
    const receptorAlVender = await receptorDe(venta.id);

    const corregida = await corregir(venta.id, { receptor });

    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    expect(corregida.cuerpo).toMatchObject({ clienteId: e.clienteId, pendienteDeCertificar: true, avisos: [] });
    const [anterior, nueva] = await solicitudesDe(venta.id);
    expect(anterior).toMatchObject({ estado: 'rechazada' });
    expect(anterior!.atendida_en).not.toBeNull();
    expect(nueva).toMatchObject({ estado: 'pendiente', reemplaza_a_id: anterior!.id, emitida: HOY });
    expect(await auditoria(venta.id)).toMatchObject([
      {
        accion: 'corregir',
        motivo: 'Cambia a nombre de quién sale la factura',
        anterior: { estadoFiscal: 'rechazado', receptor: receptorAlVender },
      },
    ]);

    await trabajar();

    expect(await rastroDe(venta.id)).toMatchObject({ estado_fiscal: 'certificado', total: '1120.00' });
    const [libro] = await comoPropietario<{ nit: string; nombre: string; cliente_id: string }>(
      `select d.nit_receptor as nit, d.nombre_receptor as nombre, d.cliente_id from cuentas_por_cobrar.ventas v
         join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
         join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id where v.id = $1`,
      [venta.id],
    );
    expect(libro).toEqual({ nit: '11111119', nombre: 'Comercial La Ceiba', cliente_id: e.clienteId });
  });

  it('sin cliente no admite NIT, que el Libro no podría anotar; a consumidor final sí se certifica', async () => {
    const venta = await venderYQueLaRechacen();

    const conNit = await corregir(venta.id, { receptor });

    expect(conNit.cuerpo.error?.codigo, JSON.stringify(conNit.cuerpo)).toBe('factura_no_corregible');
    expect(conNit.cuerpo.error.mensaje).toContain('no tiene cliente');
    expect((await rastroDe(venta.id)).estado_fiscal).toBe('rechazado');
    expect(await solicitudesDe(venta.id)).toMatchObject([{ estado: 'rechazada', atendida_en: null }]);
    expect(await auditoria(venta.id)).toEqual([]);

    const aCf = await corregir(venta.id, { receptor: { clase: 'cf', nombre: 'Doña Marta' } });
    expect(aCf.estado, JSON.stringify(aCf.cuerpo)).toBe(200);
    await trabajar();
    expect((await rastroDe(venta.id)).estado_fiscal).toBe('certificado');
  });

  it('si la factura nueva no se puede pedir, todo queda como estaba', async () => {
    const venta = await venderYQueLaRechacen({
      clienteId: e.clienteId,
      lineas: [{ productoId: e.maizId, cantidad: '30' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '3360.00' }],
    });

    const respuesta = await corregir(venta.id, { receptor: { clase: 'cf' } });

    expect(respuesta.cuerpo.error?.codigo).toBe('consumidor_final_no_admitido');
    expect((await rastroDe(venta.id)).estado_fiscal).toBe('rechazado');
    expect(await solicitudesDe(venta.id)).toMatchObject([{ estado: 'rechazada', atendida_en: null }]);
  });

  it('no se cambia el deudor, ni se corrige lo que no está rechazado', async () => {
    const pendiente = await vender({ clienteId: e.clienteId });

    expect((await corregir(pendiente.id, { clienteId: randomUUID() })).estado).toBe(400);
    expect((await corregir(pendiente.id, { receptor })).cuerpo.error.codigo).toBe('factura_no_corregible');
    expect((await corregir(randomUUID())).estado).toBe(404);
  });

  it('con la factura ya puesta, la base no deja cambiar el receptor', async () => {
    const venta = await vender();
    await trabajar();

    await expect(
      comoPropietario(`update cuentas_por_cobrar.ventas set nombre_del_receptor = 'Otro' where id = $1`, [venta.id]),
    ).rejects.toThrow(/no se cambia/);
  });
});

describe('emitir con la fecha de hoy', () => {
  it('solo pasado el plazo: cancela la que no salió y la nueva lleva la fecha de hoy', async () => {
    const venta = await vender();
    expect((await corregir(venta.id, { conFechaDeHoy: true })).cuerpo.error.codigo).toBe('factura_no_corregible');
    await envejecer(venta.id, 40);
    expect((await corregir(venta.id)).cuerpo.error.codigo).toBe('factura_no_corregible');

    const respuesta = await corregir(venta.id, { conFechaDeHoy: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos).toHaveLength(1);
    const [anterior, nueva] = await solicitudesDe(venta.id);
    expect(anterior).toMatchObject({ estado: 'cancelada' });
    expect(nueva).toMatchObject({ estado: 'pendiente', reemplaza_a_id: anterior!.id, emitida: HOY });
    await trabajar();
    expect(await rastroDe(venta.id)).toMatchObject({ estado_fiscal: 'certificado', fecha_de_emision: HOY });
  });
});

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
    const venta = await vender();

    const respuesta = await anularCertificada(venta);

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
    const [recibo] = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.cobros where venta_id = $1',
      [pedido.id],
    );
    expect(recibo!.estado).toBe('anulado');
  });
});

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
