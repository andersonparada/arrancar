import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { columna } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

/** Lo del Libro de compras y de Bancos que sigue sin cargarse a un ciclo o a la bolsa, según lo que el usuario ve. */
export function seccionDeLineasSinAsignar(
  filas: FilaDeReporte[],
  ofrece: { libro: boolean; bancos: boolean },
): SeccionLeida {
  const sinVer = [...(ofrece.libro ? [] : ['Libro de compras']), ...(ofrece.bancos ? [] : ['Bancos'])];
  return {
    clave: 'sin-asignar',
    titulo: 'Líneas del período sin asignar',
    columnas: [
      columna('origen', 'Origen'),
      columna('fecha', 'Fecha', 'fecha'),
      columna('documento', 'Documento'),
      columna('tercero', 'Proveedor o beneficiario'),
      columna('concepto', 'Concepto'),
      columna('porAsignar', 'Por asignar', 'dinero'),
    ],
    filas,
    sumar: ['porAsignar'],
    rotuloDeTotales: sinVer.length > 0 ? 'Total de lo que usted ve' : undefined,
    notas: sinVer.length > 0 ? [`No incluye ${sinVer.join(' ni ')}: no están activos o usted no los puede ver.`] : [],
  };
}
