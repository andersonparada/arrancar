import type { ClaveDeReporte } from './servicios/reportes.api';

/** Qué parámetro pide cada reporte. */
export type ParametroDeReporte = 'rango' | 'corte' | 'anio';

export const VENTANA_DE_REPORTES = {
  titulo: 'Reportes de ventas',
  descripcion: 'Débito fiscal, retenciones recibidas y ventas por cliente, por concepto y del año.',
  desde: 'Desde',
  hasta: 'Hasta',
  corte: 'Fecha de corte',
  anio: 'Año',
  exportar: 'Exportar a Excel',
  imprimir: 'Imprimir',
  cargando: 'Cargando…',
  reintentar: 'Reintentar',
  total: 'Total',
  vacioAyuda: 'Registre los documentos en el libro de ventas o escoja otro período.',
  corregir: 'Corrija los datos de arriba para ver el reporte.',
  sinLimite: 'Sin límite anual configurado para este año.',
} as const;

export const PROBLEMAS_DEL_REPORTE = {
  alReves: 'El mes «hasta» no puede ser anterior al mes «desde». Cambie uno de los dos.',
  muyLargo: 'El reporte abarca hasta 24 meses. Acorte el rango.',
  corteInvalido: 'Escriba la fecha de corte completa.',
} as const;

/** Nombre, explicación y parámetro de cada reporte, en el orden de las pestañas. */
export const REPORTES_DISPONIBLES: Array<{
  clave: ClaveDeReporte;
  titulo: string;
  ayuda: string;
  parametro: ParametroDeReporte;
  vacio: string;
}> = [
  {
    clave: 'debito-fiscal',
    titulo: 'Débito fiscal',
    ayuda:
      'Por mes: las bases por rubro, lo exento, las exportaciones y el IVA de facturas y notas, para cuadrar con el SAT-2237.',
    parametro: 'rango',
    vacio: 'No hay meses en este rango',
  },
  {
    clave: 'retenciones-recibidas',
    titulo: 'Retenciones recibidas',
    ayuda: 'Lo que los clientes retuvieron, por cliente, regla y mes de aplicación, con su constancia o sin ella.',
    parametro: 'rango',
    vacio: 'No hay retenciones en este rango',
  },
  {
    clave: 'retenciones-sin-constancia',
    titulo: 'Sin constancia',
    ayuda:
      'Retenciones que el cliente ya descontó y de las que falta la constancia, por cliente y antigüedad. Pida la constancia a los más antiguos.',
    parametro: 'corte',
    vacio: 'No hay retenciones sin constancia',
  },
  {
    clave: 'ventas-por-cliente',
    titulo: 'Por cliente',
    ayuda: 'Cuánto se vendió a cada cliente, con las notas de crédito restando.',
    parametro: 'rango',
    vacio: 'No hay ventas en este rango',
  },
  {
    clave: 'ventas-por-concepto',
    titulo: 'Por concepto',
    ayuda: 'Qué se vendió: cada concepto de ingreso con su base, IVA y total, con las notas de crédito restando.',
    parametro: 'rango',
    vacio: 'No hay ventas en este rango',
  },
  {
    clave: 'ventas-de-activos-fijos',
    titulo: 'Venta de activos',
    ayuda: 'Ventas con el concepto «Venta de activo fijo», para cruzarlas con el control de sus bienes.',
    parametro: 'rango',
    vacio: 'No hay ventas de activos fijos en este rango',
  },
  {
    clave: 'ventas-del-anio-del-pequeno-contribuyente',
    titulo: 'Año del pequeño contribuyente',
    ayuda: 'Ventas mes a mes del año contra el límite anual del régimen de pequeño contribuyente.',
    parametro: 'anio',
    vacio: 'No hay ventas en este año',
  },
];

export const NOMBRES_DE_IMPUESTO = { iva: 'IVA', isr: 'ISR', facturaEspecial: 'Factura especial' } as const;

export const TEXTO_DE_ESTADO_DE_RETENCION = {
  con_constancia: 'Con constancia',
  descontada_sin_constancia: 'Descontada sin constancia',
  esperada: 'Esperada (sin constancia)',
} as const;
