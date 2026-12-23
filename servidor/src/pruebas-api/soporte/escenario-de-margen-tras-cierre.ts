/**
 * Ciclos con costos exactos para leer el margen tras el cierre: el insumo cuesta Q1.00 por unidad, así que lo aplicado es
 * el costo en quetzales; cada caso tiene su cultivo y sus artículos, para que el promedio no mezcle unos con otros.
 */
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
import { crearBodega, entrada, salida } from './escenario-de-kardex.js';
import { escenarioDeSiembras } from './escenario-de-lotes-vendidos.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';
import type { ReporteLeido } from './escenario-de-reportes-de-cultivos.js';

type Entorno = ReturnType<typeof usarEntornoApi>;

export interface EscenarioDeMargen {
  ventas: EscenarioDeVentas;
  propietario: ClienteApi;
  operador: Operador;
  siembras: EscenarioDeSiembras;
  referencias: ReferenciasDeArticulo;
  bodegaId: string;
  insumoId: string;
  rubroId: string;
}

export interface Producto {
  papel: 'principal' | 'coproducto';
  precio: string;
}

export interface CasoDeMargen {
  cicloId: string;
  codigo: string;
  cultivoId: string;
  parcelas: string[];
  articulos: string[];
}

let contador = 0;

const exigir = <T extends { estado: number; cuerpo: unknown }>(respuesta: T, estado = 201): T => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta;
};

export async function armarEscenarioDeMargen(
  entorno: Entorno,
  nombre: string,
  metodo?: 'peps',
): Promise<EscenarioDeMargen> {
  const ventas = await prepararVentas(entorno, nombre, [...MODULOS_DE_CULTIVOS, 'cuentas-por-cobrar']);
  const { propietario, empresaId } = ventas.cuenta;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  exigir(
    await entorno.soporte.put('/api/configuracion/cultivos.cosecha.costo_provisional', {
      nivel: 'empresa',
      valor: 'acumulado',
    }),
    204,
  );
  if (metodo) exigir(await propietario.post('/api/inventarios/metodo-de-costeo', { metodo }), 200);
  const siembras = await escenarioDeSiembras(ventas);
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(ventas.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  exigir(
    await entrada(propietario, {
      ...{ bodegaId, fecha: '2026-03-01' },
      renglones: [{ articuloId: insumoId, cantidad: '100000', costoTotal: '100000.00' }],
    }),
  );
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const operador = await operadorDeLaCuenta(ventas.cuenta);
  return {
    ...{ ventas, propietario, operador, siembras, referencias, bodegaId, insumoId },
    rubroId: rubro.cuerpo.id as string,
  };
}

/** Un cultivo con sus artículos (principal y, si se pide, coproducto) y un ciclo en `parcelas` parcelas iguales. */
export async function nuevoCaso(
  x: EscenarioDeMargen,
  productos: Producto[] = [{ papel: 'principal', precio: '100.00' }],
  cuantasParcelas = 1,
): Promise<CasoDeMargen> {
  const codigo = `MC-${(contador += 1)}`;
  const cultivo = await x.propietario.post('/api/cultivos/cultivos', {
    ...{ nombre: `Cultivo ${codigo}`, clase: 'anual', diasDeCiclo: 120, activo: true },
  });
  const cultivoId = exigir(cultivo).cuerpo.id as string;
  const articulos: string[] = [];
  for (const _ of productos)
    articulos.push(
      await crearArticuloDe(x.ventas.cuenta, x.referencias, {
        ...{ tipoDeInventario: 'producto_terminado', manejaLotes: true },
      }),
    );
  exigir(
    await x.propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, {
      productos: productos.map((p, i) => ({
        ...{ articuloId: articulos[i], papel: p.papel, cuentaEnProduccion: true, precioDeReferencia: p.precio },
      })),
    }),
    200,
  );
  return crearCiclo(x, { codigo, cultivoId, articulos }, cuantasParcelas);
}

/** Otro ciclo del mismo cultivo (los mismos artículos). */
export const otroCiclo = (x: EscenarioDeMargen, caso: CasoDeMargen): Promise<CasoDeMargen> =>
  crearCiclo(x, { ...caso, codigo: `MC-${(contador += 1)}` }, 1);

async function crearCiclo(
  x: EscenarioDeMargen,
  datos: Pick<CasoDeMargen, 'codigo' | 'cultivoId' | 'articulos'>,
  cuantas: number,
): Promise<CasoDeMargen> {
  const { codigo, cultivoId, articulos } = datos;
  const parcelas: string[] = [];
  for (let i = 1; i <= cuantas; i += 1)
    parcelas.push(await crearParcelaSembrable(x.siembras, { codigo: `${codigo}-P${i}`, uso: 'cultivo_anual' }));
  const ciclo = await x.propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(x.siembras, parcelas[0]!, {
      ...{ codigo, cultivoId },
      parcelas: parcelas.map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
    }),
  );
  return { cicloId: exigir(ciclo).cuerpo.id as string, codigo, cultivoId, parcelas, articulos };
}

/** Carga `monto` quetzales de insumos al ciclo (con fecha del 10 de mayo si no se dice); devuelve la aplicación. */
export async function gastar(x: EscenarioDeMargen, caso: CasoDeMargen, gasto: { monto: string; fecha?: string }) {
  const { monto, fecha = '2026-05-10' } = gasto;
  const aplicada = await x.propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId: caso.cicloId, fecha, bodegaId: x.bodegaId, rubroId: x.rubroId },
    renglones: [{ articuloId: x.insumoId, cantidad: monto }],
  });
  return exigir(aplicada).cuerpo.id as string;
}

/** Cosecha 100 de cada artículo; devuelve los lotes en el orden de los artículos. */
export async function cosechar(x: EscenarioDeMargen, caso: CasoDeMargen, parcelaId?: string): Promise<string[]> {
  const cosecha = await x.propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: caso.cicloId, fecha: '2026-09-15', bodegaId: x.bodegaId, parcelaId },
    renglones: caso.articulos.map((articuloId) => ({ articuloId, cantidad: '100', metodoDeMedicion: 'bascula' })),
  });
  const renglones = exigir(cosecha).cuerpo.renglones as Array<{ articuloId: string; loteId: string }>;
  return caso.articulos.map((id) => renglones.find((r) => r.articuloId === id)!.loteId);
}

export interface VentaDeLote {
  articuloId: string;
  loteId: string;
  cantidad: string;
  ingreso: string;
  fecha?: string;
}

/** Una venta de control fechada en `fecha`, sin IVA, que descarga el lote en Inventarios. */
export async function vender(x: EscenarioDeMargen, pedido: VentaDeLote) {
  const { articuloId, loteId, cantidad, ingreso, fecha = '2026-10-05' } = pedido;
  const ventaId = exigir(await x.ventas.vendedor.post(VENTAS, ventaDe(x.ventas))).cuerpo.id as string;
  const hecha = await mediador.enviar(x.operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: ventaId },
    ...{ bodegaId: x.bodegaId, fecha },
    renglones: [{ articuloId, cantidad, loteId }],
  });
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set documento_de_inventario_id = $2, fecha = $3, fecha_de_entrega = $3, regimen_iva = null,
            subtotal = $4, total = $4 where id = $1`,
    [ventaId, hecha.documentoId, fecha, ingreso],
  );
  await comoPropietario(
    `update cuentas_por_cobrar.lineas_de_venta set articulo_id = $2, precio_unitario = $3, total = $3,
            documento_de_inventario_id = $4 where venta_id = $1`,
    [ventaId, articuloId, ingreso, hecha.documentoId],
  );
  return { ventaId, movimientoId: hecha.porLinea[0]!.movimientoId };
}

/** Una salida a gasto del lote (consumo en la finca). */
export async function consumir(
  x: EscenarioDeMargen,
  pedido: { articuloId: string; loteId: string; cantidad: string; fecha?: string },
): Promise<void> {
  const { fecha = '2026-10-10', ...renglon } = pedido;
  exigir(await salida(x.propietario, x, { bodegaId: x.bodegaId, fecha, renglones: [renglon] }));
}

export async function cerrar(x: EscenarioDeMargen, caso: CasoDeMargen, fecha = '2026-11-30') {
  const cierre = await x.propietario.post(`${RUTA_DE_CICLOS}/${caso.cicloId}/cerrar`, { fecha });
  return exigir(cierre, 200).cuerpo.cierre as { aResultados?: string; diferencia: string; deterioro: string };
}

export async function reabrir(x: EscenarioDeMargen, caso: CasoDeMargen): Promise<void> {
  exigir(await x.propietario.post(`${RUTA_DE_CICLOS}/${caso.cicloId}/reabrir`, { motivo: 'Faltó un costo' }), 200);
}

export interface PeriodoLeido {
  desde?: string;
  hasta?: string;
  cliente?: ClienteApi;
}

export async function rentabilidad(x: EscenarioDeMargen, pedido: PeriodoLeido = {}): Promise<ReporteLeido> {
  const { desde = '2026-01-01', hasta = '2026-12-31', cliente = x.propietario } = pedido;
  const respuesta = await cliente.get(`/api/cultivos/reportes/rentabilidad?desde=${desde}&hasta=${hasta}`);
  return exigir(respuesta, 200).cuerpo as ReporteLeido;
}

export async function filaDe(x: EscenarioDeMargen, caso: CasoDeMargen, pedido: PeriodoLeido = {}) {
  return (await rentabilidad(x, pedido)).filas.find((f) => f.ciclo === caso.codigo)!;
}

/** Lo que Inventarios llevó a resultados en los ajustes vigentes del cierre del ciclo (para el cuadre). */
export async function aResultadosDelCierre(caso: CasoDeMargen): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select coalesce(sum(m.monto_a_resultados), 0)::text as total from cultivos.cierres_de_ciclo k
       join inventarios.movimientos m
         on m.documento_id in (k.documento_adicional_id, k.documento_de_rebaja_id) and m.vigente
      where k.ciclo_id = $1 and k.estado = 'vigente'`,
    [caso.cicloId],
  );
  return Number(fila!.total);
}
