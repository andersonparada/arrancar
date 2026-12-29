import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { centavosDeMonto } from '@/modulos/core/utilidades/cifra-escrita';

const centavosDe = (texto: string): number => centavosDeMonto(texto) ?? 0;

/** Un cargo con lo que todavía debe, para repartir. */
export interface SaldoDeCargo {
  id: string;
  fechaEmision: string;
  saldo: string;
}

/**
 * Reparte `centavos` entre los cargos empezando por el más viejo, sin pasar el saldo de ninguno. Solo ayuda a llenar
 * los montos: el servidor valida el reparto.
 */
export function aplicarAlMasViejo(
  cargos: SaldoDeCargo[],
  centavos: number,
  prioridades: Record<string, number> = {},
): Record<string, string> {
  const rango = ({ id }: SaldoDeCargo) => prioridades[id] ?? 0;
  const ordenados = [...cargos].sort((a, b) => rango(b) - rango(a) || a.fechaEmision.localeCompare(b.fechaEmision));
  const reparto: Record<string, string> = {};
  let restante = centavos;
  for (const cargo of ordenados) {
    if (restante <= 0) break;
    const parte = Math.min(restante, centavosDe(cargo.saldo));
    if (parte > 0) reparto[cargo.id] = centavosATexto(parte);
    restante -= parte;
  }
  return reparto;
}
