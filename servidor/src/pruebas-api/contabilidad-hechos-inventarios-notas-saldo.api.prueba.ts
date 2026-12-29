/**
 * La nota de crédito aplicada a mercadería del saldo inicial (INV-5e), medida en el mayor y en el kardex: rebaja y
 * devolución, con promedio y con PEPS, y sus guardias. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { devolver } from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
  type NombreDeCuenta,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { notaDelSistemaAnterior } from './soporte/escenario-de-notas-de-la-causa.js';
import {
  articuloConSaldo,
  elegirMetodo,
  existenciaDe,
  facturaEnSaldos,
  pedirDevolucion,
  pedirRebaja,
  rebajar,
  sacar,
  sobreSaldos,
} from './soporte/escenario-de-notas-sobre-saldos.js';
import {
  porRecibir,
  RUTA_POR_RECIBIR,
  RUTA_REBAJAS,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import {
  cargarSaldoInicial,
  datosDeSaldoInicial,
  SALDOS_DE_INVENTARIO,
} from './soporte/escenario-de-saldos-de-inventario.js';

const entorno = usarEntornoApi();
const CUENTAS: NombreDeCuenta[] = ['puente', 'inventario', 'gasto', 'costo'];
let h: EscenarioDeHechosDeInventarios;

const cambioDe = (trabajo: () => Promise<unknown>) => h.cambios(CUENTAS, trabajo);
const opcionesDe = async (lineaId: string) =>
  (await h.propietario.get(`${RUTA_POR_RECIBIR}/${lineaId}/opciones`)).cuerpo;
const enLaBandeja = async (lineaId: string, consulta = '') =>
  (await porRecibir(h.e, consulta)).find((linea) => linea.lineaId === lineaId);

async function devolverSaldo(lineaId: string, datos: Parameters<typeof pedirDevolucion>[2]) {
  const respuesta = await pedirDevolucion(h, lineaId, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; avisos: string[] };
}

describe.each([
  { metodo: 'promedio_ponderado' as const, usuario: 'notasaldo' },
  { metodo: 'peps' as const, usuario: 'notasaldopeps' },
])('con $metodo', ({ metodo, usuario }) => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, usuario);
    await elegirMetodo(h, metodo);
  });

  it('E1: la rebaja baja lo que queda y lleva lo ya salido a su destino; al anular la salida se recalcula', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const salidaId = await sacar(h, articuloId, '40');
    const { lineaId } = await facturaEnSaldos(h);
    expect(await enLaBandeja(lineaId)).toMatchObject({ facturaEnSaldos: true, pendiente: '100.00' });
    expect(await opcionesDe(lineaId)).toMatchObject({ facturaEnSaldos: true, conEntradas: false, fletes: [] });

    const cambios = await cambioDe(async () => {
      expect((await rebajar(h, lineaId, { monto: '100.00', sobre: sobreSaldos(saldoId) })).avisos).toEqual([]);
    });

    expect(cambios).toEqual([10_000, -6_000, -4_000, 0]);
    expect(await existenciaDe(articuloId)).toEqual({ cantidad: '60.0000', valor: '540.00' });
    const anulada = () => h.propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Mal' });
    // A la salida le quedaban 360.00 (400.00 menos su parte de la rebaja): vuelven al inventario.
    expect(await cambioDe(anulada)).toEqual([0, 36_000, -36_000, 0]);
    expect(await existenciaDe(articuloId)).toEqual({ cantidad: '100.0000', valor: '900.00' });
    expect(await h.hechosConError()).toEqual([]);
  });

  it.each([
    { caso: 'E2: saldo más barato', saldo: '950.00', cambio: [10_000, -9_500, 0, -500], queda: '855.00' },
    { caso: 'E3: saldo más caro', saldo: '1050.00', cambio: [10_000, -10_500, 0, 500], queda: '945.00' },
  ])('$caso, la devolución sale al costo del saldo y la diferencia va a costo de ventas', async (c) => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', c.saldo);
    const { lineaId } = await facturaEnSaldos(h);
    let devolucionId = '';

    const cambios = await cambioDe(async () => {
      const datos = { movimientoId: saldoId, cantidad: '10', montoDeLaNota: '100.00' };
      devolucionId = (await devolverSaldo(lineaId, datos)).id;
    });

    expect(cambios).toEqual(c.cambio);
    expect(await existenciaDe(articuloId)).toEqual({ cantidad: '90.0000', valor: c.queda });
    expect(await enLaBandeja(lineaId)).toBeUndefined();
    const anulada = () =>
      h.propietario.post(`/api/inventarios/devoluciones-a-proveedor/${devolucionId}/anular`, { motivo: 'Mal' });
    expect(await cambioDe(anulada)).toEqual(c.cambio.map((monto) => 0 - monto));
    expect(await enLaBandeja(lineaId)).toMatchObject({ pendiente: '100.00' });
    expect(await h.hechosConError()).toEqual([]);
  });

  it('con todo vendido la rebaja va entera al destino de la salida', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', '1000.00');
    await sacar(h, articuloId, '100');
    const { lineaId } = await facturaEnSaldos(h);

    const cambios = await cambioDe(() => rebajar(h, lineaId, { monto: '100.00', sobre: sobreSaldos(saldoId) }));

    expect(cambios).toEqual([10_000, 0, -10_000, 0]);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  });
});

describe('E6: empresa sin crédito fiscal', () => {
  beforeAll(async () => {
    const antesDeIniciar = (e: EscenarioDeRecepciones) =>
      configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' });
    h = await prepararHechosDeInventarios(entorno, 'notasaldosincredito', { antesDeIniciar });
    await elegirMetodo(h, 'promedio_ponderado');
  });

  it('la nota rebaja el total', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', '1000.00');
    await sacar(h, articuloId, '40');
    const { lineaId } = await facturaEnSaldos(h);

    const cambios = await cambioDe(() => rebajar(h, lineaId, { monto: '112.00', sobre: sobreSaldos(saldoId) }));

    expect(cambios).toEqual([11_200, -6_720, -4_480, 0]);
  });
});

/** El año en curso y el anterior: la nota se registra al iniciar, así que su partida queda en el ejercicio del inicio. */
const ANIO = Number(HOY.slice(0, 4));
const antesDelInicio = (inicio: number) => ({
  fechaEmision: `${inicio - 1}-12-20`,
  fechaRecepcion: `${inicio - 1}-12-20`,
});

describe('sin marca y del sistema anterior', () => {
  beforeAll(async () => {
    const opciones = { inicioDeLaEmpresa: `${ANIO}-01-01` };
    h = await prepararHechosDeInventarios(entorno, 'notasaldootras', opciones);
    await elegirMetodo(h, 'promedio_ponderado');
  });

  it('la nota sin marca de una factura descartada sale sola y abona donde ella cargó', async () => {
    const { saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const { lineaId } = await facturaEnSaldos(h, { marcada: false, extra: antesDelInicio(ANIO) });
    expect(await enLaBandeja(lineaId)).toMatchObject({ pendiente: '100.00', facturaEnSaldos: true });

    const cambios = await cambioDe(() => rebajar(h, lineaId, { monto: '100.00', sobre: sobreSaldos(saldoId) }));

    // La nota es de antes del inicio: no vuelve al gasto ni toca el puente.
    expect([cambios[0], cambios[1]]).toEqual([0, -10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('la del sistema anterior sin marca sale solo pidiéndola, y la marcada se aplica al saldo', async () => {
    const { saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const sinMarca = await notaDelSistemaAnterior(h.e, `${ANIO - 1}-12-10`, { esInventario: false });
    const marcada = await notaDelSistemaAnterior(h.e, `${ANIO - 1}-12-10`);

    expect(await enLaBandeja(sinMarca)).toBeUndefined();
    expect(await enLaBandeja(sinMarca, '?notasSinMarca=true')).toMatchObject({ facturaEnSaldos: true });
    const cambios = await cambioDe(() => rebajar(h, marcada, { monto: '100.00', sobre: sobreSaldos(saldoId) }));

    expect([cambios[0], cambios[1]]).toEqual([10_000, -10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('se rechaza devolver más de lo que queda, pasar de la nota y no decir cuánto de ella', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '10', '1000.00');
    await sacar(h, articuloId, '8');
    const { lineaId } = await facturaEnSaldos(h);
    const codigo = async (datos: { cantidad: string; montoDeLaNota?: string }) =>
      (await pedirDevolucion(h, lineaId, { movimientoId: saldoId, ...datos })).cuerpo.error.codigo;

    expect(await codigo({ cantidad: '3', montoDeLaNota: '50.00' })).toBe('existencia_negativa');
    expect(await codigo({ cantidad: '1', montoDeLaNota: '100.01' })).toBe('linea_sobrerrecibida');
    expect(await codigo({ cantidad: '1' })).toBe('monto_de_la_nota_invalido');
    const rebaja = await pedirRebaja(h, lineaId, { monto: '100.00' });
    expect(rebaja.cuerpo.error.codigo).toBe('aplicacion_de_la_nota_obligatoria');
  });

  it('con la nota aplicada no se corrige ni elimina el saldo ni vuelve la factura; al anularla, sí', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const { lineaId, lineaDeFactura } = await facturaEnSaldos(h);
    const { id } = await rebajar(h, lineaId, { monto: '100.00', sobre: sobreSaldos(saldoId) });
    const datos = datosDeSaldoInicial({ articuloId, bodegaId: h.e.bodegaId }, '100', '900.00');
    const corregir = () => h.propietario.put(`${SALDOS_DE_INVENTARIO}/${saldoId}`, datos);
    const devolverFactura = () => h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaDeFactura}/devolver`, {});

    expect((await corregir()).cuerpo.error.codigo).toBe('saldo_inicial_con_documentos');
    const eliminado = await h.propietario.delete(`${SALDOS_DE_INVENTARIO}/${saldoId}`);
    expect(eliminado.cuerpo.error.codigo).toBe('saldo_inicial_con_documentos');
    expect((await devolverFactura()).cuerpo.error.codigo).toBe('nota_aplicada_al_saldo_inicial');

    expect((await h.propietario.post(`${RUTA_REBAJAS}/${id}/anular`, { motivo: 'Mal' })).estado).toBe(200);
    expect((await corregir()).estado).toBe(200);
    await devolver(h, lineaDeFactura);
  });

  it('el bodeguero solo ve y devuelve los renglones de su bodega', async () => {
    const { saldoId } = await articuloConSaldo(h, '10', '100.00');
    const otraBodega = await crearBodega(h.propietario);
    const { articuloId } = await articuloConSaldo(h, '1', '1.00');
    const ajeno = await cargarSaldoInicial(
      h.propietario,
      datosDeSaldoInicial({ articuloId, bodegaId: otraBodega }, '5', '50.00'),
    );
    const { lineaId } = await facturaEnSaldos(h);
    const bodeguero = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
      ...{ nombres: 'Bodeguero', apellidos: 'Notas' },
      permisos: ['inventarios.recepciones.ver', 'inventarios.recepciones.crear'],
    });
    const usuarioId = (await bodeguero.get('/api/sesion')).cuerpo.usuario.id as string;
    await h.propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [h.e.bodegaId] });

    const { cuerpo } = await bodeguero.get(`${RUTA_POR_RECIBIR}/${lineaId}/saldos-iniciales`);

    const ids = cuerpo.map((renglon: { movimientoId: string }) => renglon.movimientoId);
    expect(ids).toContain(saldoId);
    expect(ids).not.toContain(ajeno.id);
    expect(cuerpo[0].costo).toBeNull();
    const respuesta = await bodeguero.post('/api/inventarios/devoluciones-a-proveedor', {
      ...{ fecha: HOY, lineaId, montoDeLaNota: '10.00' },
      renglones: [{ movimientoDeEntradaId: ajeno.id, cantidad: '1' }],
    });
    expect(respuesta.estado).toBe(404);
  });
});

describe('la nota quedó en la contabilidad del año anterior', () => {
  beforeAll(async () => {
    const opciones = { inicioDeLaEmpresa: `${ANIO - 1}-01-01` };
    h = await prepararHechosDeInventarios(entorno, 'notasaldoanioanterior', opciones);
    await elegirMetodo(h, 'promedio_ponderado');
  });

  it('la rebaja de este año espera el enlace de ajustes de ejercicios anteriores y no se pierde', async () => {
    const { saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const { lineaId } = await facturaEnSaldos(h, { marcada: false, extra: antesDelInicio(ANIO - 1) });

    await rebajar(h, lineaId, { monto: '100.00', sobre: sobreSaldos(saldoId) });
    const pendientes = await h.hechosConError();
    const datos = { codigo: '8', nombre: 'Ajustes', rubro: 'resultados_acumulados' as const };
    const ajustes = await crearCuentaDeDetalle(h.propietario, datos);
    const enlace = await enlazar(h.propietario, 'ajustes_de_ejercicios_anteriores', { cuentaId: ajustes });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
    const reproceso = await h.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBeLessThan(300);

    expect(pendientes).toEqual([{ nombre: 'inventarios.costo_ajustado', error_codigo: 'falta_enlace' }]);
    expect(await h.hechosConError()).toEqual([]);
    expect(await saldoDeLaCuenta(ajustes)).toBe(10_000);
  });
});
