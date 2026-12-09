import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  FilaDeNotaSinAplicarDto,
  ReporteDeNotasSinAplicarDto,
} from '../aplicacion/dto/reportes-de-efectivo.dto.js';
import { fechaLegible } from '../dominio/avisos.js';
import { agruparPorMoneda, dinero, entero, fecha, seccion, siNo, texto } from './columnas-de-reporte.js';

/** Una fila del Excel de R11: una nota, el total o una nota de texto (corte y leyendas). */
export interface FilaExportadaDeNotas {
  seccion: string;
  cuenta: string | null;
  fecha: string | null;
  numero: number | null;
  referencia: string | null;
  /** La moneda de la cuenta: `monto`, `aplicado` y `disponible` están en ella. */
  moneda: string | null;
  monto: string | null;
  aplicado: string | null;
  disponible: string | null;
  diasSinAplicar: number | null;
  conciliada: boolean | null;
  /** En una fila extranjera: el tipo del corte y lo que su disponible vale en quetzales. */
  tipoDeCambio: string | null;
  equivalenteEnQuetzales: string | null;
}

const VACIA: FilaExportadaDeNotas = {
  seccion: '',
  cuenta: null,
  fecha: null,
  numero: null,
  referencia: null,
  moneda: null,
  monto: null,
  aplicado: null,
  disponible: null,
  diasSinAplicar: null,
  conciliada: null,
  tipoDeCambio: null,
  equivalenteEnQuetzales: null,
};

const nota = (mensaje: string): FilaExportadaDeNotas => ({ ...VACIA, seccion: 'Nota', cuenta: mensaje });

const filaDeNota = (fila: FilaDeNotaSinAplicarDto): FilaExportadaDeNotas => ({
  ...VACIA,
  seccion: 'Notas',
  cuenta: fila.cuenta,
  fecha: fila.fecha,
  numero: fila.numero,
  referencia: fila.referencia,
  moneda: fila.moneda,
  monto: fila.monto,
  aplicado: fila.aplicado,
  disponible: fila.disponible,
  diasSinAplicar: fila.diasSinAplicar,
  conciliada: fila.conciliada,
  tipoDeCambio: fila.tipoDeCambio,
  equivalenteEnQuetzales: fila.equivalenteEnQuetzales,
});

/** El total de las notas de una moneda (cantidad, monto, aplicado y disponible). */
function filaDeTotal(moneda: string, total: ReporteDeNotasSinAplicarDto['total']): FilaExportadaDeNotas {
  return {
    ...VACIA,
    seccion: 'Total',
    moneda,
    cuenta: `${total.cantidad} notas`,
    monto: total.monto,
    aplicado: total.aplicado,
    disponible: total.disponible,
  };
}

/** R11 en filas planas: las notas, el total de quetzales y el de cada moneda extranjera con su equivalente, y las leyendas. */
export function aFilasExportadasDeNotas(reporte: ReporteDeNotasSinAplicarDto): FilaExportadaDeNotas[] {
  return [
    ...agruparPorMoneda(reporte.filas.map(filaDeNota)),
    filaDeTotal('GTQ', reporte.total),
    ...reporte.extranjeras.flatMap((total) => [
      filaDeTotal(total.moneda, total),
      {
        ...VACIA,
        seccion: `Equivalente en quetzales al ${fechaLegible(total.conversion.fecha)}`,
        moneda: 'GTQ',
        cuenta: total.conversion.tipoDeCambio
          ? `Total de ${total.moneda} en quetzales`
          : `Sin tipo de cambio (${total.moneda})`,
        tipoDeCambio: total.conversion.tipoDeCambio,
        equivalenteEnQuetzales: total.disponibleEnQuetzales,
      },
    ]),
    nota(`Notas de débito para proveedores sin aplicar al ${fechaLegible(reporte.corte)}.`),
    ...reporte.avisos.map(({ mensaje }) => nota(mensaje)),
    ...reporte.leyendas.map(nota),
  ];
}

/** Las columnas del Excel de R11: solo se exporta, nunca se importa. */
export const columnasDeNotasSinAplicar: Columna[] = [
  seccion,
  { clave: 'cuenta', titulo: 'Cuenta', requerido: true, tipo: 'texto' },
  fecha('fecha', 'Fecha'),
  entero('numero', 'Número'),
  texto('referencia', 'Referencia'),
  texto('moneda', 'Moneda'),
  dinero('monto', 'Monto'),
  dinero('aplicado', 'Aplicado'),
  dinero('disponible', 'Disponible'),
  entero('diasSinAplicar', 'Días sin aplicar'),
  siNo('conciliada', 'Conciliada'),
  texto('tipoDeCambio', 'Tipo de cambio'),
  dinero('equivalenteEnQuetzales', 'Equivalente en quetzales'),
];
