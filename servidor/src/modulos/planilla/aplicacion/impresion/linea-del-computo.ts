import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { LineaDeReciboDto } from '../dto/recibo.dto.js';

const NATURALEZA_DE_LA_PRESTACION = {
  aguinaldo: 'aguinaldo',
  bono_14: 'bono_14',
  vacaciones: 'vacaciones_compensadas',
} as const;

/** La línea del recibo que paga esa prestación: lo que se paga es lo de la línea, que pudo ajustarse (§26.1). */
export const lineaDelComputo = <L extends LineaDeReciboDto>(
  computo: ComputoDeFiniquitoDto,
  lineas: readonly L[],
): L | undefined =>
  lineas.find(
    (linea) =>
      linea.naturaleza === NATURALEZA_DE_LA_PRESTACION[computo.prestacion] &&
      linea.periodoDePrestacion === computo.periodoDePrestacion,
  );
