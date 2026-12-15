import type {
  FilaDelDiferencial,
  MetodoDelDiferencial,
  NaturalezaDeLaPartida,
  ReporteDelDiferencial,
  TotalesDelDiferencial,
} from '../../servicios/diferencial.api';
import { nombreDelMes } from './filtros-del-diferencial';

export const NATURALEZAS: Record<NaturalezaDeLaPartida, string> = {
  cuenta_bancaria: 'Cuenta bancaria',
  cuenta_por_pagar: 'Cuenta por pagar',
  saldo_a_favor: 'Saldo a favor',
  conversion: 'Conversión',
  reversion_por_anulacion: 'Reversión por anulación',
};

export const METODOS: Record<MetodoDelDiferencial, string> = {
  acumulativo: 'Acumulativo',
  reversion: 'Con reversión del cierre anterior',
};

/** Los centavos del servidor como monto para darle formato. */
export const deCentavos = (centavos: number): number => centavos / 100;

/** `ganancia`, `perdida` o `neutro` según el signo: el color nunca es la única señal. */
export const signoDelResultado = (centavos: number): 'ganancia' | 'perdida' | 'neutro' => {
  if (centavos > 0) return 'ganancia';
  return centavos < 0 ? 'perdida' : 'neutro';
};

/** Si la empresa usa el método con reversión, el reporte muestra esa columna. */
export const conReversion = (reporte: Pick<ReporteDelDiferencial, 'metodo'>): boolean => reporte.metodo === 'reversion';

/** Las líneas que salen solo en papel bajo el título: mes, moneda y método. */
export function lineasDeImpresion(reporte: ReporteDelDiferencial): string[] {
  return [
    `Mes: ${nombreDelMes(reporte.mes)}`,
    `Moneda: ${reporte.moneda ?? 'todas'}`,
    `Método: ${METODOS[reporte.metodo]}`,
  ];
}

/** Las cifras de arriba del reporte, en quetzales; la reversión solo con ese método. */
export function cifrasDelReporte(
  totales: TotalesDelDiferencial,
  conReversionDelCierre: boolean,
  monto: (valor: number) => string,
): Array<{ etiqueta: string; valor: string; destacado?: boolean }> {
  const de = (centavos: number): string => monto(deCentavos(centavos));
  return [
    { etiqueta: 'Realizado', valor: de(totales.realizadoCentavos) },
    { etiqueta: 'No realizado', valor: de(totales.noRealizadoCentavos) },
    ...(conReversionDelCierre
      ? [{ etiqueta: 'Reversión del cierre anterior', valor: de(totales.reversionCentavos) }]
      : []),
    { etiqueta: 'Ganancias', valor: de(totales.gananciasCentavos) },
    { etiqueta: 'Pérdidas', valor: de(totales.perdidasCentavos) },
    { etiqueta: 'Resultado del mes', valor: de(totales.resultadoCentavos), destacado: true },
  ];
}

/** Las sugerencias fiscales de una fila, ya redactadas («Realizado: …»); vacías si no hay. */
export function tratosDeLaFila(fila: FilaDelDiferencial): string[] {
  const tratos: string[] = [];
  if (fila.sugerenciaDelRealizado) tratos.push(`Realizado: ${fila.sugerenciaDelRealizado.texto}`);
  if (fila.sugerenciaDelNoRealizado) tratos.push(`No realizado: ${fila.sugerenciaDelNoRealizado.texto}`);
  return tratos;
}
