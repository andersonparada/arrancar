/**
 * Inventarios llega a Contabilidad (CT-INV-a) con la base real: la compra marcada va al puente, la recepción la pasa al
 * inventario, las salidas y faltantes lo bajan, anular deshace, la marca reclasifica, el tipo del artículo queda fijo y
 * la cuadratura del mes coincide con el kardex.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hallazgosDeLaCuenta, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type Cuentas,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { entrada, salida } from './soporte/escenario-de-kardex.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { datosDeArticulo } from './inventarios.soporte.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let e: EscenarioDeRecepciones;
let propietario: ClienteApi;
let aprobador: ClienteApi;
let cuentas: Cuentas;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinventarios');
  ({ e, propietario, cuentas } = h);
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Aprueba ajustes',
    apellidos: 'Contables',
    permisos: [
      'inventarios.ajustes.ver',
      'inventarios.ajustes.aprobar',
      'inventarios.bodegas.ver-todas',
      'inventarios.costos.ver',
    ],
  });
});

const saldos = async () => ({
  inventario: await h.saldo('inventario'),
  puente: await h.saldo('puente'),
  gasto: await h.saldo('gasto'),
});

const hechosConError = () => h.hechosConError();
const enlace = (rol: string, cuentaId: string) => enlazar(propietario, rol, { cuentaId });

const comprar = () => registrarDocumento(e, { lineas: [lineaDeInventario(e)] });

describe('de la compra a la salida', () => {
  let salidaId = '';

  it('la compra marcada va al puente y no al gasto, y recibirla la pasa al inventario', async () => {
    const { lineaIds } = await comprar();
    expect(await saldos()).toEqual({ inventario: 0, puente: 100_000, gasto: 0 });

    const recibida = await recibir(e, [renglonDeRecepcion(e, lineaIds[0]!, { cantidad: '100', monto: '1000.00' })]);

    expect(recibida.estado, JSON.stringify(recibida.cuerpo)).toBe(201);
    expect(await saldos()).toEqual({ inventario: 100_000, puente: 0, gasto: 0 });
    expect(await hechosConError()).toEqual([]);
  });

  it('la salida a gasto baja el inventario y anularla lo devuelve', async () => {
    const renglones = [{ articuloId: e.articuloId, cantidad: '40' }];
    const salio = await salida(propietario, e, { bodegaId: e.bodegaId, fecha: HOY, renglones });
    expect(salio.estado, JSON.stringify(salio.cuerpo)).toBe(201);
    salidaId = salio.cuerpo.id;
    expect(await saldos()).toEqual({ inventario: 60_000, puente: 0, gasto: 40_000 });

    const anulada = await propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Error' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(await saldos()).toEqual({ inventario: 100_000, puente: 0, gasto: 0 });
  });

  it('el faltante sin soporte va a no deducible aunque los faltantes tengan cuenta general', async () => {
    const registrado = await registrarAjuste(propietario, {
      ...{ bodegaId: e.bodegaId, fecha: HOY, lineas: [{ articuloId: e.articuloId, cantidad: '-10' }] },
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);

    const aprobado = await aprobarAjuste(aprobador, registrado.cuerpo.id);

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBeLessThan(300);
    expect(await saldoDeLaCuenta(cuentas.noDeducible)).toBe(10_000);
    expect(await saldoDeLaCuenta(cuentas.faltantes)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.inventario)).toBe(90_000);
  });

  it('la cuadratura del mes coincide con el kardex', async () => {
    expect(await hallazgosDeLaCuenta(propietario, '1.1 Inventario')).toEqual([]);
    expect(await hallazgosDeLaCuenta(propietario, '1.2 Compras')).toEqual([]);
  });
});

describe('reglas de control', () => {
  it('anular la compra después de quitar y devolver la marca no deja ningún saldo', async () => {
    const cambio = await h.cambios(['inventario', 'puente', 'gasto', 'iva', 'proveedores'], async () => {
      const { documentoId, lineaIds } = await comprar();
      await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/descartar`, { motivo: 'Era gasto' });
      await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/devolver`, {});
      const anulada = await propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
        causa: 'error_de_captura',
        motivo: 'No era de la empresa',
      });
      expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    });

    expect(cambio).toEqual([0, 0, 0, 0, 0]);
  });

  it('con existencias no se cambia el tipo de inventario del artículo', async () => {
    const datos = datosDeArticulo(e.referencias, { tipoDeInventario: 'suministros' });

    const respuesta = await propietario.put(`/api/inventarios/articulos/${e.articuloId}`, datos);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(409);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_inventario_fijo');
  });

  it('quitar la marca reclasifica al gasto una vez y devolverla vuelve al puente', async () => {
    const { lineaIds } = await comprar();

    await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/descartar`, { motivo: 'Era gasto' });
    expect(await saldos()).toMatchObject({ puente: 0, gasto: 100_000 });
    await propietario.post(`${RUTA_POR_RECIBIR}/${lineaIds[0]}/devolver`, {});

    expect(await saldos()).toMatchObject({ puente: 100_000, gasto: 0 });
    expect(await hechosConError()).toEqual([]);
  });

  it('sin su enlace, la producción propia queda con error visible y no toca el inventario', async () => {
    const antes = await saldoDeLaCuenta(cuentas.inventario);
    const renglones = [{ articuloId: e.articuloId, cantidad: '5', costoTotal: '50.00' }];

    const respuesta = await entrada(propietario, { bodegaId: e.bodegaId, fecha: HOY, renglones });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await hechosConError()).toEqual([
      { nombre: 'inventarios.entrada_registrada', error_codigo: 'falta_enlace' },
    ]);
    expect(await saldoDeLaCuenta(cuentas.inventario)).toBe(antes);
  });

  it('las cuentas de otro rubro y las causas sin llave se rechazan', async () => {
    expect((await enlace('inventario', cuentas.gasto)).estado).toBe(400);
    expect((await enlace('costo_de_ventas', cuentas.inventario)).estado).toBe(400);
    expect((await enlace('entradas_sin_compra', cuentas.costo)).estado).toBe(400);
    expect((await enlace('costo_de_ventas', cuentas.costo)).estado).toBe(200);
  });
});
