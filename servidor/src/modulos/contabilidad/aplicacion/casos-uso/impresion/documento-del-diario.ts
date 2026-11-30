import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { BloqueImpreso, DocumentoImpreso, FilaImpresa } from '../../../dominio/impresion/documento-impreso.js';
import type { PartidaDelDiarioDto } from '../../dto/reporte.dto.js';
import {
  columna,
  descripcionDelRango,
  fechaCorta,
  fila,
  monto,
  montoOVacio,
  nombreDelMes,
} from './formato-de-impresion.js';

export interface DatosDelDiario {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  partidas: readonly PartidaDelDiarioDto[];
}

const COLUMNAS_DEL_DETALLE = [
  columna('Fecha', 7),
  columna('N.º Diario', 6),
  columna('Partida', 6),
  columna('Cuenta', 29),
  columna('Concepto', 30),
  columna('Debe', 11, 'right'),
  columna('Haber', 11, 'right'),
];

function filasDeLaPartida(partida: PartidaDelDiarioDto): FilaImpresa[] {
  const estilo = partida.anulada ? 'anulada' : 'normal';
  const glosa = partida.anulada ? `${partida.glosa} (ANULADA)` : partida.glosa;
  const encabezado = fila(
    [fechaCorta(partida.fecha), String(partida.numeroDeDiario ?? ''), String(partida.numero), '', glosa, '', ''],
    'subtotal',
  );
  const lineas = partida.lineas.map((linea) =>
    fila(
      [
        '',
        '',
        '',
        `${linea.cuentaCodigo} ${linea.cuentaNombre}`,
        linea.descripcion ?? '',
        montoOVacio(linea.debe),
        montoOVacio(linea.haber),
      ],
      estilo,
    ),
  );
  return [encabezado, ...lineas];
}

/** Lo que suman las partidas contabilizadas (las anuladas se quedan en el Diario y no suman). */
function totales(partidas: readonly PartidaDelDiarioDto[]): { debe: number; haber: number } {
  const lineas = partidas.filter(({ anulada }) => !anulada).flatMap(({ lineas: l }) => l);
  return {
    debe: lineas.reduce((suma, linea) => suma + aCentavos(linea.debe), 0),
    haber: lineas.reduce((suma, linea) => suma + aCentavos(linea.haber), 0),
  };
}

const filaDeTotales = (etiqueta: string, { debe, haber }: { debe: number; haber: number }): FilaImpresa =>
  fila(['', '', '', '', etiqueta, monto(deCentavos(debe)), monto(deCentavos(haber))], 'total');

/** El Diario partida por partida, con su número de Diario y los totales del rango. */
export function documentoDelDiarioDetallado(datos: DatosDelDiario): DocumentoImpreso {
  const bloque: BloqueImpreso = {
    titulo: null,
    columnas: COLUMNAS_DEL_DETALLE,
    filas: [...datos.partidas.flatMap(filasDeLaPartida), filaDeTotales('Totales', totales(datos.partidas))],
  };
  return { subtitulos: [descripcionDelRango(datos), 'Modo detallado: cada partida con sus líneas'], bloques: [bloque] };
}

const COLUMNAS_DEL_RESUMEN = [
  columna('Mes', 14),
  columna('Cuenta', 56),
  columna('Debe', 15, 'right'),
  columna('Haber', 15, 'right'),
];

/** Lo que movió cada cuenta en cada período (el 13 aparte de diciembre), solo de las partidas contabilizadas, en orden de mes y de código. */
function sumasPorMesYCuenta(partidas: readonly PartidaDelDiarioDto[]): Map<string, Map<string, [number, number]>> {
  const porMes = new Map<string, Map<string, [number, number]>>();
  for (const partida of partidas.filter(({ anulada }) => !anulada)) {
    const mes = `${partida.fecha.slice(0, 4)}-${String(partida.mes).padStart(2, '0')}`;
    const cuentas = porMes.get(mes) ?? new Map<string, [number, number]>();
    for (const linea of partida.lineas) {
      const llave = `${linea.cuentaCodigo} ${linea.cuentaNombre}`;
      const [debe, haber] = cuentas.get(llave) ?? [0, 0];
      cuentas.set(llave, [debe + aCentavos(linea.debe), haber + aCentavos(linea.haber)]);
    }
    porMes.set(mes, cuentas);
  }
  return porMes;
}

function filasDelMes(mes: string, cuentas: Map<string, [number, number]>): FilaImpresa[] {
  const ordenadas = [...cuentas.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
  const nombre = `${nombreDelMes(Number(mes.slice(5, 7)))} de ${mes.slice(0, 4)}`;
  const detalle = ordenadas.map(([cuenta, [debe, haber]]) =>
    fila([nombre, cuenta, monto(deCentavos(debe)), monto(deCentavos(haber))]),
  );
  const suma = ordenadas.reduce((total, [, [d, h]]) => ({ debe: total.debe + d, haber: total.haber + h }), {
    debe: 0,
    haber: 0,
  });
  return [
    ...detalle,
    fila(['', `Suma de ${nombre}`, monto(deCentavos(suma.debe)), monto(deCentavos(suma.haber))], 'subtotal'),
  ];
}

/** El Diario resumido por cuenta y mes (CT-P14): el detalle va en el anexo que se imprime en el mismo acto. */
export function documentoDelDiarioResumido(datos: DatosDelDiario): DocumentoImpreso {
  const porMes = [...sumasPorMesYCuenta(datos.partidas).entries()].sort(([a], [b]) => a.localeCompare(b));
  const { debe, haber } = totales(datos.partidas);
  const filas = [
    ...porMes.flatMap(([mes, cuentas]) => filasDelMes(mes, cuentas)),
    fila(['', 'Totales', monto(deCentavos(debe)), monto(deCentavos(haber))], 'total'),
  ];
  return {
    subtitulos: [descripcionDelRango(datos), 'Modo resumido por cuenta y mes; el detalle va en el anexo (auxiliar)'],
    bloques: [{ titulo: null, columnas: COLUMNAS_DEL_RESUMEN, filas }],
  };
}
