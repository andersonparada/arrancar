/**
 * VCJ-8, punto 26: cobrar al entregar un pedido de la venta directa pide `ventas.vender-sin-turno`; entregarlo sin
 * recibir dinero, no.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { autorizarVenta, fijarTopeDeCobroDirecto, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  crearPersona,
  deCien,
  funciones,
  nuevoCliente,
  pedidoCon,
  prepararVcj8,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const AVISO = 'Guarde este efectivo aparte: no es del turno.';
const entorno = usarEntornoApi();
let e: EscenarioVcj8;
type Persona = Awaited<ReturnType<typeof crearPersona>>;
let sin: Persona;
let con: Persona;

const PERMISOS = ['ventas.crear', 'ventas.ver', 'ventas.vender-control', 'ventas.credito', 'cajas.ver'];

/** Con las dos cajas asignadas: se asignan en la base para no iniciar tantas sesiones. */
async function persona(nombres: string, permisos: string[]): Promise<Persona> {
  const nueva = await crearPersona(entorno, e, { nombres, permisos });
  await comoPropietario(
    `insert into cuentas_por_cobrar.accesos_a_cajas (empresa_id, usuario_id, caja_id)
     select $1, $2, unnest($3::uuid[])`,
    [e.cuenta.empresaId, nueva.id, [e.cajaId, e.cajaDirectaId]],
  );
  return nueva;
}

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'PermisoEnDirecta');
  sin = await persona('Sinpermiso', PERMISOS);
  con = await persona('Conpermiso', [...PERMISOS, 'ventas.vender-sin-turno']);
});

interface Pedido {
  cajaId?: string;
  anticipo: string;
  condicion?: 'contado' | 'mixto';
}

/** Un pedido de Q100.00 que toma el dueño, con la caja apagada si es de la directa. */
async function pedido({ cajaId = e.cajaDirectaId, anticipo, condicion = 'contado' }: Pedido): Promise<string> {
  const directa = cajaId === e.cajaDirectaId;
  await funciones(e.cuenta.empresaId, { caja: !directa });
  const clienteId = await nuevoCliente(e, `Pedido ${Math.random().toString(36).slice(2, 8)}`);
  const solicitud = ventaDe(e, deCien(e, anticipo, { ...pedidoCon(clienteId), cajaId, condicion }));
  const autorizacionDeCobroDirectoId = directa
    ? await autorizar(e.dueno, solicitud.claveDeIdempotencia, Number(anticipo) * 100)
    : null;
  const respuesta = await e.dueno.post(VENTAS, { ...solicitud, autorizacionDeCobroDirectoId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

const autorizar = (solicita: Persona['cliente'], referencia: string, montoEnCentavos: number) =>
  autorizarVenta(e, {
    ...{ accion: 'cobro_directo_sobre_tope', cajaId: e.cajaDirectaId },
    ...{ referencia, montoEnCentavos, solicita },
  });

interface Entrega {
  id: string;
  monto?: string;
  autorizacion?: string;
}

const entregar = (quien: Persona, { id, monto, autorizacion }: Entrega) =>
  quien.cliente.post(`${VENTAS}/${id}/entregar`, {
    pagos: monto ? [{ medioId: e.medios.efectivo, monto }] : [],
    autorizacionDeCobroDirectoId: autorizacion ?? null,
  });

const estadoDe = async (id: string) =>
  (
    await comoPropietario<{ entrega: string; pagos: number; recibos: number }>(
      `select entrega,
          (select count(*)::int from cuentas_por_cobrar.pagos_de_venta where venta_id = $1) as pagos,
          (select count(*)::int from cuentas_por_cobrar.cobros where venta_id = $1) as recibos
         from cuentas_por_cobrar.ventas where id = $1`,
      [id],
    )
  )[0];

const usadaEn = async (autorizacionId: string) =>
  (
    await comoPropietario<{ usada_en: string | null }>(
      'select usada_en from cuentas_por_cobrar.autorizaciones_de_caja where id = $1',
      [autorizacionId],
    )
  )[0]!.usada_en;

const rechazo = (respuesta: { estado: number; cuerpo: { error?: { mensaje: string } } }) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
  expect(respuesta.cuerpo.error!.mensaje).toContain('Cobrar este pedido en la venta directa, sin turno');
};

const aceptado = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

describe('cobrar al entregar un pedido de la venta directa', () => {
  it('con saldo y autorización válida: sin el permiso no cambia nada; con él, recibo directo', async () => {
    const id = await pedido({ anticipo: '40.00' });
    const antes = await estadoDe(id);
    const autorizacionDeSin = await autorizar(sin.cliente, id, 6_000);

    rechazo(await entregar(sin, { id, monto: '60.00', autorizacion: autorizacionDeSin }));

    expect(await estadoDe(id)).toEqual(antes);
    expect(antes).toMatchObject({ entrega: 'pendiente', pagos: 1, recibos: 1 });
    expect(await usadaEn(autorizacionDeSin)).toBeNull();

    const cobrado = await entregar(con, { id, monto: '60.00', autorizacion: await autorizar(con.cliente, id, 6_000) });

    aceptado(cobrado);
    expect(cobrado.cuerpo.recibos).toContainEqual(expect.objectContaining({ monto: '60.00', forma: 'directo' }));
  });

  it('con el tope en Q500.00 y sin autorización, el permiso sigue haciendo falta', async () => {
    const id = await pedido({ anticipo: '40.00' });
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 500);

    const negado = await entregar(sin, { id: id, monto: '60.00' });
    const cobrado = await entregar(con, { id: id, monto: '60.00' });

    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 0);
    rechazo(negado);
    aceptado(cobrado);
  });

  it('con la caja encendida, un pedido ya tomado también lo pide y avisa del efectivo', async () => {
    const id = await pedido({ anticipo: '40.00' });
    await funciones(e.cuenta.empresaId, { caja: true });

    rechazo(await entregar(sin, { id: id, monto: '60.00' }));
    const cobrado = await entregar(con, { id, monto: '60.00', autorizacion: await autorizar(con.cliente, id, 6_000) });

    aceptado(cobrado);
    expect(cobrado.cuerpo.avisos).toContain(AVISO);
  });

  it('un mixto se entrega sin cobrar sin el permiso, y cobrar una parte lo pide', async () => {
    const primero = await pedido({ anticipo: '40.00', condicion: 'mixto' });
    const segundo = await pedido({ anticipo: '40.00', condicion: 'mixto' });

    aceptado(await entregar(sin, { id: primero }));
    aceptado(await entregar(con, { id: segundo }));
    const tercero = await pedido({ anticipo: '40.00', condicion: 'mixto' });
    rechazo(await entregar(sin, { id: tercero, monto: '10.00' }));
    aceptado(
      await entregar(con, { id: tercero, monto: '10.00', autorizacion: await autorizar(con.cliente, tercero, 1_000) }),
    );

    const deudas = await comoPropietario(
      'select venta_id from cuentas_por_cobrar.documentos where venta_id = any($1)',
      [[primero, segundo, tercero]],
    );
    expect(deudas).toHaveLength(3);
  });

  it('un pedido ya pagado se entrega con o sin el permiso', async () => {
    const primero = await pedido({ anticipo: '100.00' });
    const segundo = await pedido({ anticipo: '100.00' });

    aceptado(await entregar(sin, { id: primero }));
    aceptado(await entregar(con, { id: segundo }));
  });

  it('un pedido de una caja con turno no cambia', async () => {
    const primero = await pedido({ cajaId: e.cajaId, anticipo: '40.00' });
    const segundo = await pedido({ cajaId: e.cajaId, anticipo: '40.00' });

    aceptado(await entregar(sin, { id: primero, monto: '60.00' }));
    aceptado(await entregar(con, { id: segundo, monto: '60.00' }));
  });
});
