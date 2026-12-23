import type { LineaDePartida } from '../../../dominio/linea-de-partida.js';
import type { Partida } from '../../../dominio/partida.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { RECUPERACION_DE_COSTOS } from '../../../dominio/hechos/reglas/recuperacion-de-costos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** En una vuelta de otro ejercicio: cuánto del lado de resultados ya estaba en ajustes. */
export interface LoQueSeConserva {
  ajustes: number;
}

interface Pedido {
  partida: Partida;
  /** El lado de la salida que fue a resultados. */
  lado: 'debe' | 'haber';
  /** `null`: mismo ejercicio o transitoria, todo al revés con las mismas cuentas. */
  conserva: LoQueSeConserva | null;
}

/** La línea con sus cuentas, terceros y montos, del otro lado. El rol no se usa: la cuenta ya se conoce. */
function alReves(linea: LineaDePartida): LineaPlanificada {
  const { cuentaId, terceroId, localidadId, departamentoId, cuentaBancariaId, documentoId, descripcion } = linea;
  return {
    rol: 'puente_compras_de_activos',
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

/** Lo que mueve resultados de otro ejercicio no reabre el gasto: al Haber es otro ingreso; al Debe, un ajuste. */
function deEjercicioAnterior({ debe, haber }: LineaPlanificada): LineaPlanificada {
  const destino = haber > 0 ? RECUPERACION_DE_COSTOS : ({ rol: 'ajustes_de_ejercicios_anteriores' } as const);
  return { ...destino, debe, haber };
}

/**
 * Las líneas de la partida al revés. De otro ejercicio, las del lado de resultados que van a una cuenta de resultados
 * cambian de cuenta; la de ajustes (la última de su lado) y las de balance se quedan.
 */
export async function lineasAlReves(
  { cuentas }: Pick<DependenciasDeHechos, 'cuentas'>,
  { partida, lado, conserva }: Pedido,
): Promise<LineaPlanificada[]> {
  const originales = partida.instantanea().lineas;
  if (!conserva) return originales.map(alReves);
  const principales = originales.filter((linea) => linea[lado] > 0);
  const enAjustes = conserva.ajustes > 0 ? principales.at(-1) : undefined;
  const ids = [...new Set(principales.map((linea) => linea.cuentaId))];
  const deBalance = new Set(
    (await cuentas.buscarVarias(ids)).filter((c) => c.tipo === 'balance').map((c) => c.id.valor),
  );
  return originales.map((linea) => {
    const cambia = linea[lado] > 0 && linea !== enAjustes && !deBalance.has(linea.cuentaId);
    return cambia ? deEjercicioAnterior(alReves(linea)) : alReves(linea);
  });
}
