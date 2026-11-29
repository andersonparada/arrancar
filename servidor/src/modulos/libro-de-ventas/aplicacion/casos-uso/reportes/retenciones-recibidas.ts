import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { NOMBRES_DE_REGLAS_DE_RETENCION } from '../../../dominio/retenciones/reglas-de-retencion.js';
import type { EstadoDeRetencionDelReporte, RetencionDelReporte } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

const DINERO = ['base', 'monto'] as const;

const TEXTO_DEL_ESTADO: Record<EstadoDeRetencionDelReporte, string> = {
  con_constancia: 'Con constancia',
  descontada_sin_constancia: 'Descontada sin constancia',
  esperada: 'Esperada (sin constancia)',
};

export interface RetencionesRecibidas extends ParametrosDeRango {
  filas: RetencionDelReporte[];
  /** Lo retenido con constancia y lo que aún no la tiene (esperada o descontada). */
  conConstancia: number;
  sinConstancia: number;
  total: number;
}

export interface RetencionesRecibidasDto {
  desde: string;
  hasta: string;
  filas: Array<ConDineroEnTexto<RetencionDelReporte, (typeof DINERO)[number]> & { nombreDeLaRegla: string }>;
  total: { base: string; monto: string; conConstancia: string; sinConstancia: string };
}

const filaDeExcel = (f: RetencionDelReporte): unknown[] => [
  f.periodoDeAplicacion.slice(0, 7),
  f.cliente,
  f.nitDelCliente ?? '',
  NOMBRES_DE_REGLAS_DE_RETENCION[f.regla],
  f.documento ?? '',
  TEXTO_DEL_ESTADO[f.estado],
  f.constancia ?? '',
  quetzales(f.base),
  quetzales(f.monto),
];

/**
 * Retenciones recibidas por cliente, regla y período de aplicación, con su constancia o sin ella. Solo las vigentes; las
 * anuladas quedan en la auditoría.
 */
export const retencionesRecibidas: DefinicionDeReporte<
  ParametrosDeRango,
  RetencionesRecibidas,
  RetencionesRecibidasDto
> = {
  clave: 'retenciones-recibidas',
  parametros: parametrosDeRango,
  sufijoDelArchivo: sufijoDeRango,
  async armar({ retenciones }, parametros) {
    const filas = await retenciones.retencionesAplicadas(parametros.rango);
    const con = filas.filter((fila) => fila.estado === 'con_constancia');
    const conConstancia = sumarColumnas(con, ['monto']).monto;
    const total = sumarColumnas(filas, ['monto']).monto;
    return { ...parametros, filas, conConstancia, sinConstancia: total - conConstancia, total };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    filas: armado.filas.map((fila) => ({
      ...dineroEnTexto(fila, DINERO),
      nombreDeLaRegla: NOMBRES_DE_REGLAS_DE_RETENCION[fila.regla],
    })),
    total: {
      base: deCentavos(sumarColumnas(armado.filas, ['base']).base),
      monto: deCentavos(armado.total),
      conConstancia: deCentavos(armado.conConstancia),
      sinConstancia: deCentavos(armado.sinConstancia),
    },
  }),
  hoja: ({ filas, total, conConstancia, sinConstancia }) => ({
    nombre: 'Retenciones recibidas',
    encabezados: ['Mes', 'Cliente', 'NIT', 'Regla', 'Documento', 'Estado', 'Constancia', 'Base', 'Retenido'],
    filas: [
      ...filas.map(filaDeExcel),
      ['Total con constancia', '', '', '', '', '', '', '', quetzales(conConstancia)],
      ['Total sin constancia', '', '', '', '', '', '', '', quetzales(sinConstancia)],
      ['Total', '', '', '', '', '', '', '', quetzales(total)],
    ],
  }),
};
