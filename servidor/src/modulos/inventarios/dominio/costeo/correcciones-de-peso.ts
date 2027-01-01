import { ordenarKardex } from './orden.js';
import { recalcularPorTramos, type RecorridoPorTramos, type TramoDeMetodo } from './tramos-de-metodo.js';
import type { MovimientoDeCosto, ResultadoDeMovimiento } from './tipos.js';
import { diferenciasPorSalida } from './diferencias-de-la-correccion.js';

type Resultados = Map<string, ResultadoDeMovimiento>;

const porId = (resultados: readonly ResultadoDeMovimiento[]): Resultados => new Map(resultados.map((r) => [r.id, r]));

/** El saldo del artículo después del último movimiento recorrido. */
function saldoFinal({ resultados }: RecorridoPorTramos) {
  const ultimo = resultados.at(-1);
  return { cantidad: ultimo?.saldoCantidad ?? 0n, valor: ultimo?.saldoValor ?? 0n };
}

/** La historia como si la entrada del lote se hubiera anotado bien desde el principio. */
export function historiaCorregida(
  historia: readonly MovimientoDeCosto[],
  grupo: readonly MovimientoDeCosto[],
): MovimientoDeCosto[] {
  return historia.map((m) => {
    const suyos = grupo.filter((renglon) => renglon.correccion!.entradaId === m.id);
    if (suyos.length === 0) return m;
    const cantidad = suyos.reduce((suma, r) => suma + r.correccion!.cantidad, m.cantidad);
    const valor = suyos.reduce((suma, r) => suma + r.correccion!.costo + (r.reparto?.parte ?? 0n), m.valor);
    return { ...m, cantidad, valor };
  });
}

interface Grupo {
  renglones: readonly MovimientoDeCosto[];
  /** Lo que deja el recorrido tal como se anotó y lo que habría dejado anotado bien. */
  real: RecorridoPorTramos;
  corregido: RecorridoPorTramos;
}

/** Lo que absorbe la existencia: lo que le falta o le sobra para quedar como si se hubiera anotado bien. */
function absorbidoDe({ renglones, real, corregido }: Grupo): bigint {
  const costos = renglones.reduce((suma, r) => suma + r.correccion!.costo, 0n);
  return saldoFinal(corregido).valor - saldoFinal(real).valor - costos;
}

interface Reparto {
  /** Lo que no absorbe el primer renglón de valor y a qué salidas fue. */
  aSalidas: bigint;
  porSalida: { salidaId: string; monto: bigint }[];
}

interface Corriente {
  cantidad: bigint;
  valor: bigint;
  /** Lo que lleva el primer renglón de valor; nulo cuando ya se puso. */
  reparto: Reparto | null;
}

/** El renglón de valor absorbe lo suyo; el primero, además, descuenta lo que va a las salidas ya hechas. */
function deValor(m: MovimientoDeCosto, corriente: Corriente): ResultadoDeMovimiento {
  const { reparto } = corriente;
  corriente.reparto = null;
  const costo = m.reparto!.parte - (reparto?.aSalidas ?? 0n);
  corriente.valor += costo;
  return {
    ...{ id: m.id, costo, saldoCantidad: corriente.cantidad, saldoValor: corriente.valor, consumos: [] },
    aResultados: reparto?.aSalidas ?? 0n,
    porSalida: reparto?.porSalida ?? [],
  };
}

function deCantidad(m: MovimientoDeCosto, corriente: Corriente): ResultadoDeMovimiento {
  const { cantidad, costo } = m.correccion!;
  corriente.cantidad += cantidad;
  corriente.valor += costo;
  return {
    ...{ id: m.id, costo: costo < 0n ? -costo : costo, aResultados: 0n, consumos: [] },
    ...{ saldoCantidad: corriente.cantidad, saldoValor: corriente.valor },
  };
}

function resultadosDelGrupo(grupo: Grupo, reparto: Reparto): ResultadoDeMovimiento[] {
  const corriente: Corriente = { ...saldoFinal(grupo.real), reparto };
  return grupo.renglones.map((m) => (m.reparto ? deValor(m, corriente) : deCantidad(m, corriente)));
}

/** Lo que falta por recorrer, con lo ya calculado y la historia corregida hasta ahí. */
interface Avance {
  corregida: MovimientoDeCosto[];
  pendientes: MovimientoDeCosto[];
  calculados: Resultados;
}

function anotar(calculados: Resultados, recorrido: RecorridoPorTramos, de: readonly MovimientoDeCosto[]): void {
  const resultados = porId(recorrido.resultados);
  for (const m of de) calculados.set(m.id, resultados.get(m.id)!);
}

/** Recorre hasta la siguiente corrección, la aplica entera y deja la historia corregida. */
function aplicarSiguiente(avance: Avance, desde: number, tramos: readonly TramoDeMetodo[]): Avance {
  const { corregida, pendientes, calculados } = avance;
  const documentoId = pendientes[desde]!.correccion!.documentoId;
  const renglones = pendientes.filter((m) => m.correccion?.documentoId === documentoId);
  const antes = pendientes.slice(0, desde);
  const historia = [...corregida, ...antes];
  const real = recalcularPorTramos(historia, tramos);
  anotar(calculados, real, antes);
  const nueva = historiaCorregida(historia, renglones);
  const corregido = recalcularPorTramos(nueva, tramos);
  const grupo = { renglones, real, corregido };
  const parte = renglones.reduce((suma, r) => suma + (r.reparto?.parte ?? 0n), 0n);
  const porSalida = diferenciasPorSalida(historia, { calculados, corregido: porId(corregido.resultados) });
  const reparto = { aSalidas: parte - absorbidoDe(grupo), porSalida };
  for (const r of resultadosDelGrupo(grupo, reparto)) calculados.set(r.id, r);
  const resto = pendientes.slice(desde).filter((m) => !renglones.includes(m));
  return { corregida: nueva, pendientes: resto, calculados };
}

/**
 * Recorre el kardex de un artículo respetando sus correcciones de peso (D2, J1). Lo anterior a cada corrección conserva
 * su costo; desde la corrección, las existencias, las capas y las fracciones son las que habría si el peso correcto
 * hubiera estado desde el día del lote, y lo que a cada salida anterior le falta o le sobra va por salida en el renglón
 * de valor de la corrección.
 * @throws ExistenciaNegativa si con el peso correcto no alcanzaba para lo que salió.
 */
export function recalcularConCorrecciones(
  movimientos: readonly MovimientoDeCosto[],
  tramos: readonly TramoDeMetodo[],
): RecorridoPorTramos {
  const ordenados = ordenarKardex(movimientos);
  if (!ordenados.some((m) => m.correccion)) return recalcularPorTramos(movimientos, tramos);
  let avance: Avance = { corregida: [], pendientes: ordenados, calculados: new Map() };
  const siguiente = () => avance.pendientes.findIndex((m) => m.correccion);
  for (let desde = siguiente(); desde >= 0; desde = siguiente()) avance = aplicarSiguiente(avance, desde, tramos);
  const final = recalcularPorTramos([...avance.corregida, ...avance.pendientes], tramos);
  anotar(avance.calculados, final, avance.pendientes);
  const consumos = porId(final.resultados);
  const resultados = ordenados.map((m) => ({
    ...avance.calculados.get(m.id)!,
    consumos: consumos.get(m.id)?.consumos ?? [],
  }));
  return { resultados, capas: final.capas };
}
