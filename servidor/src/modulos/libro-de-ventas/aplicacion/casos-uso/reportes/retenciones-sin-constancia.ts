import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  agruparPorAntiguedad,
  TRAMOS_DE_ANTIGUEDAD,
  type ClienteSinConstancia,
} from '../../../dominio/reportes/antiguedad-de-retenciones.js';
import { fechaDeCorte } from '../../../dominio/reportes/rango-de-periodos.js';
import { quetzales } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';

export interface ParametrosDeCorte {
  corte: string;
}

export interface RetencionesSinConstancia extends ParametrosDeCorte {
  clientes: ClienteSinConstancia[];
  total: number;
  cantidad: number;
}

export interface RetencionesSinConstanciaDto {
  corte: string;
  tramos: readonly string[];
  clientes: Array<
    Omit<ClienteSinConstancia, 'total' | 'porTramo'> & { total: string; porTramo: [string, string, string, string] }
  >;
  total: string;
  cantidad: number;
}

const filaDeExcel = (c: ClienteSinConstancia): unknown[] => [
  c.cliente,
  c.nitDelCliente ?? '',
  c.cantidad,
  c.masAntiguaDesde,
  c.diasDeLaMasAntigua,
  ...c.porTramo.map(quetzales),
  quetzales(c.total),
];

/**
 * Retenciones descontadas sin constancia, por cliente y antigüedad desde que el cliente las descontó: el reporte
 * diario del dictamen §4.3. Si el cliente no entrega la constancia, la empresa no puede acreditar esa retención.
 * Los tramos son fijos (30, 60 y 90 días); no cuentan las anuladas ni las que ya tienen constancia.
 */
export const retencionesSinConstancia: DefinicionDeReporte<
  ParametrosDeCorte,
  RetencionesSinConstancia,
  RetencionesSinConstanciaDto
> = {
  clave: 'retenciones-sin-constancia',
  parametros: (solicitud, hoy) => ({ corte: fechaDeCorte(solicitud.corte, hoy) }),
  sufijoDelArchivo: ({ corte }) => corte,
  async armar({ retenciones }, { corte }) {
    const clientes = agruparPorAntiguedad(await retenciones.descontadasSinConstancia(corte), corte);
    return {
      corte,
      clientes,
      total: clientes.reduce((suma, c) => suma + c.total, 0),
      cantidad: clientes.reduce((suma, c) => suma + c.cantidad, 0),
    };
  },
  dto: ({ corte, clientes, total, cantidad }) => ({
    corte,
    tramos: TRAMOS_DE_ANTIGUEDAD,
    clientes: clientes.map((c) => ({
      ...c,
      total: deCentavos(c.total),
      porTramo: c.porTramo.map(deCentavos) as [string, string, string, string],
    })),
    total: deCentavos(total),
    cantidad,
  }),
  hoja: ({ clientes, total, cantidad }) => ({
    nombre: 'Descontadas sin constancia',
    encabezados: ['Cliente', 'NIT', 'Retenciones', 'La más antigua desde', 'Días', ...TRAMOS_DE_ANTIGUEDAD, 'Total'],
    filas: [...clientes.map(filaDeExcel), ['Total', '', cantidad, '', '', '', '', '', '', quetzales(total)]],
  }),
};
