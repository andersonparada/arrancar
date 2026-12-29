/**
 * FEL-C9: anular la venta que certificó el certificador se pide y se espera a la SAT; nada se mueve hasta que confirma.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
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
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { abrirTurno, anular, auditoria, cerrarTurno, deCien, eventos, vender } from './ventas-vcj8.soporte.js';
import { autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

const SOLICITUDES = '/api/facturacion-fel/solicitudes';

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'anulacertificada');
});

beforeEach(async () => {
  // Lo que dejó una prueba no lo vuelve a tomar el motor en la siguiente.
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

async function venderCertificado(cambios: Record<string, unknown> = {}) {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar();
  return respuesta.cuerpo as { id: string; total: string };
}

const pedirAnular = (venta: { id: string; total: string }, cambios: Record<string, unknown> = {}) =>
  anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true }, ...cambios } });

async function comoQueda(ventaId: string) {
  const [fila] = await comoPropietario<Record<string, string | null>>(
    `select v.estado, v.cargo_id, c.estado_sat, c.medio_de_anulacion, d.estado as documento,
            (select t.estado from cuentas_por_cobrar.tramites_fel t where t.venta_id = v.id
              order by t.creado_en desc limit 1) as tramite
       from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
       join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
      where v.id = $1`,
    [ventaId],
  );
  return fila!;
}

const anulaciones = (ventaId: string) =>
  comoPropietario<{ id: string; estado: string }>(
    `select id, estado from facturacion_fel.solicitudes
      where documento_dueno_id = $1 and operacion = 'anular' order by creado_en`,
    [ventaId],
  );

const maiz = () => existenciaDe(e.articuloId);

describe('pedir la anulación de una venta certificada', () => {
  it('no mueve nada hasta que la SAT confirma, y entonces anula la venta, el libro y la factura', async () => {
    const venta = await venderCertificado();
    const antes = await maiz();

    const pedida = await pedirAnular(venta);

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(pedida.cuerpo).toMatchObject({
      estado: 'vigente',
      facturaElectronica: { anulacion: { estado: 'en_tramite' } },
      avisos: [expect.stringContaining('se pidió al certificador')],
    });
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', estado_sat: 'vigente' });
    expect(await maiz()).toBe(antes);
    expect(await eventos('venta_anulada', 'ventaId', venta.id)).toEqual([]);
    expect((await pedirAnular(venta)).cuerpo.error.codigo).toBe('anulacion_en_tramite');

    await trabajar();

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
    await trabajar();
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', documento: 'anulado' });
  });

  it('si el certificador la rechaza, no cambia nada y se puede volver a pedir', async () => {
    const venta = await venderCertificado();
    expect((await pedirAnular(venta)).estado).toBe(200);
    motor.certificador.anular = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });

    await trabajar();

    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', estado_sat: 'vigente', tramite: 'rechazado' });
    const vista = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo;
    expect(vista.facturaElectronica.anulacion).toEqual({ estado: 'rechazado', porQueFalta: 'La SAT no la admite.' });
    expect((await pedirAnular(venta)).estado).toBe(200);
    const [rechazada] = await comoPropietario<{ atendida_en: Date | null }>(
      'select atendida_en from facturacion_fel.solicitudes where id = $1',
      [(await anulaciones(venta.id))[0]!.id],
    );
    expect(rechazada!.atendida_en).not.toBeNull();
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
    await trabajar();
    await pasaUnaHora();
    await trabajar();
    const [solicitud] = await anulaciones(venta.id);
    expect(solicitud!.estado).toBe('en_revision');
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
    await trabajar();
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', estado_sat: 'anulado', tramite: 'hecho' });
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

    await trabajar();

    expect(await comoQueda(venta.id)).toMatchObject({
      ...{ estado: 'vigente', estado_sat: 'anulado', documento: 'anulado', tramite: 'por_completar' },
    });
    expect(await maiz()).toBe(antes);

    await abrirTurno(e, '5000.00');
    const terminada = await pedirAnular(venta);

    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', tramite: 'hecho' });
    expect(Number(await maiz())).toBe(Number(antes) + 10);
    expect(await eventos('venta_anulada', 'ventaId', venta.id)).toHaveLength(1);
  });
});
