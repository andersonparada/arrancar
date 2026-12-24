import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  Antiguedad,
  PorVencer,
  SaldoDeCliente,
  SaldosPorCliente,
} from '../../servicios/tipos-de-reportes-de-cartera';
import { avisoDeCobradoDeMas, avisosDelFiltro } from './avisos-de-cartera';
import {
  cifra,
  dinero,
  entero,
  fecha,
  filasDe,
  NOMBRES_DE_CLASE,
  texto,
  type FilaDeCartera,
  type TablaDeCartera,
} from './tabla-de-cartera';

const CLIENTE = [texto('cliente', 'Cliente'), texto('clase', 'Clase')];

const cliente = (fila: { clienteNombre: string; clase: 'formal' | 'control' }) => ({
  cliente: fila.clienteNombre,
  clase: NOMBRES_DE_CLASE[fila.clase],
});

export const lineaDelCorte = (corte: string): string => `Saldos al ${formatearFecha(corte)}`;

/** La columna de lo devuelto de cheques rechazados sale solo si hay algo. */
const columnaDeLoDevuelto = (total: string) =>
  total === '0.00' ? [] : [dinero('devueltoDeCheques', 'Devuelto de cheques rechazados')];

const porTramo = (montos: string[]) => Object.fromEntries(montos.map((monto, i) => [`tramo${i}`, monto]));

function filasDeAntiguedad({ filas, totales }: Antiguedad): FilaDeCartera[] {
  if (!filas.length) return [];
  const clientes = filasDe(filas, (fila) => ({
    ...cliente(fila),
    ...porTramo(fila.porTramo),
    total: fila.total,
    aFavor: fila.aFavor,
    prescrito: fila.documentosQuePodrianEstarPrescritos ? fila.montoQuePodriaEstarPrescrito : null,
    devueltoDeCheques: fila.devueltoDeCheques,
  }));
  const total = {
    cliente: 'Total',
    ...porTramo(totales.porTramo),
    total: totales.total,
    aFavor: totales.aFavor,
    prescrito: totales.montoQuePodriaEstarPrescrito,
    devueltoDeCheques: totales.devueltoDeCheques,
  };
  return [...clientes, { celdas: total, esTotal: true }];
}

export function tablaDeAntiguedad(reporte: Antiguedad): TablaDeCartera {
  const { tramos, totales, corte, excluido, avisoDePrescripcion, cobradoDeMas, filtros, notas } = reporte;
  const hayPrescritos = totales.montoQuePodriaEstarPrescrito !== '0.00';
  return {
    lineas: [lineaDelCorte(corte), filtros],
    avisos: [
      ...avisosDelFiltro(excluido),
      ...avisoDeCobradoDeMas(cobradoDeMas),
      ...notas,
      ...(hayPrescritos ? [avisoDePrescripcion] : []),
    ],
    totales: [cifra('Total por cobrar', totales.total, true), cifra('A favor de clientes', totales.aFavor)],
    columnas: [
      ...CLIENTE,
      ...tramos.map((titulo, i) => dinero(`tramo${i}`, titulo)),
      dinero('total', 'Total'),
      dinero('aFavor', 'A favor'),
      ...columnaDeLoDevuelto(totales.devueltoDeCheques),
      ...(hayPrescritos ? [dinero('prescrito', 'Podría estar prescrito')] : []),
    ],
    secciones: [{ titulo: null, filas: filasDeAntiguedad(reporte) }],
    resumenes: [],
  };
}

const celdasDeSaldo = (fila: SaldoDeCliente) => ({
  ...cliente(fila),
  porCobrar: fila.porCobrar,
  vencido: fila.vencido,
  aFavor: fila.aFavor,
  neto: fila.neto,
  devueltoDeCheques: fila.devueltoDeCheques,
});

function cifrasDeSaldos({ totales }: SaldosPorCliente) {
  return [
    cifra('Por cobrar', totales.porCobrar, true),
    cifra('Vencido', totales.vencido),
    cifra('A favor', totales.aFavor),
    cifra('Deudores (neto)', totales.deudores),
    cifra('Acreedores (neto)', totales.acreedores),
  ];
}

const COLUMNAS_DE_SALDOS = [
  ...CLIENTE,
  dinero('porCobrar', 'Por cobrar'),
  dinero('vencido', 'Vencido'),
  dinero('aFavor', 'A favor'),
  dinero('neto', 'Neto'),
];

const GRUPOS = [
  { titulo: 'Deudores', posicion: 'deudor' },
  { titulo: 'Acreedores (la empresa les debe)', posicion: 'acreedor' },
] as const;

/** Deudores y acreedores por separado; el grupo sin clientes no sale. */
const seccionesDeSaldos = (filas: SaldoDeCliente[]) =>
  GRUPOS.map(({ titulo, posicion }) => ({
    titulo,
    filas: filasDe(
      filas.filter((fila) => fila.posicion === posicion),
      celdasDeSaldo,
    ),
  })).filter((seccion) => seccion.filas.length);

export function tablaDeSaldosPorCliente(reporte: SaldosPorCliente): TablaDeCartera {
  const { filas, totales, corte, excluido, cobradoDeMas, filtros, notas } = reporte;
  const iniciales =
    totales.deSaldosIniciales === '0.00'
      ? []
      : [`De lo por cobrar, ${cifra('', totales.deSaldosIniciales).valor} viene de saldos iniciales.`];
  return {
    lineas: [lineaDelCorte(corte), filtros],
    avisos: [...avisosDelFiltro(excluido), ...avisoDeCobradoDeMas(cobradoDeMas), ...notas, ...iniciales],
    totales: cifrasDeSaldos(reporte),
    columnas: [...COLUMNAS_DE_SALDOS, ...columnaDeLoDevuelto(totales.devueltoDeCheques)],
    secciones: seccionesDeSaldos(filas),
    resumenes: [],
  };
}

const COLUMNAS_POR_VENCER = [
  ...CLIENTE,
  texto('numero', 'Documento'),
  fecha('vencimiento', 'Vence'),
  entero('dias', 'Días para vencer'),
  dinero('saldo', 'Saldo'),
  texto('contrasena', 'Contraseña del cliente'),
  fecha('fechaProbable', 'Fecha probable de pago'),
];

export function tablaDePorVencer(reporte: PorVencer): TablaDeCartera {
  const { documentos, total, hasta, corte, excluido, filtros, notas } = reporte;
  return {
    lineas: [lineaDelCorte(corte), `Vencen hasta el ${formatearFecha(hasta)}`, filtros],
    avisos: [...avisosDelFiltro(excluido), ...notas],
    totales: [cifra('Vence en el plazo', total, true)],
    columnas: COLUMNAS_POR_VENCER,
    secciones: [
      {
        titulo: null,
        filas: filasDe(documentos, (documento) => ({
          ...cliente(documento),
          numero: documento.numero,
          vencimiento: documento.vencimiento,
          dias: documento.diasParaVencer,
          saldo: documento.saldo,
          contrasena: documento.contrasenaDelCliente,
          fechaProbable: documento.fechaProbableDePago,
        })),
      },
    ],
    resumenes: [],
  };
}
