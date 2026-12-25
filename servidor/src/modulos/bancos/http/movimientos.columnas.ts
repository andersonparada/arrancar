import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { FilaDelReporte } from '../aplicacion/calculo-de-reporte-de-movimientos.js';
import { mesEnTexto } from './saldos-por-cuenta.columnas.js';

/** Una fila ya lista para su celda en Excel: el débito y el crédito separados, y el tipo y el estado en texto. */
export interface FilaExportadaDelReporte {
  fecha: string;
  cuentaBancariaNombre: string | null;
  moneda: string;
  tipoTexto: string;
  conceptoNombre: string;
  numeroDeNota: string | null;
  numeroDeCheque: number | null;
  referencia: string | null;
  beneficiario: string | null;
  terceroNombre: string | null;
  debito: string | null;
  credito: string | null;
  tipoDeCambio: string | null;
  equivalenteEnQuetzales: string | null;
  saldo: string | null;
  conciliadoEn: string | null;
  estado: string | null;
}

const TEXTO_DEL_TIPO: Record<FilaDelReporte['tipo'], string> = {
  credito: 'Nota de crédito',
  debito: 'Nota de débito',
  cheque: 'Cheque',
};

/** Lo mismo que muestra la pantalla: Anulado, Revertido (tiene su inverso) o Reversión (es el inverso); si no, vacío. */
export function estadoEnTexto({
  anuladoEn,
  revertidoEn,
  revierteAId,
}: Pick<FilaDelReporte, 'anuladoEn' | 'revertidoEn' | 'revierteAId'>): string | null {
  if (anuladoEn) return 'Anulado';
  if (revertidoEn) return 'Revertido';
  return revierteAId ? 'Reversión' : null;
}

/** El número del comprobante como se ve en pantalla: `2026-15` si se reinicia por año y `15` si no; `null` si no lleva. */
export function numeroEnTexto({
  numero,
  anioDeNumero,
}: Pick<FilaDelReporte, 'numero' | 'anioDeNumero'>): string | null {
  if (numero === null) return null;
  return anioDeNumero > 0 ? `${anioDeNumero}-${numero}` : String(numero);
}

/** El reporte solo exporta (es lectura): débito y crédito en columnas separadas, como se ve en pantalla. */
export const aFilaExportadaDelReporte = (fila: FilaDelReporte): FilaExportadaDelReporte => ({
  fecha: fila.fecha,
  cuentaBancariaNombre: fila.cuentaBancariaNombre,
  moneda: fila.moneda,
  tipoTexto: TEXTO_DEL_TIPO[fila.tipo],
  conceptoNombre: fila.conceptoNombre,
  numeroDeNota: numeroEnTexto(fila),
  numeroDeCheque: fila.numeroDeCheque,
  referencia: fila.referencia,
  beneficiario: fila.beneficiario,
  terceroNombre: fila.terceroNombre,
  debito: fila.tipo === 'credito' ? null : fila.monto,
  credito: fila.tipo === 'credito' ? fila.monto : null,
  tipoDeCambio: fila.moneda === MONEDA_BASE ? null : fila.tipoDeCambio,
  equivalenteEnQuetzales: fila.moneda === MONEDA_BASE ? null : fila.montoEnQuetzales,
  saldo: fila.saldo,
  conciliadoEn: mesEnTexto(fila.conciliadoEn),
  estado: estadoEnTexto(fila),
});

/** Las columnas del Excel del reporte de movimientos: solo se exporta, nunca se importa. */
export const columnasDelReporteDeMovimientos: Columna[] = [
  { clave: 'fecha', titulo: 'Fecha', requerido: true, tipo: 'fecha' },
  { clave: 'cuentaBancariaNombre', titulo: 'Cuenta', requerido: false, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  { clave: 'tipoTexto', titulo: 'Tipo', requerido: true, tipo: 'texto' },
  { clave: 'conceptoNombre', titulo: 'Concepto', requerido: false, tipo: 'texto' },
  { clave: 'numeroDeNota', titulo: 'No.', requerido: false, tipo: 'texto' },
  { clave: 'numeroDeCheque', titulo: 'Número de cheque', requerido: false, tipo: 'entero' },
  { clave: 'referencia', titulo: 'Referencia', requerido: false, tipo: 'texto' },
  { clave: 'beneficiario', titulo: 'Beneficiario u origen', requerido: false, tipo: 'texto' },
  { clave: 'terceroNombre', titulo: 'Tercero', requerido: false, tipo: 'texto', requiereModulo: 'terceros' },
  { clave: 'debito', titulo: 'Débito', requerido: false, tipo: 'decimal' },
  { clave: 'credito', titulo: 'Crédito', requerido: false, tipo: 'decimal' },
  { clave: 'tipoDeCambio', titulo: 'Tipo de cambio', requerido: false, tipo: 'decimal' },
  { clave: 'equivalenteEnQuetzales', titulo: 'Equivalente en quetzales', requerido: false, tipo: 'decimal' },
  { clave: 'saldo', titulo: 'Saldo', requerido: false, tipo: 'decimal' },
  { clave: 'conciliadoEn', titulo: 'Conciliado en', requerido: false, tipo: 'texto' },
  { clave: 'estado', titulo: 'Estado', requerido: false, tipo: 'texto' },
];
