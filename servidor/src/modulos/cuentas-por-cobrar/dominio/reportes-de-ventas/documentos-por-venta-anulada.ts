import type { DocumentoPorVentaAnuladaLeido } from './filas-leidas.js';
import { fecha, siNo, texto, totalEntero, type CuerpoDeReporte } from './reporte.js';

/** Los ajustes y salidas especiales «por venta anulada» que luego se anularon (VCJ-4j). */
export function armarDocumentosPorVentaAnulada(documentos: readonly DocumentoPorVentaAnuladaLeido[]): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('documentos', 'Documentos anulados', documentos.length),
      totalEntero('sinReemplazo', 'Sin otro registrado', documentos.filter((d) => !d.seRegistroOtro).length),
    ],
    secciones: [
      {
        clave: 'documentos',
        titulo: 'Documentos por venta anulada que se anularon',
        columnas: [
          texto('numeroDeVenta', 'Venta'),
          fecha('fechaDeAnulacionDeLaVenta', 'Venta anulada'),
          texto('clase', 'Documento'),
          texto('documento', 'Número'),
          fecha('fechaDeAnulacion', 'Anulado'),
          texto('anuladoPor', 'Anuló'),
          texto('motivo', 'Motivo'),
          siNo('seRegistroOtro', 'Se registró otro'),
        ],
        filas: documentos.map((d) => ({ ...d })),
      },
    ],
  };
}
