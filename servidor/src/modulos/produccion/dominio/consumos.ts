import { LoteMalEscrito, type IngredienteSinExplicar } from './errores-de-orden.js';

export type CausaDePerdida = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

/** Lo que se gastó de un artículo, en su unidad base y en diezmilésimas. */
export interface Consumo {
  /** Nulo: no está en la receta. */
  renglonId: string | null;
  articuloId: string;
  unidadId: string;
  loteId: string | null;
  esperada: bigint;
  usada: bigint;
  perdida: bigint;
  causa: CausaDePerdida | null;
  nota: string | null;
  diferenciaConfirmada: boolean;
}

/** Un ingrediente de la receta con lo que debía salir de cada artículo que lo puede cubrir. */
export interface IngredienteEsperado {
  renglonId: string;
  nombre: string;
  esperadas: ReadonlyMap<string, bigint>;
}

/** Cada consumo, completo: lo que se agregó pide nota, y lo perdido, su causa. */
export function revisarConsumos(consumos: readonly Consumo[]): void {
  for (const consumo of consumos) {
    if (consumo.perdida > 0n && !consumo.causa) throw new LoteMalEscrito('Diga por qué se perdió.');
    if (!consumo.renglonId && !consumo.nota) {
      throw new LoteMalEscrito('Escriba por qué usó algo que no está en la receta.');
    }
  }
}

const seAparta = (proporcion: number, porcentaje: number) => Math.abs(proporcion - 1) * 100 > porcentaje + 1e-9;

/** Cuánto del ingrediente se usó: cada artículo cuenta por la parte que cubre (sirve con sustitutos). */
function proporcionUsada({ esperadas }: IngredienteEsperado, consumos: readonly Consumo[]): number {
  return consumos.reduce((suma, { articuloId, usada }) => {
    const esperada = esperadas.get(articuloId) ?? 0n;
    return esperada > 0n ? suma + Number(usada) / Number(esperada) : suma;
  }, 0);
}

/** Los ingredientes que se apartan de la receta y que nadie explicó. Sin porcentaje no se pregunta. */
export function ingredientesSinExplicar(
  ingredientes: readonly IngredienteEsperado[],
  consumos: readonly Consumo[],
  porcentaje: number | null,
): IngredienteSinExplicar[] {
  if (porcentaje === null) return [];
  return ingredientes
    .filter((ingrediente) => {
      const suyos = consumos.filter((consumo) => consumo.renglonId === ingrediente.renglonId);
      if (suyos.some((consumo) => consumo.diferenciaConfirmada)) return false;
      const debiaSalir = [...ingrediente.esperadas.values()].some((esperada) => esperada > 0n);
      return debiaSalir && seAparta(proporcionUsada(ingrediente, suyos), porcentaje);
    })
    .map(({ renglonId, nombre }) => ({ renglonId, nombre }));
}

export function rendimientoSeAparta(salieron: bigint, preparada: bigint, porcentaje: number | null): boolean {
  return porcentaje !== null && seAparta(Number(salieron) / Number(preparada), porcentaje);
}

const unaSolaCausa = (a: CausaDePerdida | null, b: CausaDePerdida | null) => {
  if (a && b && a !== b) throw new LoteMalEscrito('Un mismo artículo y lote no puede llevar dos causas.');
  return a ?? b;
};

/** Junta lo del mismo artículo y lote (un renglón por cada par); lo que no gastó nada se descarta. */
export function juntarPorLote(consumos: readonly Consumo[]): Consumo[] {
  const juntos = new Map<string, Consumo>();
  for (const consumo of consumos) {
    const llave = `${consumo.articuloId}|${consumo.loteId ?? ''}`;
    const previo = juntos.get(llave);
    juntos.set(
      llave,
      previo
        ? {
            ...previo,
            esperada: previo.esperada + consumo.esperada,
            usada: previo.usada + consumo.usada,
            perdida: previo.perdida + consumo.perdida,
            causa: unaSolaCausa(previo.causa, consumo.causa),
            nota: previo.nota ?? consumo.nota,
            diferenciaConfirmada: previo.diferenciaConfirmada || consumo.diferenciaConfirmada,
          }
        : consumo,
    );
  }
  return [...juntos.values()].filter((consumo) => consumo.usada + consumo.perdida > 0n);
}
