/** FEL-C14: cambiar de certificador, volver al portal e impedimentos al apagar. Las pruebas van en orden. */
import { beforeAll, describe, expect, it } from 'vitest';
import { CONEXIONES } from './facturacion-fel.soporte.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import {
  FORMAS_CON_CERTIFICADOR,
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { notasDe } from './ventas-notas-de-venta.soporte.js';
import { deCien, vender } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let nuevaId: string;
let vieja: { id: string };
let pendiente: { id: string };

const dueno = () => e.cuenta.propietario;
const cambioDe = (conexionId: string) => dueno().get(`${CONEXIONES}/${conexionId}/cambio`);
const apagar = (modulo: string) =>
  entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${modulo}`);
const formas = async () => (await dueno().get(FORMAS_CON_CERTIFICADOR)).cuerpo as Record<string, unknown>[];

async function otraConexion(): Promise<string> {
  const datos = { nombre: 'Nueva', certificador: 'simulador', uso: 'operacion' };
  const { cuerpo } = await dueno().post(CONEXIONES, datos);
  await dueno().post(`${CONEXIONES}/${cuerpo.id}/probar`, {});
  expect((await dueno().post(`${CONEXIONES}/${cuerpo.id}/activar`, {})).estado).toBe(204);
  return cuerpo.id;
}

async function venderConNit() {
  const respuesta = await venderCertificada(e, { clienteId: e.clienteId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
}

const solicitudesDe = (ventaId: string) =>
  comoPropietario<{ conexion_id: string; estado: string; tipo_dte: string }>(
    `select conexion_id, estado, tipo_dte from facturacion_fel.solicitudes
      where documento_dueno_id = $1 order by creado_en`,
    [ventaId],
  );

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'cambiacertificador');
  motor = new MotorDePrueba();
  vieja = await venderConNit();
  await trabajar(motor);
  pendiente = await venderConNit();
  nuevaId = await otraConexion();
});

describe('cambiar de certificador', () => {
  it('antes de cambiar dice qué formas pasan y qué falta por enviar', async () => {
    const { estado, cuerpo } = await cambioDe(e.conexionId);

    expect(estado, JSON.stringify(cuerpo)).toBe(200);
    expect(cuerpo.formas).toHaveLength(2);
    expect(cuerpo).toMatchObject({ sinResolver: 1, destinos: [{ id: nuevaId, noEmite: [], pasan: 1 }] });
    const conexiones = (await dueno().get(CONEXIONES)).cuerpo as { id: string; certificaVentas: boolean }[];
    expect(conexiones.find((una) => una.id === e.conexionId)?.certificaVentas).toBe(true);
    expect(conexiones.find((una) => una.id === nuevaId)?.certificaVentas).toBe(false);
  });

  it('no apaga Factura electrónica, Ventas ni el Libro con facturas sin certificar', async () => {
    for (const modulo of ['facturacion-fel', 'cuentas-por-cobrar', 'libro-de-ventas']) {
      const respuesta = await apagar(modulo);
      expect(respuesta.estado, modulo).toBeGreaterThanOrEqual(400);
    }
    expect((await apagar('facturacion-fel')).cuerpo.error.mensaje).toContain('sin terminar de certificar');
  });

  it('pasa las formas y lo nunca enviado; la anterior queda solo para consultar', async () => {
    const hecho = await dueno().post(`${CONEXIONES}/${e.conexionId}/reemplazar`, { nuevaId });

    expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(204);
    expect((await formas()).map((forma) => forma.conexionId)).toEqual([nuevaId, nuevaId]);
    expect(await solicitudesDe(pendiente.id)).toMatchObject([{ conexion_id: nuevaId }]);
    const conexiones = (await dueno().get(CONEXIONES)).cuerpo as { id: string; estado: string }[];
    expect(conexiones.find((una) => una.id === e.conexionId)?.estado).toBe('solo_consulta');
    await trabajar(motor);
    expect(await solicitudesDe(pendiente.id)).toMatchObject([{ estado: 'certificada' }]);
  });

  it('las notas de lo que certificó la anterior salen por la anterior', async () => {
    const { conceptoSugeridoId } = (await dueno().get(notasDe(vieja.id))).cuerpo;
    const nota = { clase: 'debito', monto: '56.00', motivo: 'Flete que no se cobró', interes: false };
    const pedida = await dueno().post(notasDe(vieja.id), {
      ...nota,
      conceptoDeIngresoId: conceptoSugeridoId,
      claveDeIdempotencia: '7d444840-9dc0-41d1-b245-5ffdce74fad2',
    });

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    await trabajar(motor);
    const [deLaNota] = await comoPropietario<{ conexion_id: string; estado: string }>(
      `select conexion_id, estado from facturacion_fel.solicitudes where tipo_dte = 'NDEB' and empresa_id = $1`,
      [e.cuenta.empresaId],
    );
    expect(deLaNota).toEqual({ conexion_id: e.conexionId, estado: 'certificada' });
  });
});

describe('volver al portal y apagar', () => {
  it('con formas que certifican no se apaga, y dice cómo', async () => {
    await darPorEntregadas();
    const respuesta = await apagar('facturacion-fel');

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.mensaje).toContain('Volver al portal');
  });

  it('inactiva las formas y ya no se vende con certificador', async () => {
    const hecho = await dueno().post(`${CONEXIONES}/${nuevaId}/volver-al-portal`, {});

    expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(204);
    expect((await formas()).map((forma) => forma.activa)).toEqual([false, false]);
    expect((await venderCertificada(e)).estado).toBeGreaterThanOrEqual(400);
    const ficha = (await e.dueno.get(`${VENTAS}/${vieja.id}`)).cuerpo;
    expect(ficha.facturaElectronica.estado).toBe('certificada');
    expect(ficha).not.toHaveProperty('soloQuedaElXml');
  });

  it('apagada, de la certificada queda el XML; la venta sin certificar no cambia', async () => {
    const sinCertificar = await vender(e, deCien(e, '100.00', { motivoDeControl: 'contingencia' }));
    const apagado = await apagar('facturacion-fel');

    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBeLessThan(300);
    const certificada = (await e.dueno.get(`${VENTAS}/${vieja.id}`)).cuerpo;
    expect(certificada).toMatchObject({ soloQuedaElXml: true });
    expect(certificada).not.toHaveProperty('facturaElectronica');
    expect((await e.dueno.get(`${VENTAS}/${vieja.id}/factura-electronica/xml`)).estado).toBe(200);
    expect((await e.dueno.get(`${VENTAS}/${vieja.id}/factura-electronica/pdf`)).estado).toBeGreaterThanOrEqual(400);
    const normal = (await e.dueno.get(`${VENTAS}/${sinCertificar.id}`)).cuerpo;
    expect(normal).not.toHaveProperty('soloQuedaElXml');
    expect((await e.dueno.get(`${VENTAS}/${sinCertificar.id}/factura-electronica/xml`)).estado).toBe(404);
  });
});
