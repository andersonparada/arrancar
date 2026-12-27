/**
 * CT-ORI-r1, fila por fila: retiro, faltante, sobrante, devolución al proveedor, flete y traslado, anotados en
 * enero y anulados en marzo. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { exigir } from './soporte/apertura-de-inventarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste, salidaEspecial } from './soporte/escenario-de-ajustes.js';
import type { EscenarioDeHechosDeInventarios } from './soporte/escenario-de-hechos-de-inventarios.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_DEVOLUCIONES,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { crearArticulo, crearBodega, salida } from './soporte/escenario-de-kardex.js';
import { trasladar } from './soporte/escenario-de-traslados.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { anularEnMarzo, conLoDeEnero, entradaDeEnero } from './soporte/lo-recogido-de-inventarios.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let aprobador: ClienteApi;
const ids = {} as Record<'retiro' | 'faltante' | 'sobrante' | 'devolucion' | 'flete' | 'traslado', string>;

const CUENTAS = ['inventario', 'puente', 'apertura'] as const;

/** Lo que anular ese registro cambia en inventario, puente y transitoria. */
const alAnular = (registro: string, quien?: ClienteApi) =>
  h.cambios([...CUENTAS], () => anularEnMarzo(h, registro, quien));

async function ajusteDeEnero(e: EscenarioDeRecepciones, cantidad: string): Promise<string> {
  const lineas = [{ articuloId: e.articuloId, cantidad }];
  const datos = { bodegaId: e.bodegaId, fecha: '2026-01-15', lineas };
  const ajuste = exigir(await registrarAjuste(e.cuenta.propietario, datos));
  aprobador ??= await crearUsuarioConPermisos(entorno, e.cuenta, {
    ...{ nombres: 'Quien aprueba', apellidos: 'Ajustes' },
    permisos: [
      'inventarios.ajustes.ver',
      'inventarios.ajustes.aprobar',
      'inventarios.ajustes.anular',
      'inventarios.bodegas.ver-todas',
    ],
  });
  exigir(await aprobarAjuste(aprobador, ajuste.id));
  return ajuste.id;
}

/** Una compra de enero recibida en bodega, a Q100 la unidad: su factura y su movimiento de entrada. */
async function compraDeEnero(e: EscenarioDeRecepciones, cantidad: number, articuloId = e.articuloId) {
  const neto = cantidad * 100;
  const fechas = { fechaEmision: '2026-01-08', fechaRecepcion: '2026-01-08' };
  const lineas = [lineaDeInventario(e, (neto * 1.12).toFixed(2))];
  const { documentoId, lineaIds } = await registrarDocumento(e, { ...fechas, numero: `C-${cantidad}`, lineas });
  const datos = { cantidad: String(cantidad), monto: neto.toFixed(2), articuloId };
  const renglon = renglonDeRecepcion(e, lineaIds[0]!, datos);
  const recibido = exigir(await recibir(e, [renglon], { fecha: '2026-01-09' }));
  return { documentoId, movimientoDeEntradaId: recibido.documentos[0].renglones[0].movimientoId as string };
}

/** Compra 10 unidades y devuelve 5 al proveedor con su nota de crédito. */
async function devolucionDeEnero(e: EscenarioDeRecepciones): Promise<string> {
  const { documentoId, movimientoDeEntradaId } = await compraDeEnero(e, 10);
  const nota = await registrarDocumento(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: documentoId },
    ...{ fechaEmision: '2026-01-24', fechaRecepcion: '2026-01-24', lineas: [lineaDeInventario(e, '560.00')] },
  });
  const devuelta = await e.cuenta.propietario.post(RUTA_DEVOLUCIONES, {
    ...{ fecha: '2026-01-25', lineaId: nota.lineaIds[0] },
    renglones: [{ movimientoDeEntradaId, cantidad: '5' }],
  });
  return exigir(devuelta).id;
}

/** Q400 de flete sobre una compra de la que ya salió la cuarta parte. */
async function fleteDeEnero(e: EscenarioDeRecepciones): Promise<string> {
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias);
  const { movimientoDeEntradaId } = await compraDeEnero(e, 100, articuloId);
  const sacado = [{ articuloId, cantidad: '25' }];
  exigir(await salida(e.cuenta.propietario, e, { bodegaId: e.bodegaId, fecha: '2026-01-12', renglones: sacado }));
  const flete = await e.cuenta.propietario.post(RUTA_COSTOS_ADICIONALES, {
    ...{ fecha: '2026-01-18', lineaId: null, soporte: 'DUCA 26-0000123', monto: '400.00', base: 'valor' },
    entradas: [{ movimientoDeEntradaId, parte: null }],
  });
  return exigir(flete).id;
}

beforeAll(async () => {
  h = await conLoDeEnero(entorno, 'movimientosrecogidos', {
    enero: async (e) => {
      await entradaDeEnero(e, { cantidad: '100', costoTotal: '10000.00', dia: '02' });
      const retiro = { bodegaId: e.bodegaId, fecha: '2026-01-10', articuloId: e.articuloId, cantidad: '5' };
      ids.retiro = exigir(await salidaEspecial(e.cuenta.propietario, retiro)).id;
      ids.faltante = await ajusteDeEnero(e, '-3');
      ids.sobrante = await ajusteDeEnero(e, '2');
      ids.devolucion = await devolucionDeEnero(e);
      ids.flete = await fleteDeEnero(e);
      const destino = await crearBodega(e.cuenta.propietario);
      const renglones = [{ articuloId: e.articuloId, cantidad: '4' }];
      const datos = { origen: e.bodegaId, destino, fecha: '2026-01-28', renglones };
      ids.traslado = exigir(await trasladar(e.cuenta.propietario, datos)).id;
    },
  });
});

describe('anular lo de Inventarios que recogió la apertura', () => {
  it('un retiro del dueño y un faltante vuelven al inventario contra la transitoria', async () => {
    expect(await alAnular(`salidas-especiales/${ids.retiro}`)).toEqual([50_000, 0, -50_000]);
    expect(await alAnular(`ajustes/${ids.faltante}`, aprobador)).toEqual([30_000, 0, -30_000]);
  });

  it('un sobrante sale del inventario contra la transitoria', async () => {
    expect(await alAnular(`ajustes/${ids.sobrante}`, aprobador)).toEqual([-20_000, 0, 20_000]);
  });

  it('una devolución al proveedor vuelve al inventario contra la puente', async () => {
    expect(await alAnular(`devoluciones-a-proveedor/${ids.devolucion}`)).toEqual([50_000, -50_000, 0]);
  });

  it('un traslado no llevó partida y anularlo tampoco la lleva', async () => {
    expect(await alAnular(`traslados/${ids.traslado}`)).toEqual([0, 0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('un flete: lo de bodega sale del inventario y lo ya consumido va a la transitoria', async () => {
    expect(await alAnular(`costos-adicionales/${ids.flete}`)).toEqual([-30_000, 40_000, -10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
