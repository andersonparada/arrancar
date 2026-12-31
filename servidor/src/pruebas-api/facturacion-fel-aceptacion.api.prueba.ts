/**
 * FEL-C13: la SAT acepta o rechaza lo certificado. El cruce con su bandeja, la marca a mano y la factura que sustituye
 * a la rechazada, sin segundo ingreso, cargo ni salida.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  prepararConCertificador,
  rastroDe,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const MOSTRADOR = `/api/${P}/mostrador`;
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'aceptacionsat');
});

beforeEach(async () => {
  await comoPropietario(`update facturacion_fel.solicitudes set estado = 'cancelada' where estado = 'pendiente'`, []);
  // Lo de una prueba anterior no se vuelve a cruzar.
  await comoPropietario(
    `update facturacion_fel.solicitudes set aceptacion = 'aceptada' where aceptacion = 'sin_confirmar'`,
    [],
  );
  motor = new MotorDePrueba();
});

async function trabajar(): Promise<void> {
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

async function venderYCertificar() {
  const respuesta = await venderCertificada(e, { clienteId: e.clienteId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar();
  const [solicitud] = await comoPropietario<{ id: string; autorizacion: string; serie: string; numero: string }>(
    `select id, autorizacion, serie, numero from facturacion_fel.solicitudes where documento_dueno_id = $1`,
    [respuesta.cuerpo.id],
  );
  return { ventaId: respuesta.cuerpo.id as string, ...solicitud! };
}

const marcar = (solicitudId: string, datos: Record<string, unknown>) =>
  e.dueno.post(`/api/facturacion-fel/solicitudes/${solicitudId}/aceptacion`, datos);
const rechazar = (solicitudId: string) =>
  marcar(solicitudId, { aceptacion: 'rechazada', motivo: 'El establecimiento no estaba activo' });
const cruzar = () => e.dueno.post('/api/facturacion-fel/aceptacion/cruzar', {});
const factura = async (ventaId: string) =>
  (await e.dueno.get(`${MOSTRADOR}/ventas/${ventaId}/factura-electronica`)).cuerpo;
const sustituir = (ventaId: string) => e.dueno.post(`${VENTAS}/${ventaId}/sustituir-factura`, {});

const contar = async (ventaId: string) => {
  const [fila] = await comoPropietario<Record<string, number>>(
    `select (select count(*)::int from libro_de_ventas.documentos) as documentos,
            (select count(*)::int from cuentas_por_cobrar.cobros where venta_id = $1) as recibos,
            (select count(*)::int from cuentas_por_cobrar.documentos) as cargos`,
    [ventaId],
  );
  return fila!;
};

describe('la SAT rechaza una factura certificada', () => {
  it('no deja anularla ni bajar su PDF y se sustituye sin segundo ingreso, cargo ni recibo', async () => {
    const venta = await venderYCertificar();
    const antes = await rastroDe(venta.ventaId);
    const cuantos = await contar(venta.ventaId);

    expect((await rechazar(venta.id)).estado).toBe(204);

    expect(await factura(venta.ventaId)).toMatchObject({
      estado: 'rechazada_por_la_sat',
      explicacion: 'El establecimiento no estaba activo',
      acciones: { sustituir: true, anular: true, cerrarSinFactura: true, corregir: false },
      tienePdf: false,
    });
    expect((await e.dueno.get(`${VENTAS}/${venta.ventaId}/factura-electronica/pdf`)).estado).toBe(422);
    const anulacion = await e.dueno.get(`${VENTAS}/${venta.ventaId}/anulacion`);
    // La anulación de la rechazada no se le pide a la SAT (FEL-C18A), pero exige su autorización como cualquiera.
    expect(anulacion.cuerpo.certificada).toMatchObject({ razonParaNo: null });
    const anulada = await e.dueno.post(`${VENTAS}/${venta.ventaId}/anular`, {
      ...{ motivo: 'Error de registro', autorizacionId: crypto.randomUUID(), mercaderia: { volvio: true } },
    });
    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('autorizacion_invalida');

    const respuesta = await sustituir(venta.ventaId);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await factura(venta.ventaId)).toMatchObject({ estado: 'certificando' });
    await trabajar();

    const despues = await rastroDe(venta.ventaId);
    expect(despues).toMatchObject({ estado_fiscal: 'certificado', documento_id: antes.documento_id });
    expect(despues.solicitud_id).not.toBe(venta.id);
    expect(despues.total).toBe(antes.total);
    expect(await contar(venta.ventaId)).toEqual(cuantos);
    expect(await factura(venta.ventaId)).toMatchObject({ estado: 'certificada' });
    const [libro] = await comoPropietario<{ numero: string }>(
      'select numero from libro_de_ventas.documentos where id = $1',
      [antes.documento_id],
    );
    expect(libro!.numero).not.toBe(venta.numero);
  });

  it('no sustituye la que la SAT no ha rechazado', async () => {
    const venta = await venderYCertificar();

    expect((await sustituir(venta.ventaId)).cuerpo.error.codigo).toBe('no_hay_que_sustituir');
  });
});

describe('aceptar', () => {
  it('a mano, una sola vez, y el rechazo exige decir por qué', async () => {
    const venta = await venderYCertificar();

    expect((await marcar(venta.id, { aceptacion: 'rechazada' })).estado).toBe(400);
    expect((await marcar(venta.id, { aceptacion: 'aceptada' })).estado).toBe(204);
    expect((await rechazar(venta.id)).estado).toBe(404);
  });

  it('con la bandeja de la SAT: acepta la que está igual y deja en espera la reciente que no aparece', async () => {
    const enLaSat = await venderYCertificar();
    await venderYCertificar();
    await ponerEnLaBandeja(enLaSat);

    const respuesta = await cruzar();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual({ aceptadas: 1, porRevisar: [] });
  });
});

async function ponerEnLaBandeja({
  autorizacion,
  serie,
  numero,
}: {
  autorizacion: string;
  serie: string;
  numero: string;
}) {
  const [lote] = await comoPropietario<{ id: string }>(
    `insert into libro_de_ventas.lotes_de_dte (empresa_id, formato, nombre_del_archivo, sha256, tamano_en_bytes,
       version_del_mapa, filas_leidas, filas_nuevas, filas_actualizadas, filas_sin_cambio, filas_rechazadas,
       anuladas_en_la_sat)
     values ($1, 'xlsx', 'sat.xlsx', repeat('a', 64), 1, '1', 1, 1, 0, 0, 0, 0) returning id`,
    [e.cuenta.empresaId],
  );
  await comoPropietario(
    `insert into libro_de_ventas.dte_emitidos (empresa_id, cuenta_id, autorizacion_fel, tipo_dte, serie, numero,
       fecha_emision, nit_emisor, tipo_de_identificacion, nit_receptor, nombre_receptor, total, iva, fila_original,
       estado_sat, lote_id, primer_lote_id)
     select empresa_id, cuenta_id, $1, 'FACT', $2, $3, fecha_emision, '12345674', tipo_de_identificacion, nit_receptor,
            nombre_receptor, total, iva, '{}', 'vigente', $4, $4
       from libro_de_ventas.documentos where autorizacion_fel = $1`,
    [autorizacion, serie, numero, lote!.id],
  );
}
