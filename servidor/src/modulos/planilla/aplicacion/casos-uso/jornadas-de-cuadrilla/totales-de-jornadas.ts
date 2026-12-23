import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { JornadaDeCuadrillaDto, TotalesDeJornadas } from '../../dto/jornada-de-cuadrilla.dto.js';

const sumar = (textos: Array<string | null>) => textos.reduce((suma, texto) => suma + aCentavos(texto ?? '0'), 0);

function unidadesPorNombre(jornadas: JornadaDeCuadrillaDto[]): TotalesDeJornadas['unidades'] {
  const totales = new Map<string, number>();
  for (const { unidad, unidades } of jornadas) {
    if (unidad === null || unidades === null) continue;
    totales.set(unidad, (totales.get(unidad) ?? 0) + aCentavos(unidades));
  }
  return [...totales].map(([unidad, cantidad]) => ({ unidad, cantidad: deCentavos(cantidad) }));
}

/** Los totales de las jornadas vigentes de la lista: con el filtro de un contratista, lo que se revisa contra su factura. */
export function totalesDeJornadas(lista: JornadaDeCuadrillaDto[]): TotalesDeJornadas {
  const vigentes = lista.filter(({ estado }) => estado === 'vigente');
  const conMonto = vigentes.filter(({ montoEsperado }) => montoEsperado !== null);
  return {
    personas: vigentes.reduce((suma, { personas }) => suma + personas, 0),
    jornales: deCentavos(sumar(vigentes.map(({ jornales }) => jornales))),
    unidades: unidadesPorNombre(vigentes),
    montoEsperado: conMonto.length === 0 ? null : deCentavos(sumar(conMonto.map((j) => j.montoEsperado))),
  };
}
