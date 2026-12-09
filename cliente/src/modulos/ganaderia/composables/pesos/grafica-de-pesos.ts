/** Un punto de la serie de pesos: su fecha (`AAAA-MM-DD`) y su peso en kilos. */
export interface PuntoDeSerie {
  fecha: string;
  pesoKg: number;
}

export interface MedidasDeLaGrafica {
  ancho: number;
  alto: number;
  /** Espacio libre alrededor, para los rótulos de los ejes. */
  margen: { arriba: number; derecha: number; abajo: number; izquierda: number };
}

export interface PuntoDibujado extends PuntoDeSerie {
  x: number;
  y: number;
}

export interface GraficaCalculada {
  puntos: PuntoDibujado[];
  /** Los puntos unidos, para el atributo `points` de una polilínea. */
  linea: string;
  minimoKg: number;
  maximoKg: number;
  /** La altura de la línea de la meta; `null` si no hay meta o cae fuera del dibujo. */
  yDeLaMeta: number | null;
}

const aDia = (iso: string): number => {
  const [anio = 0, mes = 1, dia = 1] = iso.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
};

const redondear = (valor: number): number => Number(valor.toFixed(1));

/** Un rango un poco más amplio que los datos, para que los puntos no toquen los bordes. */
function rangoDeKilos(serie: PuntoDeSerie[], metaKg: number | null): [number, number] {
  const valores = [...serie.map((punto) => punto.pesoKg), ...(metaKg === null ? [] : [metaKg])];
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const holgura = (maximo - minimo || maximo || 1) * 0.1;
  return [Math.max(0, minimo - holgura), maximo + holgura];
}

/**
 * Calcula dónde cae cada peso en un dibujo de `ancho` por `alto`: el tiempo corre a la derecha (a escala real entre
 * fechas) y el peso sube. Con un solo punto lo deja al centro. La meta, si hay, se dibuja con la misma escala.
 */
export function calcularGrafica(
  serie: PuntoDeSerie[],
  metaKg: number | null,
  medidas: MedidasDeLaGrafica,
): GraficaCalculada {
  const { ancho, alto, margen } = medidas;
  const [minimoKg, maximoKg] = rangoDeKilos(serie, metaKg);
  const util = { x: ancho - margen.izquierda - margen.derecha, y: alto - margen.arriba - margen.abajo };
  const primero = serie[0] ? aDia(serie[0].fecha) : 0;
  const duracion = serie.length > 1 ? aDia(serie[serie.length - 1]?.fecha ?? '') - primero : 0;
  const yDe = (kilos: number): number =>
    redondear(margen.arriba + util.y - ((kilos - minimoKg) / (maximoKg - minimoKg || 1)) * util.y);
  const puntos = serie.map((punto) => ({
    ...punto,
    x: redondear(margen.izquierda + (duracion ? ((aDia(punto.fecha) - primero) / duracion) * util.x : util.x / 2)),
    y: yDe(punto.pesoKg),
  }));
  return {
    puntos,
    linea: puntos.map(({ x, y }) => `${x},${y}`).join(' '),
    minimoKg,
    maximoKg,
    yDeLaMeta: metaKg === null ? null : yDe(metaKg),
  };
}
