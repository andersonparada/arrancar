import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { NOMBRES_DE_REGLAS_DE_RETENCION } from '../../../dominio/retenciones/reglas-de-retencion.js';
import type { EstadoDeRetencionDelReporte, RetencionDelReporte } from '../../../dominio/reportes/filas-de-reportes.js';
import { dineroEnTexto, quetzales, sumarColumnas, type ConDineroEnTexto } from '../../dto/reportes.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import { parametrosDeRango, rangoDeLaRespuesta, sufijoDeRango, type ParametrosDeRango } from './parametros-de-rango.js';

const DINERO = ['base', 'monto'] as const;
const GRUPO_DINERO = ['conConstancia', 'sinConstancia', 'total'] as const;

const filaDeTotal = (texto: string, monto: number): unknown[] => [
  texto,
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  quetzales(monto),
];

const TEXTO_DEL_ESTADO: Record<EstadoDeRetencionDelReporte, string> = {
  con_constancia: 'Con constancia',
  descontada_sin_constancia: 'Descontada sin constancia',
  esperada: 'Esperada (sin constancia)',
};

export interface RetencionesRecibidas extends ParametrosDeRango {
  filas: RetencionDelReporte[];
  /** IVA, ISR y factura especial por separado: solo el IVA con constancia (sin factura especial) es el crédito del libro. */
  grupos: Record<GrupoDeRetencion, TotalDeGrupo>;
}

export const GRUPOS_DE_RETENCION = ['iva', 'isr', 'facturaEspecial'] as const;
export type GrupoDeRetencion = (typeof GRUPOS_DE_RETENCION)[number];

const NOMBRES_DE_GRUPOS: Record<GrupoDeRetencion, string> = {
  iva: 'IVA',
  isr: 'ISR',
  facturaEspecial: 'Factura especial',
};

/** Lo retenido con constancia y lo que aún no la tiene (esperada o descontada). */
export interface TotalDeGrupo {
  conConstancia: number;
  sinConstancia: number;
  total: number;
}

const grupoDe = (fila: RetencionDelReporte): GrupoDeRetencion =>
  fila.origen === 'factura_especial' ? 'facturaEspecial' : fila.impuesto;

function totalDelGrupo(filas: RetencionDelReporte[]): TotalDeGrupo {
  const conConstancia = sumarColumnas(
    filas.filter((fila) => fila.estado === 'con_constancia'),
    ['monto'],
  ).monto;
  const total = sumarColumnas(filas, ['monto']).monto;
  return { conConstancia, sinConstancia: total - conConstancia, total };
}

export interface RetencionesRecibidasDto {
  desde: string;
  hasta: string;
  filas: Array<ConDineroEnTexto<RetencionDelReporte, (typeof DINERO)[number]> & { nombreDeLaRegla: string }>;
  total: {
    base: string;
    monto: string;
    grupos: Record<GrupoDeRetencion, ConDineroEnTexto<TotalDeGrupo, keyof TotalDeGrupo>>;
  };
}

const filaDeExcel = (f: RetencionDelReporte): unknown[] => [
  f.periodoDeAplicacion.slice(0, 7),
  f.cliente,
  f.nitDelCliente ?? '',
  NOMBRES_DE_GRUPOS[grupoDe(f)],
  NOMBRES_DE_REGLAS_DE_RETENCION[f.regla],
  f.documento ?? '',
  f.fechaDelDocumento ?? '',
  TEXTO_DEL_ESTADO[f.estado],
  f.constancia ?? '',
  f.fechaDeLaConstancia ?? '',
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
    const grupos = Object.fromEntries(
      GRUPOS_DE_RETENCION.map((grupo) => [grupo, totalDelGrupo(filas.filter((fila) => grupoDe(fila) === grupo))]),
    ) as Record<GrupoDeRetencion, TotalDeGrupo>;
    return { ...parametros, filas, grupos };
  },
  dto: (armado) => ({
    ...rangoDeLaRespuesta(armado),
    filas: armado.filas.map((fila) => ({
      ...dineroEnTexto(fila, DINERO),
      nombreDeLaRegla: NOMBRES_DE_REGLAS_DE_RETENCION[fila.regla],
    })),
    total: {
      base: deCentavos(sumarColumnas(armado.filas, ['base']).base),
      monto: deCentavos(sumarColumnas(armado.filas, ['monto']).monto),
      grupos: Object.fromEntries(
        GRUPOS_DE_RETENCION.map((grupo) => [grupo, dineroEnTexto(armado.grupos[grupo], GRUPO_DINERO)]),
      ) as RetencionesRecibidasDto['total']['grupos'],
    },
  }),
  hoja: ({ filas, grupos }) => ({
    nombre: 'Retenciones recibidas',
    encabezados: [
      'Mes',
      'Cliente',
      'NIT',
      'Impuesto',
      'Regla',
      'Documento',
      'Fecha del documento',
      'Estado',
      'Constancia',
      'Fecha de la constancia',
      'Base',
      'Retenido',
    ],
    filas: [
      ...filas.map(filaDeExcel),
      ...GRUPOS_DE_RETENCION.flatMap((grupo) => [
        filaDeTotal(`Total ${NOMBRES_DE_GRUPOS[grupo]} con constancia`, grupos[grupo].conConstancia),
        filaDeTotal(`Total ${NOMBRES_DE_GRUPOS[grupo]} sin constancia`, grupos[grupo].sinConstancia),
      ]),
    ],
  }),
};
