/**
 * FEL-C18A: la factura que la SAT rechazó y se resuelve en un mes posterior al de la entrega: sustituirla sin sumar el
 * IVA otra vez, registrar la hecha por fuera, anular la venta o cerrarla con motivo. Las pruebas van en orden.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDeAutorizacionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import { CONEXIONES } from './facturacion-fel.soporte.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { certificadaDe, sustituirFactura, type VentaCertificadaEnLaSat } from './ventas-con-aceptacion.soporte.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import { MES_ANTERIOR, rechazadaDelMesPasado } from './ventas-rechazada-de-otro-mes.soporte.js';
import { prepararConCertificador, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { crearPersona, darCaja } from './ventas-vcj8.soporte.js';
import { AUTORIZACIONES, autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let aprobador: Awaited<ReturnType<typeof crearPersona>>;

const PERIODO_ANTERIOR = MES_ANTERIOR.slice(0, 7);
const PERIODO = HOY.slice(0, 7);
const PDF = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
).toString('base64');

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'rechazadadeotromes');
  motor = new MotorDePrueba();
  aprobador = await crearPersona(entorno, e, {
    nombres: 'Cierra',
    permisos: ['ventas.cerrar-sin-factura', 'ventas.anular', 'ventas.anular-turno-cerrado', 'cajas.ver'],
  });
  await darCaja(entorno, e, { usuarioId: aprobador.id, cajaIds: [e.cajaId] });
});

const libroDe = async (periodo: string) =>
  (await e.cuenta.propietario.get(`/api/libro-de-ventas/libro/${periodo}`)).cuerpo;

const delDocumento = async (ventaId: string) => {
  const [fila] = await comoPropietario<Record<string, string | null>>(
    `select d.estado, d.causa_de_anulacion, d.numero, d.periodo::text as periodo, d.iva::text as iva,
            d.sustituta_numero, v.estado as venta, v.estado_fiscal, c.estado_sat, c.medio
       from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
       join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
      where v.id = $1`,
    [ventaId],
  );
  return fila!;
};

const rechazosResueltos = (ventaId: string) =>
  comoPropietario<{ rechazo_resuelto: string | null }>(
    `select rechazo_resuelto from facturacion_fel.solicitudes
      where documento_dueno_id = $1 and aceptacion = 'rechazada'`,
    [ventaId],
  );

const facturaDe = async (ventaId: string) => (await e.dueno.get(`${VENTAS}/${ventaId}`)).cuerpo.facturaElectronica;

const autorizarCierre = (ventaId: string, datos: { usuario?: string } = {}) =>
  autorizarVenta(
    { ...e, usuarioDelEncargado: datos.usuario ?? aprobador.usuario },
    { accion: 'cerrar_sin_factura', referencia: ventaId, montoEnCentavos: 112_000, solicita: e.dueno },
  );

const cerrar = (ventaId: string, autorizacionId: string | undefined) =>
  e.dueno.post(`${VENTAS}/${ventaId}/cerrar-sin-factura`, {
    ...{ motivo: 'El cliente ya no la recibe', constancia: PDF, nombre: 'constancia.png', autorizacionId },
  });

const CONTRASENA_NUEVA = 'la-contrasena-del-dueno';

const autorizarseSolo = (ventaId: string, contrasena: string) =>
  e.dueno.post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaId, accion: 'cerrar_sin_factura', usuario: e.usuarioDelDueno, contrasena, monto: '1120.00' },
    hashDeOperacion: hashDeAutorizacionDeVenta({
      ...{ accion: 'cerrar_sin_factura', cajaId: e.cajaId, referencia: ventaId, montoEnCentavos: 112_000 },
    }),
  });

async function nombrarDuenoConSuContrasena(): Promise<void> {
  const { cuentaId, empresaId } = e.cuenta;
  const usuarioId = (await e.dueno.get('/api/sesion')).cuerpo.usuario.id as string;
  const nombrado = await entorno.soporte.post(`/api/plataforma/cuentas/${cuentaId}/empresas/${empresaId}/duenos`, {
    ...{ usuarioId, motivo: 'Patente de comercio 9.' },
  });
  expect(nombrado.estado, JSON.stringify(nombrado.cuerpo)).toBeLessThan(300);
  const cambio = { contrasena: CONTRASENA_NUEVA, contrasenaActual: CONTRASENA_DE_PRUEBA };
  const cambiada = await e.dueno.put('/api/sesion/contrasena', cambio);
  expect(cambiada.estado, JSON.stringify(cambiada.cuerpo)).toBeLessThan(300);
  // Desde otra dirección: el escenario ya gastó los inicios de sesión permitidos por minuto.
  const dueno = new ClienteApi(entorno.app, '10.20.30.40');
  const entrada = await dueno.iniciarSesion(e.usuarioDelDueno, CONTRASENA_NUEVA);
  expect(entrada.estado, JSON.stringify(entrada.cuerpo)).toBeLessThan(300);
  await dueno.get('/api/sesion');
  e = { ...e, dueno, vendedor: dueno, cuenta: { ...e.cuenta, propietario: dueno } };
}

describe('sustituir en otro mes', () => {
  let venta: VentaCertificadaEnLaSat;

  it('emite la sustituta sin mover el documento del Libro ni sumar el IVA otra vez', async () => {
    venta = await rechazadaDelMesPasado(e, motor);
    const antes = await libroDe(PERIODO);

    const respuesta = await sustituirFactura(e, venta.ventaId);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('El IVA es de');
    await trabajar(motor);

    const sustituta = await certificadaDe(venta.ventaId);
    expect(await delDocumento(venta.ventaId)).toMatchObject({
      estado: 'vigente',
      periodo: MES_ANTERIOR,
      numero: venta.numero.toUpperCase(),
      iva: '120.00',
      sustituta_numero: sustituta.numero.toUpperCase(),
      estado_sat: 'vigente',
    });
    const anterior = await libroDe(PERIODO_ANTERIOR);
    expect(anterior.deOtroMes.join(' ')).toContain('fue rechazada por la SAT y sustituida');
    const actual = await libroDe(PERIODO);
    expect(actual.deOtroMes.join(' ')).toContain('no se suma en este mes');
    expect(actual.resumen).toEqual(antes.resumen);
    const cuadre = (await e.cuenta.propietario.get(`/api/libro-de-ventas/cuadre/${PERIODO}`)).cuerpo;
    // La SAT todavía no se ha importado: no se afirma que la sustituta esté allá.
    expect(cuadre.deOtroMes.join(' ')).toContain('no aparece vigente');
  });
});

describe('la sustituta hecha por fuera', () => {
  it('queda como factura transcrita y deja de pedir atención', async () => {
    const venta = await rechazadaDelMesPasado(e, motor);
    const autorizacion = randomUUID();

    const respuesta = await e.dueno.post(`${VENTAS}/${venta.ventaId}/sustituta-externa`, {
      ...{ serie: 'PORTAL', numero: '77', autorizacion, fechaDeEmision: HOY },
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.facturaElectronica ?? null).toBeNull();
    expect(await delDocumento(venta.ventaId)).toMatchObject({
      estado_fiscal: 'transcrito',
      medio: 'transcripcion',
      periodo: MES_ANTERIOR,
      sustituta_numero: '77',
    });
    expect(await rechazosResueltos(venta.ventaId)).toEqual([{ rechazo_resuelto: 'sustituida_fuera' }]);
    const repetida = await sustituirFactura(e, venta.ventaId);
    expect(repetida.cuerpo.error?.codigo).toBe('no_hay_que_sustituir');
  });
});

describe('anular la venta rechazada', () => {
  it('con la mercadería de vuelta anula sin pedirle nada al certificador', async () => {
    const venta = await rechazadaDelMesPasado(e, motor);
    expect((await facturaDe(venta.ventaId)).acciones).toMatchObject({ anular: true, cerrarSinFactura: true });
    const autorizacionId = await autorizarVenta(
      { ...e, usuarioDelEncargado: aprobador.usuario },
      { accion: 'anular_venta', referencia: venta.ventaId, montoEnCentavos: 112_000, solicita: e.dueno },
    );

    const respuesta = await e.dueno.post(`${VENTAS}/${venta.ventaId}/anular`, {
      ...{ motivo: 'Devolvió todo', autorizacionId, mercaderia: { volvio: true } },
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await delDocumento(venta.ventaId)).toMatchObject({
      venta: 'anulada',
      estado: 'anulado',
      causa_de_anulacion: 'rechazada_por_la_sat',
      estado_sat: 'rechazado',
    });
    expect(await rechazosResueltos(venta.ventaId)).toEqual([{ rechazo_resuelto: 'venta_anulada' }]);
    const [pedidas] = await comoPropietario<{ total: number }>(
      `select count(*)::int as total from facturacion_fel.solicitudes
        where documento_dueno_id = $1 and operacion = 'anular'`,
      [venta.ventaId],
    );
    expect(pedidas!.total).toBe(0);
  });
});

describe('cerrar con motivo', () => {
  let venta: VentaCertificadaEnLaSat;

  it('nadie se lo autoriza solo si no es el dueño nombrado', async () => {
    venta = await rechazadaDelMesPasado(e, motor);
    const sinNadie = await cerrar(venta.ventaId, undefined);
    expect(sinNadie.cuerpo.error?.codigo, JSON.stringify(sinNadie.cuerpo)).toBe('autorizacion_requerida');
    const solo = await autorizarseSolo(venta.ventaId, CONTRASENA_DE_PRUEBA);
    expect(solo.estado, JSON.stringify(solo.cuerpo)).not.toBe(201);
  });

  it('con otra persona queda sin factura válida, con su constancia', async () => {
    const respuesta = await cerrar(venta.ventaId, await autorizarCierre(venta.ventaId));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos).toContain('Cerrar aquí no quita la obligación de facturar.');
    expect(await facturaDe(venta.ventaId)).toMatchObject({
      estado: 'sin_factura_valida',
      acciones: { anular: false },
    });
    expect(await delDocumento(venta.ventaId)).toMatchObject({ estado: 'vigente', iva: '120.00' });
    expect(await rechazosResueltos(venta.ventaId)).toEqual([{ rechazo_resuelto: 'cierre_con_motivo' }]);
    const constancia = await e.dueno.get(`${VENTAS}/${venta.ventaId}/constancia-del-cierre`);
    expect(constancia.estado).toBe(200);
    expect((await sustituirFactura(e, venta.ventaId)).cuerpo.error?.codigo).toBe('venta_cerrada_sin_factura');
  });

  it('el dueño nombrado, ya con su propia contraseña, lo autoriza solo', async () => {
    const otra = await rechazadaDelMesPasado(e, motor);
    await nombrarDuenoConSuContrasena();

    const propia = await autorizarseSolo(otra.ventaId, CONTRASENA_NUEVA);
    expect(propia.estado, JSON.stringify(propia.cuerpo)).toBe(201);
    const cerrada = await cerrar(otra.ventaId, propia.cuerpo.autorizacionId);

    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBe(200);
    expect(await rechazosResueltos(otra.ventaId)).toEqual([{ rechazo_resuelto: 'cierre_con_motivo' }]);
  });

  it('con todo resuelto se puede volver al portal y apagar el módulo', async () => {
    const volver = await e.cuenta.propietario.post(`${CONEXIONES}/${e.conexionId}/volver-al-portal`, {});
    expect(volver.estado, JSON.stringify(volver.cuerpo)).toBe(204);
    const respuesta = await entorno.soporte.delete(
      `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/facturacion-fel`,
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  });
});
