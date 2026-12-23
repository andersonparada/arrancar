import { fechaDeEfectoDeNota } from './fecha-de-efecto-de-nota.js';
import { fechaEnTexto } from './fecha-en-texto.js';
import type { LineaCapitalizable } from './linea-capitalizable.js';

interface Momento {
  fechaDeInicio: string | null;
  hoy: string;
}

/**
 * Lo que conviene saber al devolver una línea a la bandeja (AF-3d). Solo una nota de crédito sin marca tiene algo que
 * decir: entra a la bandeja por los costos de su factura, y no se aplica a un activo antes de su fecha de efecto.
 */
export function avisosDeDevolucion(
  linea: LineaCapitalizable & { documento: string },
  { fechaDeInicio, hoy }: Momento,
): string[] {
  if (linea.tipoDeDocumento !== 'nota_de_credito' || linea.esActivoFijo) return [];
  if (!linea.facturaCapitalizada)
    return [
      `La factura de la nota de crédito ${linea.documento} ya no está en ningún activo: la línea no aparece en ` +
        '«Por capitalizar».',
    ];
  const { fecha } = fechaDeEfectoDeNota(linea.fechaEmision, fechaDeInicio);
  return fecha > hoy
    ? [`La nota de crédito ${linea.documento} se puede aplicar a un activo desde el ${fechaEnTexto(fecha)}.`]
    : [];
}
