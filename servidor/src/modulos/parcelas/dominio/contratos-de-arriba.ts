/**
 * Los contratos de los terrenos de arriba que cubren a una división, para su ficha (`diseno-centros-de-costo.md` §5.1).
 */
import { contratoMasCercano, lineaDe, type ContratoDeLaRama, type MadresDeParcelas } from './contratos-de-la-rama.js';

/** Si el contrato ya rige, todavía no empieza o se le venció el plazo sin terminarlo. */
export type SituacionDeCobertura = 'rige' | 'por_empezar' | 'vencido';

export interface CoberturaDeArriba {
  contratoId: string;
  /** El terreno de arriba más cercano que el contrato incluye completo. */
  terrenoId: string;
  situacion: SituacionDeCobertura;
  /** El contrato más cercano que hoy manda en la división en vez de este. */
  otro: ContratoDeLaRama | null;
}

function situacionDe({ desde, hasta }: ContratoDeLaRama, hoy: string): SituacionDeCobertura {
  if (desde > hoy) return 'por_empezar';
  return hasta !== null && hasta < hoy ? 'vencido' : 'rige';
}

/** Los contratos que incluyen completo a un terreno de arriba y no nombran a la división, por número. */
export function contratosDeArriba(
  entrada: { parcelaId: string; hoy: string },
  madres: MadresDeParcelas,
  contratos: readonly ContratoDeLaRama[],
): CoberturaDeArriba[] {
  const { parcelaId, hoy } = entrada;
  const linea = lineaDe(parcelaId, madres);
  return [...contratos]
    .sort((a, b) => a.numero - b.numero)
    .flatMap((contrato) => {
      if (contrato.parcelas.some((parcela) => parcela.parcelaId === parcelaId)) return [];
      const aDistancia = linea.findIndex((id) => contrato.parcelas.some((p) => p.parcelaId === id && p.completa));
      if (aDistancia < 0) return [];
      const otro = contratoMasCercano({ parcelaId, fecha: hoy, aDistancia }, madres, contratos);
      const situacion = situacionDe(contrato, hoy);
      return [{ contratoId: contrato.contratoId, terrenoId: linea[aDistancia]!, situacion, otro }];
    });
}
