/**
 * FEL-C9: anular la venta que certificó el certificador se pide y se espera a la SAT; nada se mueve hasta que confirma.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MotorDePrueba, pasaUnaHora } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import {
  anulaciones,
  comoQueda,
  darPorEntregadas,
  SOLICITUDES,
  trabajar,
} from './ventas-anular-certificada.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { abrirTurno, anular, auditoria, cerrarTurno, deCien, eventos, vender } from './ventas-vcj8.soporte.js';
import { autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'anulacertificada');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

async function venderCertificado(cambios: Record<string, unknown> = {}) {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return respuesta.cuerpo as { id: string; total: string };
}

const pedirAnular = (venta: { id: string; total: string }, cambios: Record<string, unknown> = {}) =>
  anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true }, ...cambios } });

const maiz = () => existenciaDe(e.articuloId);

describe('pedir la anulación de una venta certificada', () => {
  it('no mueve nada hasta que la SAT confirma, y entonces anula la venta, el libro y la factura', async () => {
    const venta = await venderCertificado();
    const antes = await maiz();
    const previos = (await e.dueno.get(`${VENTAS}/${venta.id}/anulacion`)).cuerpo;
    expect(previos.certificada).toEqual({ razonParaNo: null, avisos: [] });
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica.acciones.anular).toBe(true);

    const pedida = await pedirAnular(venta);

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(pedida.cuerpo).toMatchObject({
      estado: 'vigente',
      facturaElectronica: { anulacion: { estado: 'en_tramite' } },
      avisos: [expect.stringContaining('se pidió al certificador')],
    });
    expect(pedida.cuerpo.facturaElectronica.acciones.anular).toBe(false);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', estado_sat: 'vigente' });
    expect(await maiz()).toBe(antes);
    expect(await eventos('venta_anulada', 'ventaId', venta.id)).toEqual([]);
    expect((await pedirAnular(venta)).cuerpo.error.codigo).toBe('anulacion_en_tramite');

    await trabajar(motor);

    expect(await comoQueda(venta.id)).toMatchObject({
      ...{ estado: 'anulada', estado_sat: 'anulado', medio_de_anulacion: 'certificador' },
      ...{ documento: 'anulado', tramite: 'hecho' },
    });
    expect(Number(await maiz())).toBe(Number(antes) + 10);
    const publicados = await eventos('venta_anulada', 'ventaId', venta.id);
    expect(publicados).toHaveLength(1);
    expect(publicados[0]).not.toHaveProperty('pendienteDeCertificar');
    const [{ id }] = (await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.tramites_fel where venta_id = $1',
      [venta.id],
    )) as [{ id: string }];
    expect((await auditoria(id)).map((entrada) => entrada.accion)).toEqual(['crear']);
  });

  it('nunca es un error de captura ni lleva fecha escrita, tampoco en la base', async () => {
    const venta = await venderCertificado();

    const captura = await pedirAnular(venta, { causa: 'error_de_captura' });
    const conFecha = await pedirAnular(venta, { fechaDeAnulacionSat: '2026-12-14' });

    expect(captura.cuerpo.error.codigo).toBe('error_de_captura_con_certificador');
    expect(conFecha.cuerpo.error.codigo).toBe('fecha_de_anulacion_del_certificador');
    expect(await anulaciones(venta.id)).toEqual([]);
    await expect(
      comoPropietario(
        `update cuentas_por_cobrar.certificaciones_fel set descartada_en = now()
          where id = (select certificacion_id from cuentas_por_cobrar.ventas where id = $1)`,
        [venta.id],
      ),
    ).rejects.toThrow();
  });

  it('la autorización de una venta no sirve en otra', async () => {
    const venta = await venderCertificado();
    const otra = await venderCertificado();
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_venta', cajaId: e.cajaId, referencia: otra.id },
      ...{ montoEnCentavos: 112_000, solicita: e.dueno },
    });

    const respuesta = await e.dueno.post(`${VENTAS}/${venta.id}/anular`, {
      ...{ motivo: 'El cliente se arrepintió', autorizacionId, mercaderia: { volvio: true } },
    });

    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(await anulaciones(venta.id)).toEqual([]);
  });

  it('mientras está pedida, la venta no admite que se le aplique un cobro', async () => {
    const venta = await venderCertificado({
      ...{ formaId: e.formaCambiariaId, clienteId: e.clienteId, condicion: 'mixto' },
      pagos: [{ medioId: e.medios.efectivo, monto: '400.00' }],
    });
    await pedirAnular(venta);
    const { cargo_id: cargoId } = await comoQueda(venta.id);

    await expect(
      comoPropietario(
        `insert into cuentas_por_cobrar.aplicaciones_de_cobros (empresa_id, cliente_id, cargo_id, cobro_id, monto)
         select empresa_id, cliente_id, cargo_id, cobro_id, 1 from cuentas_por_cobrar.aplicaciones_de_cobros where cargo_id = $1`,
        [cargoId],
      ),
    ).rejects.toThrow('anulacion_en_tramite');
    await trabajar(motor);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', documento: 'anulado' });
  });

  it('si el certificador la rechaza, no cambia nada y se puede volver a pedir', async () => {
    const venta = await venderCertificado();
    expect((await pedirAnular(venta)).estado).toBe(200);
    motor.certificador.anular = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });

    await trabajar(motor);

    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', estado_sat: 'vigente', tramite: 'rechazado' });
    const vista = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo;
    expect(vista.facturaElectronica.anulacion).toEqual({
      ...{ estado: 'rechazado', porQueFalta: 'La SAT no la admite.', porEntender: true },
    });
    expect((await pedirAnular(venta)).estado).toBe(200);
    const [rechazada] = await comoPropietario<{ atendida_en: Date | null }>(
      'select atendida_en from facturacion_fel.solicitudes where id = $1',
      [(await anulaciones(venta.id))[0]!.id],
    );
    expect(rechazada!.atendida_en).not.toBeNull();
  });
});

describe('«Entendido» de la anulación rechazada', () => {
  it('la saca de lo pendiente y queda dicho quién la vio', async () => {
    const venta = await venderCertificado();
    expect((await pedirAnular(venta)).estado).toBe(200);
    const entendido = () => e.dueno.post(`${VENTAS}/${venta.id}/anulacion-rechazada/entendido`, {});
    expect((await entendido()).cuerpo.error.codigo).toBe('no_hay_rechazo_que_descartar');
    motor.certificador.anular = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });
    await trabajar(motor);

    const respuesta = await entendido();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
    const vista = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica;
    expect(vista.anulacion).not.toHaveProperty('porEntender');
    const bandeja = (await e.dueno.get(SOLICITUDES)).cuerpo.solicitudes;
    expect(bandeja).toContainEqual(expect.objectContaining({ operacion: 'anular', atendida: true }));
    expect(await auditoria(venta.id)).toContainEqual(expect.objectContaining({ accion: 'cerrar' }));
    expect((await entendido()).cuerpo.error.codigo).toBe('no_hay_rechazo_que_descartar');
  });
});

describe('la anulación que quedó sin respuesta', () => {
  it('la confirma con la constancia otra persona, y entonces se ejecuta', async () => {
    const venta = await venderCertificado();
    expect((await pedirAnular(venta)).estado).toBe(200);
    motor.certificador.sinDevolverElOriginal();
    motor.certificador.anular = async () => ({
      ...{ resultado: 'incierto' as const, motivo: 'conexion_cortada' },
      ...{ respuesta: null, reintentarEnSegundos: null },
    });
    await trabajar(motor);
    await pasaUnaHora();
    await trabajar(motor);
    const [solicitud] = await anulaciones(venta.id);
    expect(solicitud!.estado).toBe('en_revision');
    const atascada = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica.anulacion;
    expect(atascada).toMatchObject({ estado: 'en_tramite', atasco: { anuladaEnLaSat: false } });
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', tramite: 'en_tramite' });

    const otra = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Lucia', apellidos: 'Contadora' },
      permisos: ['facturacion-fel.solicitudes.ver', 'facturacion-fel.solicitudes.resolver'],
    });
    const constancia = (await crearImagenPng()).contenido.toString('base64');
    const ruta = `${SOLICITUDES}/${solicitud!.id}/confirmar-anulacion`;
    const propia = await e.dueno.post(ruta, { constancia });
    const confirmada = await otra.post(ruta, { constancia });

    expect(propia.cuerpo.error.codigo).toBe('no_resuelve_lo_propio');
    expect(confirmada.estado, JSON.stringify(confirmada.cuerpo)).toBe(204);
    await trabajar(motor);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', estado_sat: 'anulado', tramite: 'hecho' });
    const descarga = `${SOLICITUDES}/${solicitud!.id}/constancia`;
    expect((await otra.get(descarga)).estado).toBe(200);
    expect((await otra.get(`${SOLICITUDES}/${solicitud!.id}`)).cuerpo.puede.verConstancia).toBe(true);
    const soloVe = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Pedro', apellidos: 'Mirador' },
      permisos: ['facturacion-fel.solicitudes.ver'],
    });
    expect((await soloVe.get(descarga)).estado).toBe(403);
  });
});

describe('quien no usa certificador', () => {
  it('anula su venta de control en el acto, sin trámite', async () => {
    const creada = await vender(e, deCien(e, '100.00', { motivoDeControl: 'contingencia' }));

    const anulada = await anular(e, creada, { solicita: e.dueno });

    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada' });
    expect(anulada.cuerpo).not.toHaveProperty('facturaElectronica');
    const tramites = await comoPropietario('select 1 from cuentas_por_cobrar.tramites_fel where venta_id = $1', [
      creada.id,
    ]);
    expect(tramites).toEqual([]);
  });
});

/** Va al final: cierra el turno del escenario. */
describe('lo autorizado ya no se puede cumplir', () => {
  it('la factura queda anulada, lo demás por completar y se termina con otra autorización', async () => {
    const venta = await venderCertificado();
    const antes = await maiz();
    await pedirAnular(venta);
    await cerrarTurno(e.turnoId);

    await trabajar(motor);

    expect(await comoQueda(venta.id)).toMatchObject({
      ...{ estado: 'vigente', estado_sat: 'anulado', documento: 'anulado', tramite: 'por_completar' },
    });
    expect(await maiz()).toBe(antes);

    await abrirTurno(e, '5000.00');
    const porTerminar = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica;
    expect(porTerminar).toMatchObject({ acciones: { anular: true }, anulacion: { estado: 'por_completar' } });
    expect((await e.dueno.get(`${VENTAS}/${venta.id}/anulacion`)).cuerpo.certificada.razonParaNo).toBeNull();
    const terminada = await pedirAnular(venta);

    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', tramite: 'hecho' });
    expect(Number(await maiz())).toBe(Number(antes) + 10);
    expect(await eventos('venta_anulada', 'ventaId', venta.id)).toHaveLength(1);
  });
});
