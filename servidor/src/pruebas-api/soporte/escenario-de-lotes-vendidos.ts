import { expect } from 'vitest';
import '../../modulos/core/contratos/inventarios.contratos.js';
import type { Operador } from '../../modulos/core/compartido/aplicacion/operador.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { MODULOS_DE_CULTIVOS, crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import type { ReferenciasDeArticulo } from '../inventarios.soporte.js';
import { prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from '../ventas-y-cobros.soporte.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { usarEntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './escenario-de-ciclos.js';
import { crearBodega, entrada } from './escenario-de-kardex.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './escenario-de-parcelas.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';

type Entorno = ReturnType<typeof usarEntornoApi>;

/**
 * Una cuenta con Ventas y cobros y Cultivos: un ciclo de maíz en dos parcelas (media manzana cada una) con Q20.00 de
 * insumos, 50 de maíz cosechados el 20 de septiembre de la parcela `PL-1` a un lote, una venta de control de Q50.00 por
 * 20 de ese lote (5 salieron a gasto) y una segunda aplicación directa a `PL-2`.
 */
export interface EscenarioDeLotes {
  ventas: EscenarioDeVentas;
  propietario: ClienteApi;
  operador: Operador;
  siembras: EscenarioDeSiembras;
  referencias: ReferenciasDeArticulo;
  bodegaId: string;
  cicloId: string;
  parcelas: { primera: string; segunda: string };
  maizId: string;
  insumoId: string;
  rubroId: string;
  loteId: string;
  ventaId: string;
  /** La salida por venta de Inventarios: su documento y el movimiento de cada línea. */
  salida: { documentoId: string; movimientoId: string };
}

/** El escenario de siembras sobre la cuenta de ventas: una localidad, un tipo de parcela y los cultivos de siempre. */
export async function escenarioDeSiembras(ventas: EscenarioDeVentas): Promise<EscenarioDeSiembras> {
  const { cuenta } = ventas;
  const propietario = cuenta.propietario;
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

/** Una venta de control de Q50.00 a la que se le descargan 20 unidades del lote (el producto de venta es un servicio). */
async function venderDelLote(base: Pick<EscenarioDeLotes, 'ventas' | 'operador' | 'bodegaId' | 'maizId' | 'loteId'>) {
  const { ventas, operador, bodegaId, maizId, loteId } = base;
  const venta = await ventas.vendedor.post(VENTAS, ventaDe(ventas));
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const ventaId = venta.cuerpo.id as string;
  const salida = await mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: ventaId },
    ...{ bodegaId, fecha: '2026-10-05' },
    renglones: [{ articuloId: maizId, cantidad: '20', loteId }],
  });
  await comoPropietario('update cuentas_por_cobrar.ventas set documento_de_inventario_id = $1 where id = $2', [
    salida.documentoId,
    ventaId,
  ]);
  await comoPropietario(
    'update cuentas_por_cobrar.lineas_de_venta set articulo_id = $1, documento_de_inventario_id = $2 where venta_id = $3',
    [maizId, salida.documentoId, ventaId],
  );
  return { ventaId, salida: { documentoId: salida.documentoId, movimientoId: salida.porLinea[0]!.movimientoId } };
}

/** Arma la cuenta y el ciclo con lo cosechado y vendido; `nombre` distingue la cuenta de cada archivo de pruebas. */
export async function armarEscenarioDeLotes(entorno: Entorno, nombre: string): Promise<EscenarioDeLotes> {
  const ventas = await prepararVentas(entorno, nombre, [...MODULOS_DE_CULTIVOS, 'cuentas-por-cobrar']);
  const propietario = ventas.cuenta.propietario;
  const operador = await operadorDeLaCuenta(ventas.cuenta);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: ventas.cuenta.empresaId });
  const siembras = await escenarioDeSiembras(ventas);
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(ventas.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const maizId = await crearArticuloDe(ventas.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${siembras.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const primera = await crearParcelaSembrable(siembras, { codigo: 'PL-1', uso: 'cultivo_anual' });
  const segunda = await crearParcelaSembrable(siembras, { codigo: 'PL-2', uso: 'cultivo_anual' });
  const ciclo = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(siembras, primera, {
      codigo: 'LOT-CIC',
      parcelas: [
        { parcelaId: primera, cantidad: '0.5', unidad: 'manzana' },
        { parcelaId: segunda, cantidad: '0.5', unidad: 'manzana' },
      ],
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const cicloId = ciclo.cuerpo.id as string;
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const aplicar = async (cuerpo: Record<string, unknown>) =>
    propietario.post('/api/cultivos/aplicaciones', {
      ...{ cicloId, bodegaId, rubroId: rubro.cuerpo.id },
      renglones: [{ articuloId: insumoId, cantidad: '10' }],
      ...cuerpo,
    });
  expect((await aplicar({ fecha: '2026-05-10' })).estado).toBe(201);
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-20', bodegaId, parcelaId: primera },
    renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  const loteId = cosecha.cuerpo.renglones[0].loteId as string;
  const vendida = await venderDelLote({ ventas, operador, bodegaId, maizId, loteId });
  return {
    ventas,
    propietario,
    operador,
    siembras,
    referencias,
    bodegaId,
    cicloId,
    maizId,
    insumoId,
    rubroId: rubro.cuerpo.id as string,
    loteId,
    parcelas: { primera, segunda },
    ...vendida,
  };
}
