/**
 * CU-10: los reportes que leen Inventarios y Ventas y cobros por el lote del ciclo (balance de producción, salidas sin
 * documento, ventas de control sin regularizar y rentabilidad), con una venta real de lo cosechado.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { MODULOS_DE_CULTIVOS, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada, salida } from './soporte/escenario-de-kardex.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let ventas: EscenarioDeVentas;
let propietario: ClienteApi;
let operador: Operador;
let loteId = '';
let maizId = '';
let ventaId = '';

/** El escenario de siembras sobre la cuenta de ventas: una localidad, un tipo de parcela y los cultivos de siempre. */
async function escenarioDeSiembras(): Promise<EscenarioDeSiembras> {
  const { cuenta } = ventas;
  const crear = async (cuerpo: Record<string, unknown>) =>
    (await propietario.post('/api/cultivos/cultivos', { activo: true, ...cuerpo })).cuerpo.id as string;
  return {
    cuenta,
    localidadId: await crearLocalidadDePrueba(propietario, 'LOT-1'),
    tipoId: await tipoDeParcelaDePrueba(propietario),
    anualId: await crear({ nombre: 'Maíz', clase: 'anual', diasDeCiclo: 120 }),
    permanenteId: await crear({
      nombre: 'Café',
      clase: 'permanente',
      tratamientoDeSiembra: 'plantacion',
      mesesDeFormacion: 30,
    }),
  };
}

/** Un ciclo con Q20.00 de insumos y 50 de maíz cosechados el 20 de septiembre a un lote del ciclo. */
async function cosecharUnCiclo(e: EscenarioDeSiembras): Promise<void> {
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  maizId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'PL-1', uso: 'cultivo_anual' });
  const ciclo = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: 'LOT-CIC' }));
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const cicloId = ciclo.cuerpo.id as string;
  await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: rubro.cuerpo.id },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-20', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  loteId = cosecha.cuerpo.renglones[0].loteId as string;
  await venderDelLote(bodegaId);
  const gasto = await salida(
    propietario,
    { referencias },
    { bodegaId, fecha: '2026-10-10', renglones: [{ articuloId: maizId, cantidad: '5', loteId }] },
  );
  expect(gasto.estado, JSON.stringify(gasto.cuerpo)).toBe(201);
}

/** Una venta de control de Q50.00 a la que se le descargan 20 unidades del lote (el producto de venta es un servicio). */
async function venderDelLote(bodegaId: string): Promise<void> {
  const venta = await ventas.vendedor.post(VENTAS, ventaDe(ventas));
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  ventaId = venta.cuerpo.id as string;
  const salidaPorVenta = await mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: ventaId },
    ...{ bodegaId, fecha: '2026-10-05' },
    renglones: [{ articuloId: maizId, cantidad: '20', loteId }],
  });
  await comoPropietario('update cuentas_por_cobrar.ventas set documento_de_inventario_id = $1 where id = $2', [
    salidaPorVenta.documentoId,
    ventaId,
  ]);
  await comoPropietario('update cuentas_por_cobrar.lineas_de_venta set articulo_id = $1 where venta_id = $2', [
    maizId,
    ventaId,
  ]);
}

beforeAll(async () => {
  ventas = await prepararVentas(entorno, 'Reportes de lotes', [...MODULOS_DE_CULTIVOS, 'cuentas-por-cobrar']);
  propietario = ventas.cuenta.propietario;
  operador = await operadorDeLaCuenta(ventas.cuenta);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: ventas.cuenta.empresaId });
  await cosecharUnCiclo(await escenarioDeSiembras());
});

const reporte = (clave: string) => leerReporte(clave, propietario);

describe('reportes por el lote del ciclo', () => {
  it('el balance de producción cuadra: cosechado, vendido, otras salidas y existencia, sin diferencia', async () => {
    const balance = await reporte('balance-de-produccion');

    expect(balance.filas).toEqual([
      expect.objectContaining({
        ciclo: 'LOT-CIC',
        cosechado: '50.0000',
        vendido: '20.0000',
        consumido: '0.0000',
        aProduccion: '0.0000',
        otrasSalidas: '5.0000',
        existencia: '25.0000',
        diferencia: '0.0000',
      }),
    ]);
  });

  it('las salidas sin documento traen el gasto del lote, no la venta', async () => {
    const salidas = await reporte('salidas-de-cosecha-sin-documento');

    expect(salidas.filas).toEqual([
      expect.objectContaining({ ciclo: 'LOT-CIC', clase: 'salida_por_consumo', motivo: 'gasto', cantidad: '5.0000' }),
    ]);
  });

  it('la venta de control del producto cosechado sigue sin regularizar', async () => {
    const salidas = await reporte('salidas-de-cosecha-sin-documento');

    const [fila] = salidas.secciones.find((s) => s.clave === 'ventas-de-control')!.filas;
    expect(fila).toMatchObject({ total: '50.00' });
  });

  it('la rentabilidad toma lo vendido del lote: ingreso de la línea, costo de lo que salió y existencia al precio de referencia', async () => {
    const rentabilidad = await reporte('rentabilidad');

    expect(rentabilidad.filas).toEqual([
      expect.objectContaining({
        ciclo: 'LOT-CIC',
        ingresos: '50.00',
        costoVendido: '8.00',
        margen: '42.00',
        existenciaEstimada: '62.50',
        deterioro: '0.00',
      }),
    ]);
    expect(rentabilidad.totales).toMatchObject({ ingresos: '50.00', margen: '42.00' });
    expect(rentabilidad.notas.join(' ')).not.toContain('Solo incluye');
  });
});
