/**
 * FEL-C11: devolver de una venta que certificó el certificador. A NIT, el sistema pide la nota de crédito y nada se mueve
 * hasta que sale; a consumidor final, anulando dentro del plazo y, vencido, sin nota y por regularizar.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { NIT_DEL_CLIENTE } from './soporte/escenario-de-ventas.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { conCertificador, usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import {
  cambiarFicha,
  devolucionesDeLaBase,
  notasDelLibro,
  receptorDeLaFactura,
  receptorDeLaNota,
  tramiteDe,
  vencer,
} from './ventas-devolver-certificada.soporte.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { anularDevolucion, devolucionesDe } from './ventas-con-devolucion.soporte.js';
import { abrirTurno, cerrarTurno, darCaja, eventos, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const devoluciones = usarDevolucionesCertificadas(entorno);
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await devoluciones.preparar('devolvercertificada');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = devoluciones.motorNuevo();
});

const { vender, aNit, deTres, pedido, devolver } = devoluciones;

const maiz = async () => Number(await existenciaDe(e.articuloId));
const ficha = async (ventaId: string) => (await e.dueno.get(`${VENTAS}/${ventaId}`)).cuerpo.facturaElectronica;

describe('devolver de una factura a NIT: la nota la pide el sistema', () => {
  it('no mueve nada hasta que sale la nota y entonces devuelve, anota el libro y la certifica', async () => {
    const { id, lineaId } = await aNit();
    const antes = await maiz();
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    expect(datos.certificador).toMatchObject({ camino: 'nota_del_certificador', tipoDeNota: 'NCRE' });

    // La ficha cambió después de facturar: el libro debe decir lo que dice el DTE, no lo de la ficha.
    const delDte = await receptorDeLaFactura(id);
    await cambiarFicha(e.clienteId, '1234567-4');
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
    expect(await receptorDeLaNota(id)).toEqual(delDte);
    await cambiarFicha(e.clienteId, NIT_DEL_CLIENTE);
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

  it('al crédito y por completar: la nota ya bajó la deuda y al terminar solo se entrega el sobrante', async () => {
    const { id, lineaId } = await vender({
      ...{ clienteId: e.clienteId, condicion: 'mixto' },
      pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
    });
    expect((await devolver(id, pedido(lineaId, '6'))).estado).toBe(200);
    await cerrarTurno(e.turnoId);
    await trabajar(motor);
    expect(await tramiteDe(id)).toMatchObject({ estado: 'por_completar' });
    e.turnoId = await abrirTurno(e, '1000.00');
    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    expect(datos).toMatchObject({ deudaDeLaVenta: '620.00', maximoPorDevolver: '1120.00' });

    const terminada = await devolver(id, pedido(lineaId, '6'));

    expect(terminada.cuerpo, JSON.stringify(terminada.cuerpo)).toMatchObject({
      estado: 'registrada',
      devolucion: { total: '672.00', aLaDeuda: '620.00', entregado: '52.00' },
    });
  });

  it.each([
    { venta: 'de contado', cantidad: '6', total: '672.00', pagos: {} },
    { venta: 'de contado', cantidad: '10', total: '1120.00', pagos: {} },
    { venta: 'mixta', cantidad: '10', total: '1120.00', pagos: { condicion: 'mixto', monto: '500.00' } },
  ])('$venta y por completar: se ofrece devolver los Q$total de la nota', async ({ cantidad, total, pagos }) => {
    const { condicion, monto } = pagos as { condicion?: string; monto?: string };
    const mixta = condicion ? { condicion, pagos: [{ medioId: e.medios.efectivo, monto }] } : {};
    const { id, lineaId } = await vender({ clienteId: e.clienteId, ...mixta });
    expect((await devolver(id, pedido(lineaId, cantidad))).estado).toBe(200);
    await cerrarTurno(e.turnoId);
    await trabajar(motor);
    expect(await tramiteDe(id)).toMatchObject({ estado: 'por_completar' });
    e.turnoId = await abrirTurno(e, '2000.00');

    const datos = (await e.dueno.get(`${VENTAS}/${id}/devolucion`)).cuerpo;
    const terminada = await devolver(id, pedido(lineaId, cantidad));

    expect(datos.maximoPorDevolver).toBe('1120.00');
    expect(terminada.cuerpo, JSON.stringify(terminada.cuerpo)).toMatchObject({
      estado: 'registrada',
      devolucion: { total },
    });
  });

  it('la nota escrita a mano no se admite', async () => {
    const { id, lineaId } = await aNit();

    const respuesta = await e.dueno.post(devolucionesDe(id), pedido(lineaId, '1'));

    expect(respuesta.cuerpo.error.codigo).toBe('nota_la_pide_el_sistema');
  });
});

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
    expect(datos.destinosPosibles).toEqual(['entregar', 'a_favor']);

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
