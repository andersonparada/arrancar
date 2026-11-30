import { debitoDelRango } from '../../../dominio/reportes/debito-del-rango.js';
import { DINERO_DEL_DEBITO, type DebitoDelMes } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

type Dinero = (typeof DINERO_DEL_DEBITO)[number];

export interface DebitoFiscal extends ParametrosDeRango {
  meses: DebitoDelMes[];
  total: Record<Dinero, number>;
}

export interface DebitoFiscalDto {
  desde: string;
  hasta: string;
  meses: Array<ConDineroEnTexto<DebitoDelMes, Dinero>>;
  total: ConDineroEnTexto<Record<Dinero, number>, Dinero>;
}

const filaDeExcel = (etiqueta: string, montos: Record<Dinero, number>): unknown[] => [
  etiqueta,
  ...DINERO_DEL_DEBITO.map((clave) => quetzales(montos[clave])),
];

/**
 * Débito fiscal por mes, para cuadrar con el SAT-2237: las bases gravadas por rubro, lo exento y las exportaciones, y
 * el IVA de las facturas, de las notas de débito y de las de crédito (que resta). El débito de cada mes es el mismo
 * que el resumen del libro de ventas; un mes sin ventas sale en cero.
 */
export const debitoFiscal: DefinicionDeReporte<ParametrosDeRango, DebitoFiscal, DebitoFiscalDto> = {
  clave: 'debito-fiscal',
  parametros: parametrosDeRango,
  sufijoDelArchivo: sufijoDeRango,
  async armar({ ventas }, parametros) {
    const meses = debitoDelRango(parametros.rango, await ventas.debitoPorMes(parametros.rango));
    return { ...parametros, meses, total: sumarColumnas(meses, DINERO_DEL_DEBITO) };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    meses: armado.meses.map((mes) => dineroEnTexto(mes, DINERO_DEL_DEBITO)),
    total: dineroEnTexto(armado.total, DINERO_DEL_DEBITO),
  }),
  hoja: ({ meses, total }) => ({
    nombre: 'Débito fiscal',
    encabezados: [
      'Mes',
      'Bienes',
      'Servicios',
      'Exento y no afecto',
      'Exportaciones',
      'IVA de facturas',
      'IVA de notas de débito',
      'IVA de notas de crédito',
      'Débito fiscal',
    ],
    filas: [...meses.map((mes) => filaDeExcel(mes.periodo.slice(0, 7), mes)), filaDeExcel('Total', total)],
  }),
};
