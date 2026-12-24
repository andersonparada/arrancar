import type {
  AntiguedadDto,
  PorVencerDto,
  SaldosAFavorDto,
  SaldosPorClienteDto,
} from '../aplicacion/dto/reportes-de-cartera.dto.js';
import {
  avisoDeCobradoDeMas,
  columnasDelCliente,
  conClase,
  detalleDeCobradoDeMas,
  dinero,
  entero,
  fecha,
  notasDelReporte,
  texto,
} from './columnas-de-cartera.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

/** Solo si hay algo: qué parte de lo por cobrar es dinero devuelto de cheques y no una venta. */
const columnaDeLoDevuelto = (total: string): Columna[] =>
  total === '0.00' ? [] : [dinero('devueltoDeCheques', 'Devuelto de cheques rechazados')];

/** Antigüedad: una columna por tramo, según la configuración de la empresa. */
type Corte = { corte: string; filtros: string; notas: string[] };

function notasDelCorte(reporte: Corte, excluido: { porCobrar?: string; aFavor?: string } | null): string[] {
  const partes = [
    excluido?.porCobrar === undefined ? null : `Q ${excluido.porCobrar} por cobrar`,
    excluido?.aFavor === undefined ? null : `Q ${excluido.aFavor} a favor`,
  ].filter((parte) => parte !== null);
  return notasDelReporte(`Saldos al ${reporte.corte}.`, reporte, partes.length ? partes.join(' y ') : null);
}

export function hojaDeAntiguedad(reporte: AntiguedadDto): HojaDeReporte {
  const { tramos, filas, totales, excluido, cobradoDeMas, avisoDePrescripcion } = reporte;
  const columnas = [
    ...columnasDelCliente,
    texto('clase', 'Clase'),
    ...tramos.map((titulo, i) => dinero(`tramo${i}`, titulo)),
    dinero('total', 'Total por cobrar'),
    dinero('aFavor', 'A favor del cliente'),
    dinero('montoQuePodriaEstarPrescrito', 'Podría estar prescrito'),
    ...columnaDeLoDevuelto(totales.devueltoDeCheques),
  ];
  const celdas = (montos: string[]) => Object.fromEntries(montos.map((monto, i) => [`tramo${i}`, monto]));
  return {
    columnas,
    filas: filas.map(({ porTramo, ...fila }) => ({ ...conClase(fila), ...celdas(porTramo) })),
    notas: [
      ...notasDelCorte(reporte, excluido),
      ...avisoDeCobradoDeMas(cobradoDeMas),
      `Totales: Q ${totales.total} por cobrar; Q ${totales.aFavor} a favor.`,
      ...(totales.montoQuePodriaEstarPrescrito === '0.00' ? [] : [avisoDePrescripcion]),
    ],
  };
}

export function hojaDeSaldosPorCliente(reporte: SaldosPorClienteDto): HojaDeReporte {
  const { filas, totales, excluido, cobradoDeMas } = reporte;
  const NOMBRE = { deudor: 'Deudor', acreedor: 'Acreedor' };
  return {
    columnas: [
      texto('posicion', 'Posición'),
      ...columnasDelCliente,
      texto('clase', 'Clase'),
      dinero('porCobrar', 'Por cobrar'),
      dinero('vencido', 'Vencido'),
      dinero('aFavor', 'A favor'),
      dinero('neto', 'Neto'),
      ...columnaDeLoDevuelto(totales.devueltoDeCheques),
    ],
    filas: [...filas]
      .sort((a, b) => b.posicion.localeCompare(a.posicion))
      .map((fila) => ({ ...conClase(fila), posicion: NOMBRE[fila.posicion] })),
    notas: [
      ...notasDelCorte(reporte, excluido),
      ...avisoDeCobradoDeMas(cobradoDeMas),
      `Deudores: Q ${totales.deudores}. Acreedores: Q ${totales.acreedores}.`,
      `De lo por cobrar, Q ${totales.deSaldosIniciales} viene de saldos iniciales.`,
    ],
  };
}

export function hojaDePorVencer(reporte: PorVencerDto): HojaDeReporte {
  const { documentos, total, hasta, excluido } = reporte;
  return {
    columnas: [
      fecha('vencimiento', 'Vence'),
      entero('diasParaVencer', 'Días para vencer'),
      ...columnasDelCliente,
      texto('clase', 'Clase'),
      texto('numero', 'Documento'),
      fecha('fechaEmision', 'Emisión'),
      dinero('saldo', 'Saldo'),
      texto('contrasenaDelCliente', 'Contraseña del cliente'),
      fecha('fechaDeContrasena', 'Fecha de la contraseña'),
      fecha('fechaProbableDePago', 'Fecha probable de pago'),
    ],
    filas: documentos.map(conClase),
    notas: [...notasDelCorte(reporte, excluido), `Vencen hasta el ${hasta}: Q ${total}.`],
  };
}

const NOMBRE_DEL_ORIGEN = {
  anticipo: 'Anticipo',
  pago_de_mas: 'Pago de más',
  nota: 'Nota sin aplicar',
  cobrado_de_mas: 'Cobrado de más a esta fecha',
};

const filaAFavor = (fila: SaldosAFavorDto['filas'][number]) => ({
  ...conClase(fila),
  origen: NOMBRE_DEL_ORIGEN[fila.origen],
  revisar: fila.porRevisar ? 'Por revisar' : null,
});

export function hojaDeSaldosAFavor(reporte: SaldosAFavorDto): HojaDeReporte {
  const { filas, totales, corte, excluido, cobradoDeMas, detalleDeMas } = reporte;
  return {
    columnas: [
      ...columnasDelCliente,
      texto('clase', 'Clase'),
      texto('origen', 'Origen'),
      texto('documento', 'Recibo o nota'),
      fecha('fecha', 'Fecha'),
      entero('dias', 'Días'),
      dinero('monto', 'A favor'),
      texto('revisar', 'Revisión'),
    ],
    filas: filas.map(filaAFavor),
    notas: [
      ...notasDelCorte(reporte, excluido),
      ...avisoDeCobradoDeMas(cobradoDeMas),
      ...detalleDeCobradoDeMas(corte, detalleDeMas),
      `Saldo a favor por clase: formales Q ${totales.formal}, de control Q ${totales.control}.`,
    ],
  };
}
