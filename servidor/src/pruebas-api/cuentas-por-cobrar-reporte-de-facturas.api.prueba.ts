/**
 * FEL-C15: el reporte de certificaciones y anulaciones por usuario y caja, y el aviso al dueño de las anulaciones de
 * ventas de días anteriores. Sin Factura electrónica no existe nada de esto.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { anular, crearPersona, darCaja } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const REPORTE = `/api/${P}/reportes/facturas-electronicas`;
const AVISO = `/api/${P}/factura-electronica/anulaciones-de-dias-anteriores`;
const DIA = 86_400_000;

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let cajera: Awaited<ReturnType<typeof crearPersona>>;

const desde = new Date(Date.parse(HOY) - 10 * DIA).toISOString().slice(0, 10);

/** Como si se hubiera vendido anteayer: la base no deja escribir el pasado por la API. */
const venderAnteayer = (ventaId: string) =>
  comoPropietario('update cuentas_por_cobrar.ventas set fecha = fecha - 2 where id = $1', [ventaId]);

async function venderCertificado() {
  const respuesta = await venderCertificada(e);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; total: string };
}

async function pedirAnular(venta: { id: string; total: string }) {
  const respuesta = await anular(e, venta, { solicita: cajera.cliente, cambios: { mercaderia: { volvio: true } } });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const correosDeAnulacion = () =>
  comoPropietario<{ asunto: string; cuerpo_texto: string; direccion: string }>(
    `select c.asunto, c.cuerpo_texto, d.direccion from core.correos_salientes c
       join core.destinatarios_de_correos d on d.correo_saliente_id = c.id
      where c.tipo = 'cuentas-por-cobrar.aviso_de_anulacion' and c.empresa_id = $1`,
    [e.cuenta.empresaId],
  );

const seccion = (reporte: { secciones: { clave: string; filas: Record<string, unknown>[] }[] }, clave: string) =>
  reporte.secciones.find((una) => una.clave === clave)!.filas;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'reportefel');
  await darPorEntregadas();
  cajera = await crearPersona(entorno, e, {
    nombres: 'Carmela',
    permisos: ['ventas.anular', 'ventas.anular-turno-cerrado', 'ventas.ver', 'cajas.ver'],
  });
  await darCaja(entorno, e, { usuarioId: cajera.id, cajaIds: [e.cajaId] });
  await comoPropietario(
    'insert into inventarios.accesos_a_bodegas (empresa_id, usuario_id, bodega_id) values ($1, $2, $3)',
    [e.cuenta.empresaId, cajera.id, e.bodegaId],
  );
  await comoPropietario(
    `update core.usuarios set correo = 'duena@finca.com.gt'
      where id = (select creado_por from cuentas_por_cobrar.cajas where id = $1)`,
    [e.cajaId],
  );
});

describe('certificaciones y anulaciones de la factura electrónica', () => {
  it('cuenta por usuario y caja, dice cuánto después se anuló y avisa solo de las de días anteriores', async () => {
    const motor = new MotorDePrueba();
    const vieja = await venderCertificado();
    await trabajar(motor);
    await venderAnteayer(vieja.id);
    const deHoy = await venderCertificado();
    await trabajar(motor);

    await pedirAnular(deHoy);
    expect(await correosDeAnulacion()).toEqual([]);
    expect((await e.dueno.get(AVISO)).cuerpo).toEqual({ cuantas: 0, ultimaEn: null });
    await pedirAnular(vieja);

    const [correo, ...otros] = await correosDeAnulacion();
    expect(otros).toEqual([]);
    expect(correo).toMatchObject({ direccion: 'duena@finca.com.gt' });
    expect(correo!.cuerpo_texto).toContain('Error de registro');
    expect((await e.dueno.get(AVISO)).cuerpo).toMatchObject({ cuantas: 1, ultimaEn: expect.any(String) });
    expect((await cajera.cliente.get(AVISO)).estado).toBe(403);

    await trabajar(motor);
    const respuesta = await e.dueno.get(`${REPORTE}?desde=${desde}&hasta=${HOY}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const anulaciones = seccion(respuesta.cuerpo, 'anulaciones');
    expect(anulaciones.map((fila) => [fila['dias'], fila['estado']])).toEqual([
      [0, 'Anulada'],
      [2, 'Anulada'],
    ]);
    expect(anulaciones[1]).toMatchObject({ total: '1120.00', pidio: expect.stringContaining('Carmela') });
    expect(seccion(respuesta.cuerpo, 'certificaciones')).toHaveLength(2);
    // La columna «Venta» es el número de la venta, no la serie de su factura.
    for (const fila of anulaciones) expect(fila['venta']).toMatch(/^(\d{4}-)?\d+$/);
    const porUsuario = seccion(respuesta.cuerpo, 'por-usuario');
    expect(porUsuario.map((fila) => fila['anulaciones']).sort()).toEqual([0, 2]);
    expect(porUsuario.map((fila) => fila['certificadas']).sort()).toEqual([0, 2]);
    const deElla = await e.dueno.get(`${REPORTE}?desde=${desde}&hasta=${HOY}&usuarioId=${cajera.id}`);
    expect(seccion(deElla.cuerpo, 'certificaciones')).toEqual([]);
    expect(seccion(deElla.cuerpo, 'anulaciones')).toHaveLength(2);
    expect((await e.dueno.get(`${REPORTE}/exportar?desde=${desde}&hasta=${HOY}`)).estado).toBe(200);
  });

  it('lo anulado antes de certificarse también sale, y sin el permiso no hay reporte', async () => {
    const venta = await venderCertificado();

    await pedirAnular(venta);

    const respuesta = await e.dueno.get(`${REPORTE}?desde=${desde}&hasta=${HOY}`);
    expect(seccion(respuesta.cuerpo, 'anulaciones').map((fila) => fila['estado'])).toContain('Anulada sin certificar');
    expect((await cajera.cliente.get(REPORTE)).estado).toBe(403);
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.estado).toBe('anulada');
  });
});
