import type { LineaDeReciboDto } from '../../aplicacion/dto/recibo.dto.js';
import { esNaturalezaDeEmbargo } from '../../dominio/naturalezas.js';
import type { FilaDeLineaDeRecibo } from './lineas-de-recibo.tablas.js';

export type FilaDeLinea = {
  linea: FilaDeLineaDeRecibo;
  codigo: string;
  nombreDelConcepto: string;
  clase: string | null;
  montoTotal: string | null;
  expediente: string | null;
};

const CLASES_DE_UN_TERCERO = new Set(['prestamo_de_tercero', 'otro_voluntario']);

/** Un préstamo de tercero u otro voluntario sin monto total: no hay saldo que limite un ajuste a mano. */
const sinSaldoConocido = ({ clase, montoTotal }: FilaDeLinea): boolean =>
  clase !== null && CLASES_DE_UN_TERCERO.has(clase) && montoTotal === null;

/** La semana, la fecha y el período que la línea cubre. */
const cubreDe = (linea: FilaDeLinea['linea']) => {
  const { semanaDesde, fechaDelAsueto, fecha, tiempoPerdido, periodoDePrestacion } = linea;
  return {
    semanaDesde,
    fechaDelAsueto,
    fecha,
    tiempoPerdido,
    periodoDePrestacion,
  };
};

/** La línea guardada como la informa el recibo. */
export function lineaDto(fila: FilaDeLinea): LineaDeReciboDto {
  const { linea, codigo, nombreDelConcepto } = fila;
  return {
    id: linea.id,
    conceptoId: linea.conceptoId,
    codigo,
    nombreDelConcepto,
    tipo: linea.tipo,
    naturaleza: linea.naturaleza,
    cantidad: linea.cantidad,
    valor: linea.valor,
    base: linea.base,
    monto: linea.monto,
    origen: linea.origen,
    novedadId: linea.novedadId,
    descuentoProgramadoId: linea.descuentoProgramadoId,
    expedienteDelEmbargo: esNaturalezaDeEmbargo(linea.naturaleza) ? fila.expediente : null,
    motivoDeAjuste: linea.motivoDeAjuste,
    pendienteNoDescontado: linea.pendienteNoDescontado,
    montoAjustado: linea.montoAjustado,
    sinSaldoConocido: sinSaldoConocido(fila),
    ...cubreDe(linea),
    repartoPorFuente: linea.repartoPorFuente,
  };
}
