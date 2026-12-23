import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  Antiguedad,
  Excluido,
  PorVencer,
  SaldoDeCliente,
  SaldosAFavor,
  SaldosPorCliente,
} from '../../servicios/tipos-de-reportes-de-cartera';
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

/** Todo total filtrado dice lo que quedó fuera. */
function avisosDelFiltro({ porCobrar, aFavor }: Excluido): string[] {
  if (porCobrar === '0.00' && aFavor === '0.00') return [];
  const montos = `${cifra('', porCobrar).valor} por cobrar y ${cifra('', aFavor).valor} a favor`;
  return [`Fuera del filtro de clase quedan ${montos}: estos totales no los incluyen.`];
}

const lineaDelCorte = (corte: string): string => `Saldos al ${formatearFecha(corte)}`;

const porTramo = (montos: string[]) => Object.fromEntries(montos.map((monto, i) => [`tramo${i}`, monto]));

function filasDeAntiguedad({ filas, totales }: Antiguedad): FilaDeCartera[] {
  if (!filas.length) return [];
  const clientes = filasDe(filas, (fila) => ({
    ...cliente(fila),
    ...porTramo(fila.porTramo),
    total: fila.total,
    aFavor: fila.aFavor,
    prescrito: fila.documentosQuePodrianEstarPrescritos ? fila.montoQuePodriaEstarPrescrito : null,
  }));
  const total = {
    cliente: 'Total',
    ...porTramo(totales.porTramo),
    total: totales.total,
    aFavor: totales.aFavor,
    prescrito: totales.montoQuePodriaEstarPrescrito,
  };
  return [...clientes, { celdas: total, esTotal: true }];
}

export function tablaDeAntiguedad(reporte: Antiguedad): TablaDeCartera {
  const { tramos, totales, corte, excluido, avisoDePrescripcion } = reporte;
  const hayPrescritos = totales.montoQuePodriaEstarPrescrito !== '0.00';
  return {
    lineas: [lineaDelCorte(corte)],
    avisos: [...avisosDelFiltro(excluido), ...(hayPrescritos ? [avisoDePrescripcion] : [])],
    totales: [cifra('Total por cobrar', totales.total, true), cifra('A favor de clientes', totales.aFavor)],
    columnas: [
      ...CLIENTE,
      ...tramos.map((titulo, i) => dinero(`tramo${i}`, titulo)),
      dinero('total', 'Total'),
      dinero('aFavor', 'A favor'),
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
  const { filas, totales, corte, excluido } = reporte;
  const iniciales =
    totales.deSaldosIniciales === '0.00'
      ? []
      : [`De lo por cobrar, ${cifra('', totales.deSaldosIniciales).valor} viene de saldos iniciales.`];
  return {
    lineas: [lineaDelCorte(corte)],
    avisos: [...avisosDelFiltro(excluido), ...iniciales],
    totales: cifrasDeSaldos(reporte),
    columnas: COLUMNAS_DE_SALDOS,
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

export function tablaDePorVencer({ documentos, total, hasta, corte, excluido }: PorVencer): TablaDeCartera {
  return {
    lineas: [lineaDelCorte(corte), `Vencen hasta el ${formatearFecha(hasta)}`],
    avisos: avisosDelFiltro(excluido),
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

const NOMBRES_DE_ORIGEN = { anticipo: 'Anticipo', pago_de_mas: 'Pago de más', nota: 'Nota sin aplicar' };

const COLUMNAS_A_FAVOR = [
  ...CLIENTE,
  texto('origen', 'Origen'),
  texto('documento', 'Recibo o nota'),
  fecha('fecha', 'Fecha'),
  entero('dias', 'Días'),
  dinero('monto', 'A favor'),
];

const celdasAFavor = (fila: SaldosAFavor['filas'][number]) => ({
  ...cliente(fila),
  origen: NOMBRES_DE_ORIGEN[fila.origen],
  documento: fila.documento,
  fecha: fila.fecha,
  dias: fila.dias,
  monto: fila.monto,
});

export function tablaDeSaldosAFavor({ filas, totales, corte, excluido }: SaldosAFavor): TablaDeCartera {
  return {
    lineas: [lineaDelCorte(corte)],
    avisos: avisosDelFiltro(excluido),
    totales: [
      cifra('A favor de clientes', totales.total, true),
      cifra('Recibos formales y notas', totales.formal),
      cifra('Recibos de control', totales.control),
    ],
    columnas: COLUMNAS_A_FAVOR,
    secciones: [{ titulo: null, filas: filasDe(filas, celdasAFavor) }],
    resumenes: [],
  };
}
