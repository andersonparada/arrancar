import type { CobradoSinCajaNiBanco } from '../../servicios/reportes-de-ventas.api';
import { dinero, fecha, filasDe, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { seccionDe } from './vista-de-reporte';

const CONCEPTOS: Record<string, string> = {
  recibo: 'Cobrado con recibo',
  recibo_anulado: 'Recibos anulados o rechazados',
  venta: 'Ventas de contado sin recibo',
  venta_anulada: 'Ventas de contado anuladas',
  devolucion: 'Devuelto en efectivo',
  devolucion_anulada: 'Devoluciones anuladas',
  deposito: 'Depositado',
  deposito_anulado: 'Depósitos anulados',
  salida: 'Salidas de dinero',
  salida_anulada: 'Salidas anuladas',
  faltante: 'Faltantes de conteos',
  faltante_anulado: 'Faltantes anulados',
  sobrante: 'Sobrantes de conteos',
  sobrante_anulado: 'Sobrantes anulados',
  saldo_inicial: 'Saldos iniciales',
  saldo_inicial_anulado: 'Saldos iniciales anulados',
  dinero_del_dueno: 'Dinero del dueño',
  dinero_del_dueno_anulado: 'Dinero del dueño anulado',
};

type Guardado = CobradoSinCajaNiBanco['dineroGuardado'];

/** Una fila por concepto, con el efectivo y los cheques en columnas. */
function filasDelDinero({ saldoAnterior, movimientos, saldoFinal }: Guardado) {
  const conceptos = [...new Set(movimientos.map(({ concepto }) => concepto))];
  const de = (concepto: string, medio: string) =>
    movimientos.find((m) => m.concepto === concepto && m.medio === medio)?.monto ?? '0.00';
  return [
    { celdas: { concepto: 'Saldo anterior', ...saldoAnterior } },
    ...conceptos.map((concepto) => ({
      celdas: {
        concepto: CONCEPTOS[concepto] ?? concepto,
        efectivo: de(concepto, 'efectivo'),
        cheques: de(concepto, 'cheque'),
      },
    })),
    { celdas: { concepto: 'Saldo al final', ...saldoFinal }, esTotal: true },
  ];
}

const COLUMNAS_POR_REVISAR = [
  fecha('fecha', 'Fecha'),
  fecha('anotadoEl', 'Anotado el'),
  dinero('total', 'Total'),
  dinero('depositado', 'Depositado'),
  dinero('exceso', 'De más sobre lo guardado'),
  dinero('sobreElTope', 'Anotado tarde'),
  texto('motivo', 'Motivo'),
  dinero('totalAnterior', 'Total antes de corregir'),
  dinero('depositadoAnterior', 'Depositado antes de corregir'),
  texto('persona', 'Registró'),
  texto('estado', 'Estado'),
];

const porRevisar = (depositos: CobradoSinCajaNiBanco['depositosPorRevisar']) =>
  filasDe(depositos, (d) => ({
    fecha: d.fecha,
    anotadoEl: d.anotadoEl,
    total: d.total,
    depositado: d.depositado,
    exceso: d.exceso,
    sobreElTope: d.sobreElTope,
    motivo: [d.motivoDeExceso, d.motivoDeCorreccion && `Corrección: ${d.motivoDeCorreccion}`]
      .filter(Boolean)
      .join('. '),
    totalAnterior: d.totalAnterior,
    depositadoAnterior: d.depositadoAnterior,
    persona: d.registradoPor,
    estado: d.anulado ? 'Anulado' : 'Vigente',
  }));

export function seccionesDelDinero({ dineroGuardado, depositosPorRevisar }: CobradoSinCajaNiBanco) {
  return [
    seccionDe(
      'Dinero guardado',
      [texto('concepto', 'Concepto'), dinero('efectivo', 'Efectivo'), dinero('cheques', 'Cheques')],
      filasDelDinero(dineroGuardado),
    ),
    ...(depositosPorRevisar.length
      ? [seccionDe('Depósitos por revisar', COLUMNAS_POR_REVISAR, porRevisar(depositosPorRevisar))]
      : []),
  ];
}
