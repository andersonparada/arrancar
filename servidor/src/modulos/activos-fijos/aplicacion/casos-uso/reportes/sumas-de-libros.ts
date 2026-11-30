import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cifrasDeLibros, type EntradaDeLibros } from '../../../dominio/reportes/cifras-de-libros.js';
import type { SumasDeLibrosDto } from '../../dto/reportes.dto.js';

/** Las cifras de los dos libros de uno o varios activos, sumadas, con dos decimales. */
export function sumasDeLibros(filas: readonly EntradaDeLibros[]): SumasDeLibrosDto {
  const suma: EntradaDeLibros = {
    costoCentavos: 0,
    baseFiscalCentavos: 0,
    acumuladaContableCentavos: 0,
    acumuladaFiscalCentavos: 0,
  };
  for (const fila of filas) {
    suma.costoCentavos += fila.costoCentavos;
    suma.baseFiscalCentavos += fila.baseFiscalCentavos;
    suma.acumuladaContableCentavos += fila.acumuladaContableCentavos;
    suma.acumuladaFiscalCentavos += fila.acumuladaFiscalCentavos;
  }
  const cifras = cifrasDeLibros(suma);
  return {
    costo: deCentavos(suma.costoCentavos),
    depreciacionAcumuladaContable: deCentavos(suma.acumuladaContableCentavos),
    valorEnLibros: deCentavos(cifras.valorEnLibrosCentavos),
    baseFiscal: deCentavos(suma.baseFiscalCentavos),
    depreciacionAcumuladaFiscal: deCentavos(suma.acumuladaFiscalCentavos),
    valorFiscalPorDepreciar: deCentavos(cifras.valorFiscalPorDepreciarCentavos),
  };
}
