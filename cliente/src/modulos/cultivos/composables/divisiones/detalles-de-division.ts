import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Division } from '../../servicios/divisiones.api';

/** Cómo se muestran los m² del servidor (en la unidad de la empresa). */
type MostrarSuperficie = (metrosCuadrados: string | null) => string;

/** El ciclo con el que se compara: el otro lado de la división. */
export interface OtroCiclo {
  id: string;
  codigo: string;
  /** Lo que es respecto de quien mira: «Ciclo nuevo» o «Ciclo de origen». */
  papel: string;
}

/** El otro ciclo de la división, visto desde `cicloId`. */
export const otroCicloDe = (division: Division, cicloId: string): OtroCiclo =>
  division.cicloDeOrigenId === cicloId
    ? { id: division.cicloNuevoId, codigo: division.cicloNuevoCodigo, papel: 'Ciclo nuevo' }
    : { id: division.cicloDeOrigenId, codigo: division.cicloDeOrigenCodigo, papel: 'Ciclo de origen' };

/** El título de la tarjeta: de qué ciclo salió cuál. */
export const tituloDeDivision = (division: Division): string =>
  `${division.cicloDeOrigenCodigo} → ${division.cicloNuevoCodigo}`;

/** Lo que muestra la tarjeta de una división: la fecha, lo que pasó y, si se deshizo, cuándo y por qué. */
export function detallesDeDivision(division: Division, mostrar: MostrarSuperficie): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Desde', valor: formatearFecha(division.fecha) },
    { etiqueta: 'Área que pasó', valor: mostrar(division.areaTrasladadaM2) },
    { etiqueta: 'Costo trasladado', valor: formatearMonto(division.monto) },
    { etiqueta: 'Área del origen antes', valor: mostrar(division.areaDelOrigenM2) },
  ];
  if (division.renglones.length) {
    const porRubro = division.renglones.map(({ rubroNombre, monto }) => `${rubroNombre}: ${formatearMonto(monto)}`);
    detalles.push({ etiqueta: 'Por rubro', valor: porRubro.join(' · '), largo: true });
  }
  if (division.estado === 'anulada') {
    const cuando = division.fechaDeAnulacion ? formatearFecha(division.fechaDeAnulacion) : '';
    detalles.push({
      etiqueta: 'Deshecha',
      valor: `${cuando}${division.motivoDeAnulacion ? `: ${division.motivoDeAnulacion}` : ''}`,
      largo: true,
    });
  }
  return detalles;
}
