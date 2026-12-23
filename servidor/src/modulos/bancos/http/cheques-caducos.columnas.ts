import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  ChequeEnCirculacionDto,
  ReporteDeChequesCaducosDto,
} from '../aplicacion/dto/cheque-en-circulacion.dto.js';
import { nombreDelModulo } from '../dominio/conceptos-reservados.js';

/** Una fila del Excel de cheques caducos, con lo booleano y el origen ya en texto. */
export interface FilaExportadaDeChequeCaduco {
  cuentaBancariaNombre: string;
  serie: string | null;
  numero: number;
  fecha: string;
  diasDeAntiguedad: number;
  beneficiario: string | null;
  moneda: string;
  monto: string;
  equivalenteEnQuetzales: string;
  mesConciliado: string;
  origen: string;
}

function textoDelOrigen({ origen, moduloDeOrigen }: ChequeEnCirculacionDto): string {
  if (origen === 'apertura') return 'Carga inicial';
  return moduloDeOrigen ? nombreDelModulo(moduloDeOrigen) : 'Suelto';
}

const aFilaExportada = (cheque: ChequeEnCirculacionDto): FilaExportadaDeChequeCaduco => ({
  cuentaBancariaNombre: cheque.cuentaBancariaNombre,
  serie: cheque.serie,
  numero: cheque.numero,
  fecha: cheque.fecha,
  diasDeAntiguedad: cheque.diasDeAntiguedad,
  beneficiario: cheque.beneficiario,
  moneda: cheque.moneda,
  monto: cheque.monto,
  equivalenteEnQuetzales: cheque.montoEnQuetzales,
  mesConciliado: cheque.mesConciliado ? 'Sí' : 'No',
  origen: textoDelOrigen(cheque),
});

/** El reporte en filas planas para Excel: una por cheque. */
export const aFilasExportadasDeChequesCaducos = ({ cheques }: ReporteDeChequesCaducosDto) =>
  cheques.map(aFilaExportada);

/** Las columnas del Excel de cheques caducos: solo se exporta, nunca se importa. */
export const columnasDelReporteDeChequesCaducos: Columna[] = [
  { clave: 'cuentaBancariaNombre', titulo: 'Cuenta', requerido: true, tipo: 'texto' },
  { clave: 'serie', titulo: 'Serie', requerido: false, tipo: 'texto' },
  { clave: 'numero', titulo: 'Número de cheque', requerido: true, tipo: 'entero' },
  { clave: 'fecha', titulo: 'Fecha', requerido: true, tipo: 'fecha' },
  { clave: 'diasDeAntiguedad', titulo: 'Días de antigüedad', requerido: true, tipo: 'entero' },
  { clave: 'beneficiario', titulo: 'Beneficiario', requerido: false, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: true, tipo: 'texto' },
  { clave: 'monto', titulo: 'Monto', requerido: true, tipo: 'decimal' },
  { clave: 'equivalenteEnQuetzales', titulo: 'Equivalente en quetzales', requerido: true, tipo: 'decimal' },
  { clave: 'mesConciliado', titulo: 'Mes conciliado', requerido: true, tipo: 'texto' },
  { clave: 'origen', titulo: 'Origen', requerido: true, tipo: 'texto' },
];
