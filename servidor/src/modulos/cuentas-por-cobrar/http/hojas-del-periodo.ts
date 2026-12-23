import type { CastigosDto, CobrosRealizadosDto } from '../aplicacion/dto/reportes-de-cartera-del-periodo.dto.js';
import type { EstadoDeCuentaDto } from '../aplicacion/dto/reportes-de-cartera.dto.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { columnasDelCliente, conClase, dinero, fecha, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const CONCEPTOS = {
  documento: 'Documento',
  nota: 'Nota',
  sustitucion: 'Sustituido por factura',
  cobro: 'Cobro',
  retencion: 'Retención',
  devolucion: 'Devolución',
  ajuste: 'Diferencia menor',
  castigo: 'Castigo',
  recuperacion: 'Recuperación',
};

export function hojaDeEstadoDeCuenta(estado: EstadoDeCuentaDto): HojaDeReporte {
  const { cliente, desde, hasta, lineas, saldoAnterior, saldoFinal, excluido } = estado;
  return {
    columnas: [
      fecha('fecha', 'Fecha'),
      texto('concepto', 'Concepto'),
      texto('documento', 'Documento'),
      texto('clase', 'Clase'),
      dinero('cargo', 'Cargo'),
      dinero('abono', 'Abono'),
      dinero('saldo', 'Saldo'),
    ],
    filas: lineas.map((linea) => ({
      ...conClase(linea),
      concepto: `${linea.esAnulacion ? 'Anulación de: ' : ''}${CONCEPTOS[linea.concepto]}`,
    })),
    notas: [
      `Cliente: ${cliente.clienteNombre}${cliente.nit ? ` (NIT ${cliente.nit})` : ''}.`,
      `Del ${desde} al ${hasta}.`,
      `Saldo anterior: Q ${saldoAnterior}. Saldo final: Q ${saldoFinal} (negativo: a favor del cliente).`,
      ...(excluido === '0.00' ? [] : [`Fuera del filtro de clase: Q ${excluido}.`]),
    ],
  };
}

const COLUMNAS_DE_COBROS: Columna[] = [
  texto('seccion', 'Sección'),
  fecha('fecha', 'Fecha'),
  texto('numero', 'Recibo'),
  ...columnasDelCliente,
  texto('clase', 'Clase'),
  texto('forma', 'Forma'),
  texto('medio', 'Medio'),
  texto('cuentaBancaria', 'Cuenta bancaria'),
  dinero('monto', 'Monto'),
  dinero('retenido', 'Retenido'),
  dinero('aplicadoFormal', 'Aplicado formal'),
  dinero('aplicadoControl', 'Aplicado control'),
  dinero('devuelto', 'Devuelto'),
  texto('estado', 'Estado'),
  fecha('fechaDeBaja', 'Anulado o rechazado el'),
  texto('motivoDeBaja', 'Motivo'),
];

const COLUMNAS_DE_CASTIGOS: Columna[] = [
  fecha('fecha', 'Fecha'),
  texto('tipo', 'Tipo'),
  texto('numero', 'Castigo'),
  ...columnasDelCliente,
  texto('clase', 'Clase'),
  texto('documento', 'Documento'),
  texto('causa', 'Causa'),
  texto('regimenIsr', 'Régimen de ISR'),
  dinero('monto', 'Monto'),
  texto('motivo', 'Motivo'),
  texto('respaldo', 'Respaldo'),
  fecha('fechaDeAnulacion', 'Anulado el'),
];

const ESTADOS = { vigente: 'Vigente', anulado: 'Anulado', rechazado: 'Rechazado' };

export function hojaDeCobrosRealizados(reporte: CobrosRealizadosDto): HojaDeReporte {
  const { cobros, anulados, totales, desde, hasta, excluido } = reporte;
  const filaDe = (seccion: string) => (cobro: CobrosRealizadosDto['cobros'][number]) => ({
    ...conClase(cobro),
    seccion,
    estado: ESTADOS[cobro.estado],
  });
  return {
    columnas: COLUMNAS_DE_COBROS,
    filas: [...cobros.map(filaDe('Cobrado')), ...anulados.map(filaDe('Anulados y rechazados'))],
    notas: [
      `Del ${desde} al ${hasta}. Cobrado: Q ${totales.cobrado}.`,
      `Aplicado a documentos formales Q ${totales.aplicadoFormal} y de control Q ${totales.aplicadoControl}.`,
      `Saldo a favor por clase de recibo: formal Q ${totales.saldoAFavorFormal}, control Q ${totales.saldoAFavorControl}.`,
      ...(excluido === '0.00' ? [] : [`Fuera del filtro de clase: Q ${excluido}.`]),
    ],
  };
}

export function hojaDeCastigos({ filas, totales, excluido, desde, hasta }: CastigosDto): HojaDeReporte {
  const TIPOS = { castigo: 'Castigo', recuperacion: 'Recuperación' };
  return {
    columnas: COLUMNAS_DE_CASTIGOS,
    filas: filas.map((fila) => ({ ...conClase(fila), tipo: TIPOS[fila.tipo] })),
    notas: [
      `Del ${desde} al ${hasta}. Castigado: Q ${totales.castigado}. Recuperado: Q ${totales.recuperado}.`,
      ...(excluido.castigado === '0.00' && excluido.recuperado === '0.00'
        ? []
        : [`Fuera del filtro de clase: castigado Q ${excluido.castigado}, recuperado Q ${excluido.recuperado}.`]),
    ],
  };
}
