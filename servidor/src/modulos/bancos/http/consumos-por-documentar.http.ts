import { z } from 'zod';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  ConsumoPorDocumentarDto,
  ReporteDeConsumosPorDocumentarDto,
} from '../aplicacion/dto/consumo-por-documentar.dto.js';

/** Filtro del reporte: una tarjeta y las fechas del cargo (`AAAA-MM-DD`, incluidas). */
export const esquemaFiltroDeConsumosPorDocumentar = z.object({
  cuentaBancariaId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});

export type FiltroDeConsumosPorDocumentarSolicitado = z.infer<typeof esquemaFiltroDeConsumosPorDocumentar>;

/** Una fila del Excel de consumos por documentar. */
export interface FilaExportadaDeConsumo {
  cuentaBancariaNombre: string;
  fecha: string;
  diasSinDocumentar: number;
  beneficiario: string | null;
  referencia: string | null;
  monto: string;
  conciliado: string;
  observaciones: string | null;
}

const aFilaExportada = (consumo: ConsumoPorDocumentarDto): FilaExportadaDeConsumo => ({
  cuentaBancariaNombre: consumo.cuentaBancariaNombre,
  fecha: consumo.fecha,
  diasSinDocumentar: consumo.diasSinDocumentar,
  beneficiario: consumo.beneficiario,
  referencia: consumo.referencia,
  monto: consumo.monto,
  conciliado: consumo.conciliado ? 'Sí' : 'No',
  observaciones: consumo.observaciones,
});

/** El reporte en filas planas para Excel: una por consumo. */
export const aFilasExportadasDeConsumos = ({ consumos }: ReporteDeConsumosPorDocumentarDto) =>
  consumos.map(aFilaExportada);

/** Las columnas del Excel de consumos por documentar: solo se exporta, nunca se importa. */
export const columnasDelReporteDeConsumos: Columna[] = [
  { clave: 'cuentaBancariaNombre', titulo: 'Tarjeta', requerido: true, tipo: 'texto' },
  { clave: 'fecha', titulo: 'Fecha', requerido: true, tipo: 'fecha' },
  { clave: 'diasSinDocumentar', titulo: 'Días sin documentar', requerido: true, tipo: 'entero' },
  { clave: 'beneficiario', titulo: 'Comercio', requerido: false, tipo: 'texto' },
  { clave: 'referencia', titulo: 'Referencia', requerido: false, tipo: 'texto' },
  { clave: 'monto', titulo: 'Monto', requerido: true, tipo: 'decimal' },
  { clave: 'conciliado', titulo: 'Conciliado', requerido: true, tipo: 'texto' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
