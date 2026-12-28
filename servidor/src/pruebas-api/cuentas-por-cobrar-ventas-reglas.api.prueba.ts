import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  P,
  VENTAS,
  autorizarVenta,
  fijarTopeDeCobroDirecto,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const CONTROLES = `/api/${P}/controles`;
const entorno = usarEntornoApi();
let e: EscenarioDeVentas;

const fechaDesdeHoy = (dias: number) => {
  const fecha = new Date(Date.now() + dias * 86_400_000);
  return fecha.toISOString().slice(0, 10);
};
const filas = <T extends Record<string, unknown>>(sql: string, parametros: unknown[]) =>
  comoPropietario<T>(sql, parametros);
const auditoria = (ventaId: string) =>
  filas<{ accion: string; motivo: string | null; anterior: Record<string, unknown> }>(
    `select accion, motivo, anterior from core.auditoria where recurso = 'cuentas-por-cobrar.ventas' and registro_id = $1 order by creado_en`,
    [ventaId],
  );
const controles = (cambios: Record<string, unknown>) => ({
  motivo: 'Prueba',
  topeDeDescuentoSinPermiso: 0,
  topeMaximoDeDescuento: 100,
  topeDeGasto: '0.00',
  topeDeCobroDirecto: '0.00',
  minutosDeBloqueo: 5,
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '0.00',
  ...cambios,
});

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasReglas');
});

afterAll(async () => {
  await comoPropietario(`update core.empresas set nit = null where id = $1`, [e.cuenta.empresaId]);
});

describe('descuentos', () => {
  const conDescuento = (cambios: Record<string, unknown> = {}) =>
    ventaDe(e, {
      lineas: [{ productoId: e.productos.corte, cantidad: '1', descuento: { tipo: 'porcentaje', valor: '10' } }],
      pagos: [{ medioId: e.medios.efectivo, monto: '45.00' }],
      ...cambios,
    });

  it('sobre el tope sin permiso, quien vende necesita la autorización de un encargado', async () => {
    const sinAutorizacion = await e.vendedor.post(VENTAS, conDescuento());

    expect(sinAutorizacion.estado).toBe(422);
    expect(sinAutorizacion.cuerpo.error.codigo).toBe('descuento_sin_permiso');
  });

  it('con la autorización ligada a esta venta se vende, a nombre del encargado, y queda auditado', async () => {
    const cuerpo = conDescuento();
    const autorizacionId = await autorizarVenta(e, {
      accion: 'descuento',
      referencia: cuerpo.claveDeIdempotencia,
      montoEnCentavos: 500,
    });

    const respuesta = await e.vendedor.post(VENTAS, { ...cuerpo, autorizacionDeDescuentoId: autorizacionId });

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ subtotal: '50.00', descuento: '5.00', total: '45.00' });
    const [linea] = await filas<{ descuento_dado_por: string }>(
      `select descuento_dado_por from cuentas_por_cobrar.lineas_de_venta where venta_id = $1`,
      [respuesta.cuerpo.id],
    );
    expect(linea!.descuento_dado_por).toBe(e.encargadoId);
    expect((await auditoria(respuesta.cuerpo.id)).map((fila) => fila.accion)).toEqual(['ajustar']);
    const reusada = await e.vendedor.post(VENTAS, conDescuento({ autorizacionDeDescuentoId: autorizacionId }));
    expect(reusada.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('una autorización de otro monto, o ya gastada, no sirve', async () => {
    const cuerpo = conDescuento();
    const deOtroMonto = await autorizarVenta(e, {
      accion: 'descuento',
      referencia: cuerpo.claveDeIdempotencia,
      montoEnCentavos: 600,
    });

    const respuesta = await e.vendedor.post(VENTAS, { ...cuerpo, autorizacionDeDescuentoId: deOtroMonto });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('con el permiso de descontar no hace falta autorización, pero el máximo manda sobre todos', async () => {
    const permitido = await e.cuenta.propietario.post(VENTAS, conDescuento());
    const conMaximo = await e.cuenta.propietario.put(CONTROLES, controles({ topeMaximoDeDescuento: 30 }));
    const sobreElMaximo = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: e.productos.corte, cantidad: '1', descuento: { tipo: 'porcentaje', valor: '40' } }],
        pagos: [{ medioId: e.medios.efectivo, monto: '30.00' }],
      }),
    );
    const sinMaximo = await e.cuenta.propietario.put(CONTROLES, controles({}));

    expect([conMaximo.estado, sinMaximo.estado]).toEqual([200, 200]);
    expect(permitido.estado).toBe(201);
    expect(sobreElMaximo.estado).toBe(422);
    expect(sobreElMaximo.cuerpo.error.codigo).toBe('descuento_sobre_el_maximo');
  });

  it('un descuento que deja la línea sin total no se admite', async () => {
    const respuesta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: e.productos.corte, cantidad: '1', descuento: { tipo: 'monto', valor: '50.00' } }],
        pagos: [{ medioId: e.medios.efectivo, monto: '1.00' }],
      }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_sobre_el_maximo');
  });
});

describe('fechas: las pone el servidor', () => {
  it('registrar con otra fecha exige el permiso y su motivo, y queda auditado', async () => {
    const fecha = fechaDesdeHoy(-3);
    const sinPermiso = await e.vendedor.post(VENTAS, ventaDe(e, { fecha, motivoDeRetrofecha: 'Se olvidó' }));
    const sinMotivo = await e.cuenta.propietario.post(VENTAS, ventaDe(e, { fecha }));

    const buena = await e.cuenta.propietario.post(VENTAS, ventaDe(e, { fecha, motivoDeRetrofecha: 'Se olvidó' }));

    expect(sinPermiso.estado).toBe(403);
    expect(sinMotivo.estado).toBe(400);
    expect(buena.cuerpo.fecha).toBe(fecha);
    const [rastro] = await auditoria(buena.cuerpo.id);
    expect(rastro).toMatchObject({ accion: 'ajustar', motivo: 'Se olvidó' });
  });

  it('una fecha futura nunca se acepta', async () => {
    const respuesta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, { fecha: fechaDesdeHoy(3), motivoDeRetrofecha: 'x' }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('fecha_de_venta_invalida');
  });

  it('con reinicio anual, retrofechar a un año anterior exige una segunda persona y sigue la serie de ese año', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    await entorno.soporte.put('/api/configuracion/core.correlativos.reinicio_anual', { nivel: 'empresa', valor: true });
    const cuerpo = ventaDe(e, { fecha: '2025-06-01', motivoDeRetrofecha: 'Libro atrasado' });

    const sin = await e.cuenta.propietario.post(VENTAS, cuerpo);
    const autorizacionId = await autorizarVenta(e, {
      accion: 'retrofechar_a_anio_cerrado',
      referencia: cuerpo.claveDeIdempotencia,
      montoEnCentavos: null,
      solicita: e.cuenta.propietario,
    });
    const con = await e.cuenta.propietario.post(VENTAS, { ...cuerpo, autorizacionDeRetrofechaId: autorizacionId });
    await entorno.soporte.put('/api/configuracion/core.correlativos.reinicio_anual', {
      nivel: 'empresa',
      valor: false,
    });

    expect(sin.cuerpo.error.codigo).toBe('autorizacion_requerida');
    expect(con.estado).toBe(201);
    expect(con.cuerpo).toMatchObject({ anioDeNumero: 2025, numero: 1, numeroImpreso: 'CV-2025-000001' });
  });
});

describe('empresa inscrita: el motivo de control', () => {
  it('con NIT de contribuyente cada venta de control declara su motivo', async () => {
    const mostrador = () => e.vendedor.get(`/api/${P}/mostrador`);
    const antes = await mostrador();
    await comoPropietario(`update core.empresas set nit = '5300002' where id = $1`, [e.cuenta.empresaId]);
    const inscrita = await mostrador();

    const sinMotivo = await e.vendedor.post(VENTAS, ventaDe(e));
    const otroSinTexto = await e.vendedor.post(VENTAS, ventaDe(e, { motivoDeControl: 'otro' }));
    const buena = await e.vendedor.post(VENTAS, ventaDe(e, { motivoDeControl: 'contingencia' }));
    const conTexto = await e.vendedor.post(
      VENTAS,
      ventaDe(e, { motivoDeControl: 'otro', motivoDeControlTexto: 'Feria del pueblo' }),
    );
    await comoPropietario(`update core.empresas set nit = null where id = $1`, [e.cuenta.empresaId]);

    // El mostrador lo sabe antes del primer cobro, para mostrar el campo desde el principio.
    expect(antes.cuerpo.pideMotivoDeControl).toBe(false);
    expect(inscrita.cuerpo.pideMotivoDeControl).toBe(true);
    expect([antes.cuerpo.preciosConIva, inscrita.cuerpo.preciosConIva]).toEqual([
      expect.any(Boolean),
      expect.any(Boolean),
    ]);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_control_obligatorio');
    expect(otroSinTexto.estado).toBe(400);
    expect(buena.cuerpo).toMatchObject({ motivoDeControl: 'contingencia' });
    expect(conTexto.cuerpo).toMatchObject({ motivoDeControl: 'otro', motivoDeControlTexto: 'Feria del pueblo' });
    const [fila] = await filas<{ inscrita_al_vender: boolean }>(
      `select inscrita_al_vender from cuentas_por_cobrar.ventas where id = $1`,
      [buena.cuerpo.id],
    );
    expect(fila!.inscrita_al_vender).toBe(true);
  });
});

describe('caja directa: vender sin turno', () => {
  let dina: ClienteApi;
  let dario: ClienteApi;
  const permisosDeDirecta = [
    `${P}.ventas.crear`,
    `${P}.ventas.ver`,
    `${P}.ventas.vender-control`,
    `${P}.ventas.vender-sin-turno`,
  ];

  const directa = (cambios: Record<string, unknown> = {}) => ventaDe(e, { cajaId: e.cajaDirectaId, ...cambios });
  const alternarCaja = (encendida: boolean) =>
    comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = $2 where empresa_id = $1`, [
      e.cuenta.empresaId,
      encendida,
    ]);

  beforeAll(async () => {
    const nuevo = (nombres: string) =>
      crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Directa', permisos: permisosDeDirecta });
    [dina, dario] = [await nuevo('Dina'), await nuevo('Dario')];
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 100_000);
  });

  it('con la caja encendida la directa no recibe ventas de contado', async () => {
    const respuesta = await dina.post(VENTAS, directa());

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_directa_con_caja_encendida');
  });

  it('con la caja apagada se vende sin turno, pero solo con su permiso', async () => {
    await alternarCaja(false);
    const sinPermiso = await e.vendedor.post(VENTAS, directa());
    const buena = await dina.post(VENTAS, directa());
    await alternarCaja(true);

    expect(sinPermiso.estado).toBe(403);
    expect(buena.estado).toBe(201);
    expect(buena.cuerpo.turnoId).toBeNull();
  });

  it('cada vendedor ve solo sus ventas de la directa', async () => {
    await alternarCaja(false);
    const deDina = await dina.post(VENTAS, directa());
    const deDario = await dario.post(VENTAS, directa());
    await alternarCaja(true);

    expect((await dina.get(`${VENTAS}/${deDina.cuerpo.id}`)).estado).toBe(200);
    expect((await dina.get(`${VENTAS}/${deDario.cuerpo.id}`)).estado).toBe(404);
    expect((await dario.get(`${VENTAS}/${deDina.cuerpo.id}`)).estado).toBe(404);
    expect((await e.cuenta.propietario.get(`${VENTAS}/${deDina.cuerpo.id}`)).estado).toBe(200);
  });
});
