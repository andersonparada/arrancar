import { CapaNoDisponible, ExistenciaNegativa } from './errores.js';
import { costoUnitarioDe, proporcion, valorDe } from './escalas.js';
import { absorberConFactor } from './absorcion.js';
import { CostosDeSalidas } from './costos-de-salidas.js';
import { multiplicarFactores } from './factores.js';
import { Trayectorias, repartirPorSalida } from './trayectorias.js';
import { consumirParaDevolucion } from './devolucion-peps.js';
import { compararCapas, ordenarKardex } from './orden.js';
import type {
  Capa,
  ConsumoDeCapa,
  Factor,
  MovimientoDeCosto,
  PorSalidaDelReparto,
  Recorrido,
  ResultadoDeMovimiento,
} from './tipos.js';

/** Saldo del artículo: suma de lo que queda en las capas. */
export function saldoDeCapas(capas: readonly Capa[]): { cantidad: bigint; valor: bigint } {
  return capas.reduce(
    (suma, c) => ({ cantidad: suma.cantidad + c.cantidadRestante, valor: suma.valor + c.valorRestante }),
    { cantidad: 0n, valor: 0n },
  );
}

/** La fracción de una capa que sigue en existencia, sin contar lo devuelto antes de su factura. */
export function factorDeCapa({ cantidadRestante, cantidadInicial, devueltaSinFactura = 0n }: Capa): Factor {
  const compradas = cantidadInicial - devueltaSinFactura;
  if (compradas <= 0n) return { numerador: 0n, denominador: 1n };
  return { numerador: cantidadRestante, denominador: compradas };
}

function consumir(capa: Capa, cantidad: bigint): ConsumoDeCapa {
  const agota = cantidad === capa.cantidadRestante;
  const valor = agota ? capa.valorRestante : proporcion(capa.valorRestante, cantidad, capa.cantidadRestante);
  return { capaId: capa.id, cantidad, valor };
}

/** Toma `cantidad` de las capas más antiguas con existencia (§7.4). */
export function consumirCapas(
  capas: readonly Capa[],
  cantidad: bigint,
  movimiento: Pick<MovimientoDeCosto, 'id' | 'fecha'>,
): { capas: Capa[]; consumos: ConsumoDeCapa[] } {
  let pendiente = cantidad;
  const consumos: ConsumoDeCapa[] = [];
  const nuevas = [...capas].sort(compararCapas).map((capa) => {
    if (pendiente === 0n || capa.cantidadRestante === 0n) return capa;
    const consumo = consumir(capa, pendiente < capa.cantidadRestante ? pendiente : capa.cantidadRestante);
    pendiente -= consumo.cantidad;
    consumos.push(consumo);
    return {
      ...capa,
      cantidadRestante: capa.cantidadRestante - consumo.cantidad,
      valorRestante: capa.valorRestante - consumo.valor,
    };
  });
  if (pendiente > 0n) throw new ExistenciaNegativa(movimiento.fecha, pendiente, { movimientoId: movimiento.id });
  return { capas: nuevas, consumos };
}

function sumarValor(capas: readonly Capa[], m: MovimientoDeCosto): Capa[] {
  const capa = capas.find((c) => c.id === m.capaId);
  if (!capa) throw new CapaNoDisponible(m.capaId);
  // Capa ya agotada por una salida anterior en el recálculo: lo que no tiene existencia va a resultados (§7.5).
  if (capa.cantidadRestante === 0n) return [...capas];
  return capas.map((c) => (c === capa ? { ...c, valorRestante: c.valorRestante + m.valor } : c));
}

function capaNueva(m: MovimientoDeCosto, valor: bigint): Capa {
  return {
    id: m.id,
    fecha: m.fechaDeCapa ?? m.fecha,
    secuencia: m.secuencia,
    cantidadInicial: m.cantidad,
    cantidadRestante: m.cantidad,
    valorRestante: valor,
  };
}

interface PasoPeps {
  readonly capas: Capa[];
  readonly costo: bigint;
  readonly consumos: ConsumoDeCapa[];
  readonly aResultados: bigint;
  readonly porSalida?: PorSalidaDelReparto[];
}

/** Reparto: absorbe lo que queda de la capa en esta posición, `cantidad restante / cantidad inicial` (§7.5). */
function repartir(capas: readonly Capa[], m: MovimientoDeCosto, trayectorias: Trayectorias): PasoPeps {
  const entradaId = m.reparto?.entradaId;
  const capa = capas.find((c) => c.id === entradaId);
  if (!capa || !m.reparto) throw new CapaNoDisponible(entradaId);
  const propio = factorDeCapa(capa);
  const factor = m.reparto.factorPrevio ? multiplicarFactores(m.reparto.factorPrevio, propio) : propio;
  const a = absorberConFactor(m.reparto.parte, factor, capa.valorRestante);
  const nuevas = capas.map((c) => (c === capa ? { ...c, valorRestante: c.valorRestante + a.absorbido } : c));
  const porSalida = repartirPorSalida(m.reparto.parte, trayectorias.completa(capa.id, m.reparto));
  return { capas: nuevas, costo: a.absorbido, consumos: [], aResultados: a.aResultados, porSalida };
}

function ajustarValor(capas: readonly Capa[], m: MovimientoDeCosto, trayectorias: Trayectorias): PasoPeps {
  if (m.reparto) return repartir(capas, m, trayectorias);
  return { capas: sumarValor(capas, m), costo: m.valor, consumos: [], aResultados: 0n };
}

function sacar(capas: readonly Capa[], m: MovimientoDeCosto): PasoPeps {
  if (m.devolucion) return consumirParaDevolucion(capas, m);
  const salida = consumirCapas(capas, m.cantidad, m);
  const costo = salida.consumos.reduce((suma, c) => suma + c.valor, 0n);
  return { capas: salida.capas, costo, consumos: salida.consumos, aResultados: 0n };
}

/** Un traslado no toca las capas: su costo es informativo, el costo unitario vigente de la empresa. */
function trasladar(capas: readonly Capa[], m: MovimientoDeCosto): PasoPeps {
  const saldo = saldoDeCapas(capas);
  const costo = saldo.cantidad > 0n ? valorDe(costoUnitarioDe(saldo.valor, saldo.cantidad), m.cantidad) : 0n;
  return { capas: [...capas], costo, consumos: [], aResultados: 0n };
}

/** Lo que comparten los tramos de un mismo recorrido. */
export interface MemoriaDelRecorrido {
  readonly costos: CostosDeSalidas;
  readonly trayectorias: Trayectorias;
}

function aplicar(capas: readonly Capa[], m: MovimientoDeCosto, memoria: MemoriaDelRecorrido): PasoPeps {
  const { costos, trayectorias } = memoria;
  if (m.tipo === 'entrada') {
    const valor = costos.valorDe(m);
    return { capas: [...capas, capaNueva(m, valor)], costo: valor, consumos: [], aResultados: 0n };
  }
  if (m.tipo === 'valor') return ajustarValor(capas, m, trayectorias);
  if (m.tipo === 'salida') return sacar(capas, m);
  return trasladar(capas, m);
}

/** Anota lo que queda de cada capa de la que salió algo. */
function anotarSalida(paso: PasoPeps, m: MovimientoDeCosto, trayectorias: Trayectorias): void {
  const { devolucion } = m;
  if (devolucion?.sinFactura) trayectorias.excluir(devolucion.entradaId, m.cantidad, devolucion.sinFactura.quedaban);
  for (const { capaId } of paso.consumos) {
    const capa = paso.capas.find((c) => c.id === capaId)!;
    trayectorias.anotar(capaId, { salidaId: m.id, factor: factorDeCapa(capa) });
  }
}

/**
 * Recorre en el orden del kardex los movimientos que siguen a `inicial` (las capas tal como estaban antes
 * del primero: así se «deshacen» los consumos al recalcular). Lanza `ExistenciaNegativa` si no alcanza.
 */
export function recalcularPeps(
  movimientos: readonly MovimientoDeCosto[],
  inicial: readonly Capa[] = [],
  memoria: MemoriaDelRecorrido = { costos: new CostosDeSalidas(), trayectorias: new Trayectorias() },
): Recorrido<Capa[]> {
  let capas: Capa[] = [...inicial];
  const resultados: ResultadoDeMovimiento[] = [];
  for (const m of ordenarKardex(movimientos)) {
    const paso = aplicar(capas, m, memoria);
    memoria.costos.anotar(m, paso.costo);
    anotarSalida(paso, m, memoria.trayectorias);
    capas = paso.capas;
    const saldo = saldoDeCapas(capas);
    resultados.push({
      id: m.id,
      costo: paso.costo,
      aResultados: paso.aResultados,
      saldoCantidad: saldo.cantidad,
      saldoValor: saldo.valor,
      consumos: paso.consumos,
      ...(paso.porSalida ? { porSalida: paso.porSalida } : {}),
    });
  }
  return { resultados, estado: capas };
}
