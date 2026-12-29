/**
 * Qué depósito de venta es el dinero de qué marca «Ya se hizo». El sobrante de un depósito solo alcanza las marcas de
 * meses cercanos: uno viejo no le quita impuesto a una venta de hoy, ni una marca vieja le gana a la del mes.
 */
import { mesesEntre } from '../meses.js';

/** Cuántos meses puede haber entre una venta y su depósito. */
const MESES_DE_VENTANA = 1;

/** Lo que un depósito de venta no consumió de lo previsto (sin IVA), en el mes del depósito. */
export interface SobranteDeDeposito {
  mes: string;
  centavos: number;
}

export interface VentaMarcada {
  /** El mes en que se hizo la venta. */
  mes: string;
  centavos: number;
  llevaIva: boolean;
}

/**
 * Cada pareja posible: primero las marcas que llevan IVA (el depósito ya lo pagó) y, entre iguales, la del mismo mes
 * antes que la vecina. Los empates siguen el orden de registro.
 */
function parejas(marcas: readonly VentaMarcada[], sobrantes: readonly SobranteDeDeposito[]) {
  return marcas
    .flatMap(({ mes, llevaIva }, marca) =>
      sobrantes.map((deposito, sobrante) => {
        return { marca, sobrante, llevaIva, meses: Math.abs(mesesEntre(deposito.mes, mes)) };
      }),
    )
    .filter(({ meses }) => meses <= MESES_DE_VENTANA)
    .sort((a, b) => Number(b.llevaIva) - Number(a.llevaIva) || a.meses - b.meses);
}

/** Lo ya depositado de cada marca, en el mismo orden en que llegan. */
export function depositadoPorMarca(
  marcas: readonly VentaMarcada[],
  sobrantes: readonly SobranteDeDeposito[],
): number[] {
  const porCubrir = marcas.map(({ centavos }) => centavos);
  const libres = sobrantes.map(({ centavos }) => centavos);
  for (const { marca, sobrante } of parejas(marcas, sobrantes)) {
    const cubierto = Math.min(porCubrir[marca]!, libres[sobrante]!);
    porCubrir[marca]! -= cubierto;
    libres[sobrante]! -= cubierto;
  }
  return marcas.map(({ centavos }, i) => centavos - porCubrir[i]!);
}
