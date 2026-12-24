import type { LineaDePartida } from '../../../dominio/linea-de-partida.js';
import type { Partida } from '../../../dominio/partida.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { RECUPERACION_DE_COSTOS } from '../../../dominio/hechos/reglas/recuperacion-de-costos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

interface Pedido {
  partida: Partida;
  /** El lado de la salida que fue a resultados; `ambos` en un costo manual, que no tiene puente. */
  lado: 'debe' | 'haber' | 'ambos';
  /** `false`: mismo ejercicio o transitoria, todo al revés con las mismas cuentas. */
  conserva: boolean;
}

/**
 * La línea con sus cuentas, terceros y montos, del otro lado. El `rol` de la línea planificada no se usa (la cuenta ya
 * se conoce): lo que guarda es la función de la original.
 */
function alReves(linea: LineaDePartida): LineaPlanificada {
  const { cuentaId, terceroId, localidadId, departamentoId, cuentaBancariaId, documentoId, descripcion } = linea;
  return {
    rol: 'puente_compras_de_activos',
    funcion: linea.rol ? { rol: linea.rol, llave: linea.llave } : null,
    cuentaId,
    terceroId,
    localidadId,
    departamentoId,
    cuentaBancariaId,
    documentoId,
    descripcion,
    debe: linea.haber,
    haber: linea.debe,
  };
}

const AJUSTES = { rol: 'ajustes_de_ejercicios_anteriores' } as const;

/** Lo que mueve resultados de otro ejercicio no reabre el gasto: al Haber es otro ingreso; al Debe, un ajuste. */
function deEjercicioAnterior({ debe, haber }: LineaPlanificada): LineaPlanificada {
  const destino = haber > 0 ? RECUPERACION_DE_COSTOS : AJUSTES;
  return { ...destino, debe, haber };
}

/** La partida que solo movió resultados no cambió el de su año: deshacerla no cambia el de este. */
const entreAjustes = ({ debe, haber }: LineaPlanificada): LineaPlanificada => ({ ...AJUSTES, debe, haber });

/** Las que se miran (las del lado pedido), sin la que ya estaba en ajustes. En un costo manual, todas. */
function miradas(originales: readonly LineaDePartida[], { lado }: Pedido): readonly LineaDePartida[] {
  if (lado === 'ambos') return originales;
  return originales.filter((linea) => linea[lado] > 0 && linea.rol !== AJUSTES.rol);
}

/**
 * Las líneas de la partida al revés. De otro ejercicio, las del lado mirado que van a una cuenta de resultados cambian
 * de cuenta; la de ajustes y las de balance se quedan. En un costo manual se miran las dos y, si ambas son de
 * resultados, las dos van a ajustes.
 */
export async function lineasAlReves(
  { cuentas }: Pick<DependenciasDeHechos, 'cuentas'>,
  pedido: Pedido,
): Promise<LineaPlanificada[]> {
  const originales = pedido.partida.instantanea().lineas;
  if (!pedido.conserva) return originales.map(alReves);
  const principales = miradas(originales, pedido);
  const ids = [...new Set(principales.map((linea) => linea.cuentaId))];
  const deBalance = new Set(
    (await cuentas.buscarVarias(ids)).filter((c) => c.tipo === 'balance').map((c) => c.id.valor),
  );
  const cambian = new Set(principales.filter((linea) => !deBalance.has(linea.cuentaId)));
  const nueva = pedido.lado === 'ambos' && cambian.size === originales.length ? entreAjustes : deEjercicioAnterior;
  return originales.map((linea) => (cambian.has(linea) ? nueva(alReves(linea)) : alReves(linea)));
}
