import { nombrarConResto } from '../../core/compartido/dominio/nombrar-con-resto.js';

/** Un contrato recibido y vigente con renta en especie sobre una parcela del ciclo. */
export interface ContratoEnEspecieDelCiclo {
  contratoId: string;
  numero: number;
  producto: string | null;
}

/** El aviso de R-11: la renta en especie no está en el costo del ciclo (`diseno-cultivos.md` §21). */
export interface AvisoDeRentaEnEspecie {
  codigo: 'renta_en_especie_sin_devengar' | 'contrato_en_una_division';
  mensaje: string;
  /** De qué contrato es el aviso de una división: con él la pantalla recuerda que ya se revisó. */
  contratoId?: string;
}

/**
 * Un aviso por cada contrato en especie de las parcelas del ciclo que todavía no tiene ninguna renta devengada en él:
 * mientras no esté, el costo del ciclo sale bajo.
 */
export function avisosDeRentaEnEspecie(
  contratos: readonly ContratoEnEspecieDelCiclo[],
  contratosConRenta: ReadonlySet<string>,
): AvisoDeRentaEnEspecie[] {
  return contratos
    .filter((contrato) => !contratosConRenta.has(contrato.contratoId))
    .map((contrato) => ({
      codigo: 'renta_en_especie_sin_devengar',
      mensaje: `El costo de este ciclo no incluye la renta en especie del contrato ${contrato.numero}${
        contrato.producto ? ` (${contrato.producto})` : ''
      }: regístrela para que el costo sea el real.`,
    }));
}

/**
 * Se sembró el terreno y una de sus divisiones tiene contrato propio (`diseno-centros-de-costo.md` §5.4): se avisa para
 * que revisen si falta anotar esa renta. No sale si la siembra ya tiene renta de ese contrato.
 */
export function avisosDeRentaEnDivisiones(
  contratos: ReadonlyArray<{ contratoId: string; numero: number; parcelaNombres: string[] }>,
  contratosConRenta: ReadonlySet<string>,
): AvisoDeRentaEnEspecie[] {
  return contratos
    .filter((contrato) => !contratosConRenta.has(contrato.contratoId))
    .map(({ contratoId, numero, parcelaNombres }) => ({
      codigo: 'contrato_en_una_division',
      contratoId,
      mensaje: `Parte de esta siembra está en ${nombrarConResto(parcelaNombres)}, que ${
        parcelaNombres.length === 1 ? 'tiene' : 'tienen'
      } el contrato ${numero}. Revise si falta anotar esa renta.`,
    }));
}
