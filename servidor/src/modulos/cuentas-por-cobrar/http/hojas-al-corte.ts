import type {
  AntiguedadDto,
  PorVencerDto,
  SaldosAFavorDto,
  SaldosPorClienteDto,
} from '../aplicacion/dto/reportes-de-cartera.dto.js';
import { columnasDelCliente, conClase, dinero, entero, fecha, notasDelCorte, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

/** Antigüedad: una columna por tramo, según la configuración de la empresa. */
export function hojaDeAntiguedad(reporte: AntiguedadDto): HojaDeReporte {
  const { tramos, filas, totales, corte, excluido, avisoDePrescripcion } = reporte;
  const columnas = [
    ...columnasDelCliente,
    texto('clase', 'Clase'),
    ...tramos.map((titulo, i) => dinero(`tramo${i}`, titulo)),
    dinero('total', 'Total por cobrar'),
    dinero('aFavor', 'A favor del cliente'),
    dinero('montoQuePodriaEstarPrescrito', 'Podría estar prescrito'),
  ];
  const celdas = (montos: string[]) => Object.fromEntries(montos.map((monto, i) => [`tramo${i}`, monto]));
  return {
    columnas,
    filas: filas.map(({ porTramo, ...fila }) => ({ ...conClase(fila), ...celdas(porTramo) })),
    notas: [
      ...notasDelCorte(corte, excluido),
      `Totales: Q ${totales.total} por cobrar; Q ${totales.aFavor} a favor.`,
      ...(totales.montoQuePodriaEstarPrescrito === '0.00' ? [] : [avisoDePrescripcion]),
    ],
  };
}

export function hojaDeSaldosPorCliente({ filas, totales, corte, excluido }: SaldosPorClienteDto): HojaDeReporte {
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
    ],
    filas: [...filas]
      .sort((a, b) => b.posicion.localeCompare(a.posicion))
      .map((fila) => ({ ...conClase(fila), posicion: NOMBRE[fila.posicion] })),
    notas: [
      ...notasDelCorte(corte, excluido),
      `Deudores: Q ${totales.deudores}. Acreedores: Q ${totales.acreedores}.`,
      `De lo por cobrar, Q ${totales.deSaldosIniciales} viene de saldos iniciales.`,
    ],
  };
}

export function hojaDePorVencer({ documentos, total, hasta, corte, excluido }: PorVencerDto): HojaDeReporte {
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
    notas: [...notasDelCorte(corte, excluido), `Vencen hasta el ${hasta}: Q ${total}.`],
  };
}

const NOMBRE_DEL_ORIGEN = { anticipo: 'Anticipo', pago_de_mas: 'Pago de más', nota: 'Nota sin aplicar' };

export function hojaDeSaldosAFavor({ filas, totales, corte, excluido }: SaldosAFavorDto): HojaDeReporte {
  return {
    columnas: [
      ...columnasDelCliente,
      texto('clase', 'Clase'),
      texto('origen', 'Origen'),
      texto('documento', 'Recibo o nota'),
      fecha('fecha', 'Fecha'),
      entero('dias', 'Días'),
      dinero('monto', 'A favor'),
    ],
    filas: filas.map((fila) => ({ ...conClase(fila), origen: NOMBRE_DEL_ORIGEN[fila.origen] })),
    notas: [
      ...notasDelCorte(corte, excluido),
      `Saldo a favor por clase de recibo: formal Q ${totales.formal}, control Q ${totales.control}.`,
    ],
  };
}
