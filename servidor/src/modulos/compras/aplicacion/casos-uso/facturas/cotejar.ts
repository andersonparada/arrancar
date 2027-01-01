import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  cotejarLinea,
  efectoDeLasNotas,
  enParte,
  excesoDeLaOrden,
  type CotejoDeLinea,
  type Diferencia,
  type Tolerancias,
} from '../../../dominio/cotejo.js';
import type { CifrasDeLinea } from '../../puertos/facturas.js';
import type { DependenciasDeFacturas } from './dependencias.js';

/** Q1.00: hasta aquí una diferencia de precio se ignora. */
const SE_IGNORA = 100n;
const CIEN_MILLONES = 100_000_000n;

export interface LineaCotejada {
  cifras: CifrasDeLinea;
  cotejo: CotejoDeLinea;
}

export interface OrdenCotejada {
  ordenId: string;
  lineas: LineaCotejada[];
  /** Por clase, sumando sus líneas y el tope de la orden. */
  diferencias: Diferencia[];
}

/** Las tolerancias se escriben en quetzales: en otra moneda se pasan con el tipo oficial de la orden. */
function enLaMoneda(tolerancias: Tolerancias, { moneda, tipoOficial }: CifrasDeLinea): Tolerancias {
  if (moneda === 'GTQ') return tolerancias;
  const [enteros = '1', fraccion = ''] = tipoOficial.split('.');
  const tipo = BigInt(enteros + fraccion.padEnd(8, '0').slice(0, 8));
  const pasar = (monto: bigint) => enParte(monto, CIEN_MILLONES, tipo);
  return {
    ...tolerancias,
    porLinea: pasar(tolerancias.porLinea),
    porOrden: pasar(tolerancias.porOrden),
    seIgnora: pasar(tolerancias.seIgnora),
  };
}

function cotejoDeLinea(cifras: CifrasDeLinea, tolerancias: Tolerancias): CotejoDeLinea {
  const impedimento = cifras.otraMoneda ? 'otra_moneda' : null;
  const cotejo = cotejarLinea({ ...cifras, impedimento }, enLaMoneda(tolerancias, cifras));
  // Con la mercadería «por repartir» lo recibido está incompleto: nunca se da por bueno.
  if (cifras.porRepartir && !cotejo.impedimento && cotejo.diferencias.length === 0)
    return { ...cotejo, impedimento: 'por_repartir' };
  return cotejo;
}

function sumadas(lineas: readonly LineaCotejada[], tolerancias: Tolerancias): Diferencia[] {
  const porClase = new Map<Diferencia['clase'], bigint>();
  const exceso = excesoDeLaOrden(
    lineas.map((l) => l.cotejo),
    enLaMoneda(tolerancias, lineas[0]!.cifras),
  );
  for (const { clase, monto } of [...lineas.flatMap((l) => l.cotejo.diferencias), ...(exceso ? [exceso] : [])])
    porClase.set(clase, (porClase.get(clase) ?? 0n) + monto);
  return [...porClase].map(([clase, monto]) => ({ clase, monto }));
}

/** El cotejo de cada orden que tocan esos documentos, con todas sus facturas. */
export async function cotejarDocumentos(
  { facturas, politicaDeCotejo }: DependenciasDeFacturas,
  operador: Operador,
  documentoIds: readonly string[],
): Promise<OrdenCotejada[]> {
  if (documentoIds.length === 0) return [];
  const tolerancias = { ...(await politicaDeCotejo.tolerancias(operador)), seIgnora: SE_IGNORA };
  const porOrden = new Map<string, LineaCotejada[]>();
  for (const cifras of await facturas.cifras(documentoIds)) {
    const linea = { cifras, cotejo: cotejoDeLinea(cifras, tolerancias) };
    porOrden.set(cifras.ordenId, [...(porOrden.get(cifras.ordenId) ?? []), linea]);
  }
  return [...porOrden].map(([ordenId, lineas]) => ({ ordenId, lineas, diferencias: sumadas(lineas, tolerancias) }));
}

/** Lo que de una línea se recibió para efectos de lo facturado, ya contadas las notas. */
export const recibidaYFacturada = ({ recibida, facturado }: CifrasDeLinea) => efectoDeLasNotas(recibida, facturado);
