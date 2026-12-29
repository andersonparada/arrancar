/**
 * FEL-C11: devolver de una venta que certificó el certificador. A NIT, el sistema pide la nota de crédito y nada se mueve
 * hasta que sale; a consumidor final, anulando dentro del plazo y, vencido, sin nota y por regularizar.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import {
  anularDevolucion,
  autorizarDevolucion,
  devolucionesDe,
  pedidoDeDevolucion,
} from './ventas-con-devolucion.soporte.js';
import { abrirTurno, cerrarTurno, darCaja, eventos, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'devolvercertificada');
  for (const accion of ['devolver', 'anular-devolucion']) {
    await comoPropietario(
      'insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) select $1, id, $3 from core.usuarios where usuario = $2',
      [e.cuenta.cuentaId, e.usuarioDelEncargado, `cuentas-por-cobrar.ventas.${accion}`],
    );
  }
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

async function vender(cambios: Record<string, unknown> = {}) {
  const respuesta = await venderCertificada(e, cambios);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  const { id, lineas } = respuesta.cuerpo;
  return { id: id as string, lineaId: lineas[0].id as string };
}

const aNit = () => vender({ clienteId: e.clienteId });
const deTres = () =>
  vender({
    lineas: [{ productoId: e.maizId, cantidad: '3' }],
    pagos: [{ medioId: e.medios.efectivo, monto: '336.00' }],
  });

const enEfectivo = () => ({ destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' });

const pedido = (lineaId: string, cantidad: string, cambios: Record<string, unknown> = enEfectivo()) =>
  pedidoDeDevolucion([{ lineaId, cantidad }], cambios);

const conCertificador = (ventaId: string) => `${VENTAS}/${ventaId}/devolucion-con-certificador`;

async function devolver(ventaId: string, cuerpo: Record<string, unknown>) {
  const autorizacionId = await autorizarDevolucion(e, ventaId, { pedido: cuerpo, quien: e.dueno });
  return e.dueno.post(conCertificador(ventaId), { ...cuerpo, autorizacionId });
}

const tramiteDe = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ estado: string; clase: string; por_que_falta: string | null }>(
    `select estado, clase, por_que_falta from cuentas_por_cobrar.tramites_fel
      where venta_id = $1 order by creado_en desc limit 1`,
    [ventaId],
  );
  return fila ?? null;
};

const notasDelLibro = (ventaId: string) =>
  comoPropietario<Record<string, string>>(
    `select c.origen, c.medio, c.tipo_dte, n.total::text as total, n.iva::text as iva
       from cuentas_por_cobrar.tramites_fel t
       join cuentas_por_cobrar.certificaciones_fel c on c.id = t.certificacion_id
       join libro_de_ventas.documentos n on n.id = c.documento_de_libro_id
      where t.venta_id = $1`,
    [ventaId],
  );

const devolucionesDeLaBase = (ventaId: string) =>
  comoPropietario<Record<string, unknown>>(
    `select total::text as total, entregado::text as entregado, por_regularizar, certificacion_id
       from cuentas_por_cobrar.devoluciones_de_venta where venta_id = $1`,
    [ventaId],
  );

const maiz = async () => Number(await existenciaDe(e.articuloId));
const ficha = async (ventaId: string) => (await e.dueno.get(`${VENTAS}/${ventaId}`)).cuerpo.facturaElectronica;

describe('devolver de una factura a NIT: la nota la pide el sistema', () => {
  it('no mueve nada hasta que sale la nota y entonces devuelve, anota el libro y la certifica', async () => {
    const { id, lineaId } = await aNit();
    const antes = await maiz();
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    expect(datos.certificador).toMatchObject({ camino: 'nota_del_certificador', tipoDeNota: 'NCRE' });

    const cuerpo = pedido(lineaId, '3');
    const pedida = await devolver(id, cuerpo);

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(pedida.cuerpo).toMatchObject({ estado: 'pedida', devolucion: null });
    expect(await maiz()).toBe(antes);
    expect(await devolucionesDeLaBase(id)).toEqual([]);
    expect((await ficha(id)).devolucion).toMatchObject({ estado: 'en_tramite' });
    expect((await e.dueno.post(conCertificador(id), cuerpo)).cuerpo.estado).toBe('pedida');
    expect((await e.dueno.post(conCertificador(id), pedido(lineaId, '1'))).cuerpo.error.codigo).toBe(
      'devolucion_en_tramite',
    );

    await trabajar(motor);

    expect(await tramiteDe(id)).toMatchObject({ clase: 'devolver', estado: 'hecho' });
    expect(await devolucionesDeLaBase(id)).toMatchObject([
      { total: '336.00', entregado: '336.00', por_regularizar: false },
    ]);
    expect(await notasDelLibro(id)).toEqual([
      { origen: 'devolucion', medio: 'certificador', tipo_dte: 'NCRE', total: '336.00', iva: '36.00' },
    ]);
    expect(await maiz()).toBe(antes + 3);
    expect(motor.fallos).toEqual([]);
    const vista = await ficha(id);
    expect(vista.notas).toHaveLength(1);
    expect(vista.puedeDevolver).toBe(true);
    const { tramiteId } = vista.notas[0];
    expect((await e.dueno.get(`${VENTAS}/${id}/notas-de-devolucion/${tramiteId}/xml`)).estado).toBe(200);
    expect((await e.dueno.post(conCertificador(id), cuerpo)).cuerpo.estado).toBe('registrada');

    const [devolucion] = (await e.dueno.get(devolucionesDe(id))).cuerpo;
    expect(devolucion.notaDelCertificador).toBe(true);
    const anulada = await anularDevolucion(e, devolucion, { quien: e.dueno });
    expect(anulada.cuerpo.error.codigo).toBe('nota_del_certificador_no_se_anula');
  });

  it('si la rechazan no cambia nada y se puede volver a pedir', async () => {
    const { id, lineaId } = await aNit();
    const antes = await maiz();
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    motor.certificador.emitir = async () => ({
      resultado: 'rechazado',
      ...{ codigo: 'SIM-RECHAZO', mensaje: 'La SAT no la admite.', respuesta: Buffer.from('{}') },
    });

    await trabajar(motor);

    expect(await tramiteDe(id)).toMatchObject({ estado: 'rechazado', por_que_falta: 'La SAT no la admite.' });
    expect(await maiz()).toBe(antes);
    expect(await devolucionesDeLaBase(id)).toEqual([]);
    expect((await devolver(id, pedido(lineaId, '3'))).cuerpo.estado).toBe('pedida');
  });

  it('si al salir la nota ya no está el turno, queda la nota y se termina con lo mismo', async () => {
    const { id, lineaId } = await aNit();
    const antes = await maiz();
    expect((await devolver(id, pedido(lineaId, '3'))).estado).toBe(200);
    await cerrarTurno(e.turnoId);

    await trabajar(motor);

    expect(await tramiteDe(id)).toMatchObject({ estado: 'por_completar' });
    expect(await notasDelLibro(id)).toMatchObject([{ total: '336.00' }]);
    expect(await devolucionesDeLaBase(id)).toEqual([]);
    expect(await maiz()).toBe(antes);

    e.turnoId = await abrirTurno(e, '1000.00');
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    expect(datos.certificador.porCompletar.lineas).toMatchObject([{ lineaId, cantidad: '3' }]);
    const otra = await e.dueno.post(conCertificador(id), pedido(lineaId, '2'));
    expect(otra.cuerpo.error.codigo).toBe('lineas_distintas_de_la_nota');

    const terminada = await devolver(id, pedido(lineaId, '3'));

    expect(terminada.cuerpo, JSON.stringify(terminada.cuerpo)).toMatchObject({ estado: 'registrada' });
    expect(await tramiteDe(id)).toMatchObject({ estado: 'hecho' });
    expect(await maiz()).toBe(antes + 3);
    expect(await notasDelLibro(id)).toHaveLength(1);
  });

  it('la nota escrita a mano no se admite', async () => {
    const { id, lineaId } = await aNit();

    const respuesta = await e.dueno.post(devolucionesDe(id), pedido(lineaId, '1'));

    expect(respuesta.cuerpo.error.codigo).toBe('nota_la_pide_el_sistema');
  });
});

/** La factura, como si se hubiera emitido hace cinco días: ya no se anula en línea. */
async function vencer(ventaId: string) {
  const tabla = 'cuentas_por_cobrar.certificaciones_fel';
  await comoPropietario(`alter table ${tabla} disable trigger user`, []);
  await comoPropietario(
    `update ${tabla} set fecha_de_emision = fecha_de_emision - 5, emitido_en = emitido_en - interval '5 days'
      where id = (select certificacion_id from cuentas_por_cobrar.ventas where id = $1)`,
    [ventaId],
  );
  await comoPropietario(`alter table ${tabla} enable trigger user`, []);
}

describe('devolver de una factura a consumidor final', () => {
  it('dentro del plazo no hay nota: se anula y se factura de nuevo', async () => {
    const { id, lineaId } = await deTres();

    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    const respuesta = await e.dueno.post(conCertificador(id), pedido(lineaId, '1'));

    expect(datos.certificador.camino).toBe('anular_y_facturar');
    expect(respuesta.cuerpo.error.codigo).toBe('devolucion_a_consumidor_final_en_plazo');
  });

  it('vencido el plazo vuelve la mercadería, sale el dinero y queda por regularizar sin tocar el libro', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const antes = await maiz();
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    expect(datos.certificador).toMatchObject({ camino: 'extemporanea', puedeEntregarDinero: true, sinCliente: true });

    const respuesta = await devolver(id, pedido(lineaId, '1'));

    expect(respuesta.cuerpo, JSON.stringify(respuesta.cuerpo)).toMatchObject({ estado: 'por_regularizar' });
    expect(await devolucionesDeLaBase(id)).toMatchObject([
      { total: '112.00', entregado: '112.00', por_regularizar: true, certificacion_id: null },
    ]);
    expect(await maiz()).toBe(antes + 1);
    expect(await tramiteDe(id)).toMatchObject({ clase: 'anulacion_extemporanea', estado: 'hecho' });
    const [libro] = await comoPropietario<{ notas: string }>(
      `select count(*)::text as notas from libro_de_ventas.documentos where documento_afectado_id in (
         select c.documento_de_libro_id from cuentas_por_cobrar.certificaciones_fel c
           join cuentas_por_cobrar.ventas v on v.certificacion_id = c.id where v.id = $1)`,
      [id],
    );
    expect(libro!.notas).toBe('0');
    const publicados = await eventos('devolucion_de_venta_registrada', 'ventaId', id);
    expect(publicados).toMatchObject([{ porRegularizar: true, totalCentavos: 11200 }]);

    const devolucion = respuesta.cuerpo.devolucion;
    const anulada = await anularDevolucion(e, devolucion, { quien: e.dueno });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await maiz()).toBe(antes);
  });

  it('para dejarlo a favor de una venta sin cliente hay que escoger la ficha', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const aFavor = { destino: 'a_favor' };

    const sinFicha = await e.dueno.post(conCertificador(id), pedido(lineaId, '1', aFavor));
    const conFicha = await devolver(id, pedido(lineaId, '1', { ...aFavor, clienteDelSaldoId: e.clienteId }));

    expect(sinFicha.cuerpo.error.codigo).toBe('cliente_del_saldo_requerido');
    expect(conFicha.cuerpo, JSON.stringify(conFicha.cuerpo)).toMatchObject({
      estado: 'por_regularizar',
      devolucion: { aFavor: '112.00', entregado: '0.00' },
    });
  });

  it('entregar dinero fuera de plazo exige su permiso', async () => {
    const { id, lineaId } = await deTres();
    await vencer(id);
    const sinPermiso = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Lucas',
      apellidos: 'Morales',
      permisos: ['cuentas-por-cobrar.ventas.devolver', 'cuentas-por-cobrar.ventas.ver', 'cuentas-por-cobrar.cajas.ver'],
    });
    const usuarioId = (await sinPermiso.get('/api/sesion')).cuerpo.usuario.id as string;
    await darCaja(entorno, e, { usuarioId, cajaIds: [e.cajaId] });
    await comoPropietario(
      'insert into inventarios.accesos_a_bodegas (empresa_id, bodega_id, usuario_id) values ($1, $2, $3)',
      [e.cuenta.empresaId, e.bodegaId, usuarioId],
    );

    const respuesta = await sinPermiso.post(conCertificador(id), pedido(lineaId, '1'));

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'dinero_fuera_de_plazo_sin_permiso',
    });
  });
});

describe('sin certificador no hay nada nuevo', () => {
  it('una venta sin factura no tiene la devolución con certificador', async () => {
    const vendida = await venderDeControl(e, {
      motivoDeControl: 'pendiente_de_fel',
      lineas: [{ productoId: e.maizId, cantidad: '1' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '112.00' }],
    });

    const datos = await e.dueno.get(`${VENTAS}/${vendida.id}/devolucion`);
    const respuesta = await e.dueno.post(conCertificador(vendida.id), pedido(vendida.lineas[0].id, '1'));

    expect(datos.cuerpo).not.toHaveProperty('certificador');
    expect(respuesta.estado).toBe(404);
  });
});
