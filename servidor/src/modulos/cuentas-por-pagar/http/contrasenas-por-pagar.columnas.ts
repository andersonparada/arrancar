import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  ReporteDeContrasenasPorPagarDto,
  TotalesDeContrasenasDto,
} from '../aplicacion/dto/reportes-de-proveedor.dto.js';
import { fechaLegible } from '../dominio/avisos.js';
import { agruparPorMoneda } from './columnas-de-reporte.js';

/** Una fila del Excel de R5: una contraseña, el total o una nota (fecha y filtro). */
export interface FilaExportadaDeContrasenas {
  seccion: string;
  contrasena: string;
  proveedor: string | null;
  /** La moneda de los montos de la fila. */
  moneda: string | null;
  fecha: string | null;
  pagoPrometido: string | null;
  diasDeAtraso: number | null;
  vence: string | null;
  documentosConSaldo: number | null;
  saldo: string | null;
  autorizado: string | null;
  sinAutorizar: string | null;
  comprometido: string | null;
  impresa: boolean | null;
  /** En una fila extranjera: el tipo de hoy y lo que su saldo vale en quetzales. */
  tipoDeCambio: string | null;
  equivalenteEnQuetzales: string | null;
}

const VACIA: Omit<FilaExportadaDeContrasenas, 'seccion' | 'contrasena'> = {
  proveedor: null,
  moneda: null,
  fecha: null,
  pagoPrometido: null,
  diasDeAtraso: null,
  vence: null,
  documentosConSaldo: null,
  saldo: null,
  autorizado: null,
  sinAutorizar: null,
  comprometido: null,
  impresa: null,
  tipoDeCambio: null,
  equivalenteEnQuetzales: null,
};

const totalDe = (moneda: string, totales: TotalesDeContrasenasDto): FilaExportadaDeContrasenas => ({
  ...VACIA,
  moneda,
  seccion: 'Total',
  contrasena: `${totales.cantidad} contraseñas`,
  saldo: totales.saldo,
  autorizado: totales.autorizado,
  sinAutorizar: totales.sinAutorizar,
});

const equivalenteDe = (
  seccion: ReporteDeContrasenasPorPagarDto['extranjeras'][number],
): FilaExportadaDeContrasenas => ({
  ...VACIA,
  moneda: 'GTQ',
  seccion: 'Equivalente en quetzales',
  contrasena: seccion.conversion.tipoDeCambio
    ? `Total de ${seccion.moneda} en quetzales al ${fechaLegible(seccion.conversion.fecha)}`
    : `Sin tipo de cambio (${seccion.moneda})`,
  tipoDeCambio: seccion.conversion.tipoDeCambio,
  equivalenteEnQuetzales: seccion.saldoEnQuetzales,
});

const filaDeContrasena = (fila: ReporteDeContrasenasPorPagarDto['filas'][number]): FilaExportadaDeContrasenas => ({
  ...VACIA,
  ...fila,
  seccion: 'Contraseñas',
  contrasena: fila.numero,
  proveedor: fila.proveedorNombre,
});

/** R5 en filas planas: las contraseñas, el total y, al final, el día y el filtro. */
export function aFilasExportadasDeContrasenas(reporte: ReporteDeContrasenasPorPagarDto): FilaExportadaDeContrasenas[] {
  const { totales } = reporte;
  return [
    ...agruparPorMoneda(reporte.filas.map(filaDeContrasena)),
    totalDe('GTQ', totales),
    ...reporte.extranjeras.flatMap((seccion) => [totalDe(seccion.moneda, seccion), equivalenteDe(seccion)]),
    {
      ...VACIA,
      seccion: 'Nota',
      contrasena: `Al ${fechaLegible(reporte.hoy)}, con pago prometido hasta el ${fechaLegible(reporte.pagoPrometidoHasta)}.`,
    },
  ];
}

const dinero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'decimal' });
const fecha = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'fecha' });

/** Las columnas del Excel de R5: solo se exporta, nunca se importa. */
export const columnasDeContrasenasPorPagar: Columna[] = [
  { clave: 'seccion', titulo: 'Sección', requerido: true, tipo: 'texto' },
  { clave: 'contrasena', titulo: 'Contraseña', requerido: true, tipo: 'texto' },
  { clave: 'proveedor', titulo: 'Proveedor', requerido: false, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  fecha('fecha', 'Fecha'),
  fecha('pagoPrometido', 'Pago prometido'),
  { clave: 'diasDeAtraso', titulo: 'Días de atraso', requerido: false, tipo: 'entero' },
  fecha('vence', 'Vence'),
  { clave: 'documentosConSaldo', titulo: 'Documentos con saldo', requerido: false, tipo: 'entero' },
  dinero('saldo', 'Saldo'),
  dinero('autorizado', 'Autorizado'),
  dinero('sinAutorizar', 'Sin autorizar'),
  dinero('comprometido', 'Comprometido'),
  { clave: 'impresa', titulo: 'Impresa', requerido: false, tipo: 'siNo' },
  { clave: 'tipoDeCambio', titulo: 'Tipo de cambio', requerido: false, tipo: 'texto' },
  dinero('equivalenteEnQuetzales', 'Equivalente en quetzales'),
];
