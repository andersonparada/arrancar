import { aDiezmilesimas } from './dosis.js';

/** Una recomendación que no impide guardar la aplicación (CU-P12). */
export interface AvisoDeAplicacionDominio {
  codigo: 'carencia' | 'dosis_mayor_que_la_recomendada';
  mensaje: string;
}

/** Un insumo aplicado con su dosis y la que recomienda su ficha, por hectárea y en la misma unidad base. */
export interface InsumoParaAvisar {
  nombre: string;
  dosisPorHectarea: string | null;
  dosisRecomendada: string | null;
}

/** `2027-01-14` como `14/01/2027`. */
function enFormatoLocal(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

function avisoDeDosis(insumo: InsumoParaAvisar): AvisoDeAplicacionDominio | null {
  const { dosisPorHectarea, dosisRecomendada } = insumo;
  if (dosisPorHectarea === null || dosisRecomendada === null) return null;
  if (aDiezmilesimas(dosisPorHectarea) <= aDiezmilesimas(dosisRecomendada)) return null;
  return {
    codigo: 'dosis_mayor_que_la_recomendada',
    mensaje: `La dosis de ${insumo.nombre} (${dosisPorHectarea} por hectárea) es mayor que la recomendada (${dosisRecomendada}).`,
  };
}

/**
 * Los avisos de una aplicación: hasta cuándo no se cosecha (la carencia) y cada insumo con una dosis mayor que la
 * recomendada en su ficha. Cosechar antes de la carencia lo avisa o lo bloquea la cosecha (CU-7).
 */
export function avisosDeAplicacion(entrada: {
  carenciaHasta: string | null;
  insumos: readonly InsumoParaAvisar[];
}): AvisoDeAplicacionDominio[] {
  const avisos: AvisoDeAplicacionDominio[] = [];
  if (entrada.carenciaHasta !== null)
    avisos.push({ codigo: 'carencia', mensaje: `No cosechar antes del ${enFormatoLocal(entrada.carenciaHasta)}.` });
  for (const insumo of entrada.insumos) {
    const aviso = avisoDeDosis(insumo);
    if (aviso) avisos.push(aviso);
  }
  return avisos;
}
