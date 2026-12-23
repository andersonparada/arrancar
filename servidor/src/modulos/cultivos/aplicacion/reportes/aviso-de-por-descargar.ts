import type { VentasPorDescargar } from '../puertos/reportes.js';

const quetzales = (monto: string): string =>
  `Q${Number(monto).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Sin este aviso el reporte parecería completo mientras falta mercadería por registrar. */
export function avisoDePorDescargar(pendientes: VentasPorDescargar | null): string[] {
  if (!pendientes || pendientes.ventas === 0) return [];
  const { ventas, total } = pendientes;
  return ventas === 1
    ? [`Falta 1 venta por ${quetzales(total)} que está por descargar. Entrará aquí cuando se registre su mercadería.`]
    : [
        `Faltan ${ventas} ventas por ${quetzales(total)} que están por descargar. Entrarán aquí cuando se registre su mercadería.`,
      ];
}
