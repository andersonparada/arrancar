import { nombrarConResto } from '../../core/compartido/dominio/nombrar-con-resto.js';
import { divisionesDe, type ParcelaDeLaRama } from './divisiones-de-la-rama.js';
import { ultimoDiaDelContrato, type ContratoParaVigencia } from './vigencia-de-contrato.js';

/** Lo de un contrato recibido que decide los avisos sobre divisiones. */
export interface ContratoConParcelas extends ContratoParaVigencia {
  numero: number;
  parcelas: ReadonlyArray<{ parcelaId: string; superficieM2: string | null }>;
}

type Nodo = ParcelaDeLaRama & { nombre: string };

interface Entrada {
  contrato: ContratoConParcelas;
  otros: readonly ContratoConParcelas[];
  arbol: readonly Nodo[];
}

const incluye = (contrato: ContratoConParcelas, parcelaId: string): boolean =>
  contrato.parcelas.some((parcela) => parcela.parcelaId === parcelaId);

function seCruzan(uno: ContratoConParcelas, otro: ContratoConParcelas): boolean {
  const [finDeUno, finDeOtro] = [ultimoDiaDelContrato(uno), ultimoDiaDelContrato(otro)];
  return (
    (finDeUno === null || finDeUno >= otro.fechaDeInicio) && (finDeOtro === null || finDeOtro >= uno.fechaDeInicio)
  );
}

/** Los terrenos de los que solo cubre una parte, que tienen divisiones y de los que no marcó ninguna. */
function avisosDeParteDelTerreno({ contrato, arbol }: Entrada): string[] {
  return contrato.parcelas.flatMap(({ parcelaId, superficieM2 }) => {
    if (superficieM2 === null) return [];
    const divisiones = divisionesDe([parcelaId], arbol).filter(({ activa }) => activa);
    if (divisiones.length === 0 || divisiones.some((division) => incluye(contrato, division.parcelaId))) return [];
    const terreno = arbol.find((nodo) => nodo.parcelaId === parcelaId)?.nombre ?? '';
    return [`El contrato ${contrato.numero} cubre solo una parte de ${terreno}: marque qué lotes entran.`];
  });
}

/** Las divisiones de un terreno completo de `arriba` que `abajo` tiene por su cuenta: en ellas manda `abajo`. */
function divisionesConSuPropio(arriba: ContratoConParcelas, abajo: ContratoConParcelas, arbol: readonly Nodo[]) {
  const completas = arriba.parcelas.filter(({ superficieM2 }) => superficieM2 === null).map((p) => p.parcelaId);
  return divisionesDe(completas, arbol).filter(
    ({ parcelaId }) => incluye(abajo, parcelaId) && !incluye(arriba, parcelaId),
  );
}

/** Cada lote con contrato propio, desde la ficha de cualquiera de los dos, con el número del que manda en él. */
function lotesConContratoPropio({ contrato, otros, arbol }: Entrada): Array<{ numero: number; nombre: string }> {
  const vigentes = otros.filter((otro) => otro.estado === 'vigente' && seCruzan(contrato, otro));
  return vigentes.flatMap((otro) => {
    const pares = [
      [contrato, otro],
      [otro, contrato],
    ] as const;
    return pares.flatMap(([arriba, abajo]) =>
      divisionesConSuPropio(arriba, abajo, arbol).map(({ nombre }) => ({ numero: abajo.numero, nombre })),
    );
  });
}

const porNombre = (a: string, b: string): number => a.localeCompare(b, 'es', { numeric: true });

/** Un solo aviso por contrato, aunque mande en muchos lotes. */
function avisosDeContratoPropio(entrada: Entrada): string[] {
  const lotes = lotesConContratoPropio(entrada);
  return [...new Set(lotes.map(({ numero }) => numero))].map((numero) => {
    const suyos = [...new Set(lotes.filter((lote) => lote.numero === numero).map(({ nombre }) => nombre))];
    const nombres = nombrarConResto(suyos.sort(porNombre));
    return suyos.length === 1
      ? `${nombres} tiene su propio contrato ${numero}: para ese lote manda el ${numero}.`
      : `${nombres} tienen su propio contrato ${numero}: para esos lotes manda el ${numero}.`;
  });
}

/** Los avisos de §5.4 de un contrato recibido y vigente; no bloquean. */
export function avisosDeDivisionesDelContrato(entrada: Entrada): string[] {
  return [...avisosDeParteDelTerreno(entrada), ...avisosDeContratoPropio(entrada)];
}
