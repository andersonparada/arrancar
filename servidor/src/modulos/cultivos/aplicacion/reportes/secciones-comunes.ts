import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';
import { columna } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

/** Lo que la sección de líneas sin asignar puede leer del Libro de compras y de Bancos. */
export const lineasQueSeOfrecen = (vista: VistaDeReporte) => ({
  libro: vista.libro === 'permitido',
  bancos: vista.bancos === 'permitido',
});

/**
 * Lo del Libro de compras y de Bancos que sigue sin cargarse a un ciclo o a la bolsa, según lo que el usuario ve. Con los
 * dos módulos apagados no hay sección; la nota solo nombra los que están activos y el usuario no puede ver.
 */
export function seccionesDeLineasSinAsignar(filas: FilaDeReporte[], vista: VistaDeReporte): SeccionLeida[] {
  if (vista.libro === 'modulo_apagado' && vista.bancos === 'modulo_apagado') return [];
  const sinVer = [
    ...(vista.libro === 'sin_permiso' ? ['Libro de compras'] : []),
    ...(vista.bancos === 'sin_permiso' ? ['Bancos'] : []),
  ];
  return [
    {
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
      notas: sinVer.length > 0 ? [`No incluye ${sinVer.join(' ni ')}: usted no los puede ver.`] : [],
    },
  ];
}
