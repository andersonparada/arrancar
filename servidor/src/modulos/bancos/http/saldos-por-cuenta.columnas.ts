import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  MesDeConciliacionDto,
  ReporteDeSaldosPorCuentaDto,
  SaldoDeCuentaDto,
  TotalDeSaldosDto,
  TotalesDeUnaMonedaDto,
} from '../aplicacion/dto/saldos-por-cuenta.dto.js';

/** Una fila del Excel: una cuenta o el total de un lado (Bancos o Sobregiros bancarios), sin compensar. */
export interface FilaExportadaDeSaldos {
  cuenta: string;
  moneda: string | null;
  banco: string | null;
  numero: string | null;
  saldoEnLibros: string | null;
  chequesPosfechados: string | null;
  disponible: string | null;
  chequesEnCirculacion: string | null;
  depositosEnTransito: string | null;
  debitosEnTransito: string | null;
  erroresDelBanco: string | null;
  saldoSegunBanco: string | null;
  ultimaConciliacion: string | null;
  atrasada: boolean | null;
  observacion: string | null;
}

const SIN_CONCILIAR = 'Sin conciliar todavía';

const OBSERVACION_DE_FONDOS = 'Fondos insuficientes para los posfechados';

/** `mm/aaaa`, como se ve en pantalla. */
export const mesEnTexto = (mes: MesDeConciliacionDto | null): string | null =>
  mes ? `${String(mes.mes).padStart(2, '0')}/${mes.anio}` : null;

const deCuenta = (cuenta: SaldoDeCuentaDto): FilaExportadaDeSaldos => ({
  cuenta: cuenta.cuentaBancariaNombre,
  moneda: cuenta.moneda,
  banco: cuenta.bancoNombre,
  numero: cuenta.numero,
  saldoEnLibros: cuenta.saldoEnLibros,
  chequesPosfechados: cuenta.chequesPosfechados,
  disponible: cuenta.disponible,
  chequesEnCirculacion: cuenta.chequesEnCirculacion.monto,
  depositosEnTransito: cuenta.depositosEnTransito.monto,
  debitosEnTransito: cuenta.debitosEnTransito.monto,
  erroresDelBanco: cuenta.erroresDelBanco.monto,
  // Sin ninguna conciliación la cifra no dice nada (un cero parece un descuadre): se dice que falta conciliar.
  saldoSegunBanco: cuenta.ultimaConciliacion ? cuenta.saldoSegunBanco : null,
  ultimaConciliacion: mesEnTexto(cuenta.ultimaConciliacion) ?? SIN_CONCILIAR,
  atrasada: cuenta.atrasada,
  observacion: cuenta.fondosInsuficientes ? OBSERVACION_DE_FONDOS : null,
});

const deTotal = (nombre: string, total: TotalDeSaldosDto, moneda: string | null = null): FilaExportadaDeSaldos => ({
  cuenta: nombre,
  moneda,
  banco: null,
  numero: null,
  saldoEnLibros: total.saldoEnLibros,
  chequesPosfechados: total.chequesPosfechados,
  disponible: total.disponible,
  chequesEnCirculacion: null,
  depositosEnTransito: null,
  debitosEnTransito: null,
  erroresDelBanco: null,
  saldoSegunBanco: null,
  ultimaConciliacion: null,
  atrasada: null,
  observacion: null,
});

/** El renglón de la nota: solo texto, sin cifras ni «Atrasada». */
const deNota = (nota: string): FilaExportadaDeSaldos => ({
  ...deTotal('Nota', { cantidadDeCuentas: 0, saldoEnLibros: '0.00', chequesPosfechados: '0.00', disponible: '0.00' }),
  saldoEnLibros: null,
  chequesPosfechados: null,
  disponible: null,
  observacion: nota,
});

/** Los totales de una moneda; los de tarjetas solo salen si hay tarjetas de ese lado. Fuera de quetzales llevan la moneda. */
function totalesDeUnaMoneda(totales: TotalesDeUnaMonedaDto): FilaExportadaDeSaldos[] {
  const { moneda } = totales;
  const sufijo = moneda === MONEDA_BASE ? '' : ` (${moneda})`;
  const marca = moneda === MONEDA_BASE ? null : moneda;
  const tarjetas = [
    { nombre: 'Total Tarjetas de crédito (saldo por pagar)', total: totales.tarjetas },
    { nombre: 'Total Tarjetas de crédito con saldo a favor', total: totales.tarjetasConSaldoAFavor },
  ].filter(({ total }) => total.cantidadDeCuentas > 0);
  const depositos = [
    { nombre: 'Total Bancos', total: totales.bancos },
    { nombre: 'Total Sobregiros bancarios', total: totales.sobregiros },
  ].filter(({ total }) => moneda === MONEDA_BASE || total.cantidadDeCuentas > 0);
  return [
    ...depositos.map(({ nombre, total }) => deTotal(`${nombre}${sufijo}`, total, marca)),
    ...tarjetas.map(({ nombre, total }) => deTotal(`${nombre}${sufijo}`, total, marca)),
  ];
}

/** Las cuentas y, al final, los totales sin compensar de cada moneda; la última fila repite la nota del disponible. */
export const aFilasExportadasDeSaldos = (reporte: ReporteDeSaldosPorCuentaDto): FilaExportadaDeSaldos[] => [
  ...reporte.cuentas.map(deCuenta),
  ...reporte.porMoneda.flatMap(totalesDeUnaMoneda),
  deNota(reporte.nota),
];

const decimal = (clave: keyof FilaExportadaDeSaldos, titulo: string, requerido = false): Columna => ({
  clave,
  titulo,
  requerido,
  tipo: 'decimal',
});

/** Las columnas del Excel de saldos por cuenta: solo se exporta, nunca se importa. */
export const columnasDeSaldosPorCuenta: Columna[] = [
  { clave: 'cuenta', titulo: 'Cuenta', requerido: true, tipo: 'texto' },
  { clave: 'banco', titulo: 'Banco', requerido: false, tipo: 'texto' },
  { clave: 'numero', titulo: 'Número', requerido: false, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  decimal('saldoEnLibros', 'Saldo en libros', true),
  decimal('chequesPosfechados', 'Cheques posfechados', true),
  decimal('disponible', 'Disponible', true),
  decimal('chequesEnCirculacion', 'Cheques en circulación'),
  decimal('depositosEnTransito', 'Depósitos en tránsito'),
  decimal('debitosEnTransito', 'Débitos en tránsito'),
  decimal('erroresDelBanco', 'Errores del banco (neto)'),
  decimal('saldoSegunBanco', 'Saldo según el banco'),
  { clave: 'ultimaConciliacion', titulo: 'Última conciliación', requerido: false, tipo: 'texto' },
  { clave: 'atrasada', titulo: 'Atrasada', requerido: false, tipo: 'siNo' },
  { clave: 'observacion', titulo: 'Observación', requerido: false, tipo: 'texto' },
];
