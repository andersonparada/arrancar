/**
 * Lo demás que Inventarios asienta (CT-INV-a), de punta a punta con la base real: devolución a proveedor con nota y
 * residuo, saldo inicial, deterioro, salida a obra, salida que ordena Ganadería, venta en espera y los enlaces que se
 * rechazan.
 */
import { darPorArmadaLaApertura } from './soporte/contabilidad-de-modulos.js';
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { primerDiaDelMes, sumarMeses, ultimoDiaDelMes } from '../modulos/inventarios/dominio/cierre/meses.js';
import { AVISO_DE_NOTA_SIN_MARCA } from '../modulos/inventarios/dominio/linea-de-compra.js';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, salida } from './soporte/escenario-de-kardex.js';
import { comprar, devolver, nota } from './soporte/escenario-de-notas.js';
import { datosDeSaldoInicial, METODO, SALDOS_DE_INVENTARIO } from './soporte/escenario-de-saldos-de-inventario.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvdocs', { modulosExtra: ['activos-fijos'] });
  expect((await h.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
});

const articuloNuevo = () => crearArticulo(h.propietario, h.e.referencias);
const sacar = (articuloId: string, cantidad: string, fecha = HOY) =>
  salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha, renglones: [{ articuloId, cantidad }] });

/** Un artículo con 10 unidades que costaron Q1,000.00, ya recibidas. */
async function articuloConCompra(dias = 10) {
  const articuloId = await articuloNuevo();
  const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 1000, dias });
  return { articuloId, ...compra };
}

describe('devolución a proveedor con nota de crédito y residuo', () => {
  it('la nota sin marca avisa; el residuo va a costo de ventas y el puente queda en cero', async () => {
    let avisos: string[] = [];

    const cambio = await h.cambios(['inventario', 'puente', 'gasto', 'costo'], async () => {
      const primera = await articuloConCompra(20);
      await comprar(h.e, primera.articuloId, { cantidad: '10', costo: 2000, dias: 15 });
      await sacar(primera.articuloId, '10', haceDias(7));
      const { lineaIds } = await nota(h.e, primera.documentoId, 1000);
      const devuelta = await devolver(h.e, { lineaId: lineaIds[0]!, entradaId: primera.entradaId, cantidad: '10' });
      expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
      avisos = devuelta.cuerpo.avisos;
    });

    expect(cambio).toEqual([0, 0, 150_000, 50_000]);
    expect(avisos).toContain(AVISO_DE_NOTA_SIN_MARCA);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('saldo inicial', () => {
  it('registrado, corregido y eliminado va contra la apertura por regularizar, nunca a resultados', async () => {
    // La apertura ya armada: lo que se registra después lleva su partida.
    await darPorArmadaLaApertura(h.e.cuenta);
    const articuloId = await articuloNuevo();
    const datos = (costo: string) => datosDeSaldoInicial({ articuloId, bodegaId: h.e.bodegaId }, '10', costo);
    const cuentas = ['inventario', 'apertura', 'costo'] as const;
    let saldoId = '';

    const alta = await h.cambios([...cuentas], async () => {
      const respuesta = await h.propietario.post(SALDOS_DE_INVENTARIO, datos('200.00'));
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      saldoId = respuesta.cuerpo.id;
    });
    const correccion = await h.cambios([...cuentas], () =>
      h.propietario.put(`${SALDOS_DE_INVENTARIO}/${saldoId}`, datos('300.00')),
    );
    const nuevo = (await h.propietario.get(SALDOS_DE_INVENTARIO)).cuerpo.saldos.find(
      (s: { articuloId: string }) => s.articuloId === articuloId,
    );
    const baja = await h.cambios([...cuentas], () => h.propietario.delete(`${SALDOS_DE_INVENTARIO}/${nuevo.id}`));

    expect([alta, correccion, baja]).toEqual([
      [20_000, -20_000, 0],
      [10_000, -10_000, 0],
      [-30_000, 30_000, 0],
    ]);
    await darPorArmadaLaApertura(h.e.cuenta, false);
  });
});

describe('deterioro', () => {
  it('va a su gasto contra la estimación y anularlo lo deshace', async () => {
    const { articuloId } = await articuloConCompra(45);
    const finDelMesAnterior = ultimoDiaDelMes(sumarMeses(primerDiaDelMes(HOY), -1));
    let deterioroId = '';

    const registrado = await h.cambios(['deterioro', 'estimacion'], async () => {
      const respuesta = await h.propietario.post('/api/inventarios/deterioros', {
        ...{ articuloId, fecha: finDelMesAnterior, cantidadEvaluada: '10', valorNetoRealizableUnitario: '80.000000' },
        ...{ monto: null, clase: null, motivo: 'Producto dañado' },
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      deterioroId = respuesta.cuerpo.id;
    });
    const anulado = await h.cambios(['deterioro', 'estimacion'], () =>
      h.propietario.post(`/api/inventarios/deterioros/${deterioroId}/anular`, { motivo: 'Error' }),
    );

    expect([registrado, anulado]).toEqual([
      [20_000, -20_000],
      [-20_000, 20_000],
    ]);
  });
});

describe('salida a obra de un activo fijo', () => {
  it('carga las obras en proceso una sola vez (no la repite Activos fijos) y devolverla las baja', async () => {
    const { articuloId } = await articuloConCompra();
    const claseId = await claseDe(h.e.cuenta, 'Vehículos');
    const activo = await h.propietario.post('/api/activos-fijos/activos', datosDeActivo(claseId));
    expect(activo.estado, JSON.stringify(activo.cuerpo)).toBe(201);
    let movimientoId = '';

    const salio = await h.cambios(['construcciones', 'inventario', 'gasto'], async () => {
      const respuesta = await h.propietario.post('/api/inventarios/salidas', {
        ...{ fecha: HOY, bodegaId: h.e.bodegaId, destino: 'obra_de_activo_fijo', activoFijoId: activo.cuerpo.id },
        ...{ conceptoDeGastoId: null, localidadId: null, departamentoId: null, observaciones: null },
        ...{ usoDeLaObra: 'material_de_obra', entregadoA: 'Pedro' },
        renglones: [{ articuloId, cantidad: '4', loteId: null, unidadId: null, costoTotal: null }],
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      movimientoId = respuesta.cuerpo.renglones[0].movimientoId;
    });
    const volvio = await h.cambios(['construcciones', 'inventario', 'gasto'], () =>
      h.propietario.post('/api/inventarios/devoluciones-de-obra', {
        ...{ fecha: HOY, observaciones: null },
        renglones: [{ movimientoDeSalidaId: movimientoId, cantidad: '4' }],
      }),
    );

    expect([salio, volvio]).toEqual([
      [40_000, -40_000, 0],
      [-40_000, 40_000, 0],
    ]);
  });
});

describe('salida que ordena Ganadería y venta que ordena Cuentas por cobrar', () => {
  it('la salida para Ganadería la asienta Inventarios y su anulación deja el gasto en cero', async () => {
    const { articuloId } = await articuloConCompra();
    const operador = await operadorDeLaCuenta(h.e.cuenta);
    const origen = { modulo: 'ganaderia', documentoId: crypto.randomUUID() };

    const salio = await h.cambios(['gasto', 'inventario'], () =>
      mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
        ...{ origen, bodegaId: h.e.bodegaId, fecha: HOY },
        conceptoDeGastoId: h.e.referencias.conceptoDeGastoId,
        renglones: [{ articuloId, cantidad: '4' }],
      }),
    );
    const anulada = await h.cambios(['gasto', 'inventario'], () =>
      mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
        ...{ origen, clase: 'salida_por_consumo', motivo: 'Se anuló la aplicación' },
      }),
    );

    expect([salio, anulada]).toEqual([
      [40_000, -40_000],
      [-40_000, 40_000],
    ]);
  });

  it('la venta queda en espera, visible en el cierre del mes', async () => {
    const { articuloId } = await articuloConCompra();
    const operador = await operadorDeLaCuenta(h.e.cuenta);

    const cambio = await h.cambios(['costo', 'inventario'], () =>
      mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
        origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
        ...{ bodegaId: h.e.bodegaId, fecha: HOY, renglones: [{ articuloId, cantidad: '4' }] },
      }),
    );

    expect(cambio).toEqual([0, 0]);
    expect(await h.hechosConError()).toEqual([
      { nombre: 'inventarios.salida_por_venta', error_codigo: 'regla_de_venta_pendiente' },
    ]);
    const revision = await revisar(h.propietario, Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
    expect(JSON.stringify(revision.hallazgos)).toContain('hechos');
  });
});

describe('enlaces que nunca pueden ir a un ingreso', () => {
  const RUTA = '/api/contabilidad/enlaces';

  it.each(['aporte', 'existencia_inicial'])('la entrada por %s, ni a mano ni por Excel', async (llave) => {
    const aMano = await enlazar(h.propietario, 'entradas_sin_compra', { llave, cuentaId: h.cuentas.ingresos });
    const causa = llave === 'aporte' ? 'Aporte' : 'Existencia inicial';
    const contenido = await libroConFilas(h.propietario, RUTA, [
      { Rol: 'Entradas de inventario sin compra', Llave: causa, Cuenta: '6.6' },
    ]);
    const porExcel = await importarExcel(h.propietario, RUTA, { contenido, ensayo: false });

    expect(aMano.estado, JSON.stringify(aMano.cuerpo)).toBe(400);
    expect(JSON.stringify(porExcel.cuerpo)).toContain('no admite una cuenta de ingresos');
  });
});
