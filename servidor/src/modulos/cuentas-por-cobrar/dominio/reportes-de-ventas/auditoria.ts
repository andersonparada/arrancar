import { dinero, entero, fecha, texto, totalEntero, type CuerpoDeReporte } from './reporte.js';

/** Una entrada de la auditoría de Ventas y cobros, ya filtrada. */
export interface EntradaDeAuditoria {
  fecha: string;
  hora: string;
  usuario: string | null;
  accion: string;
  /** Sin el prefijo del módulo: `ventas`, `turnos`… */
  recurso: string;
  referencia: string;
  motivo: string | null;
  anterior: unknown;
}

/** El detalle cabe en una celda y en un renglón impreso; el registro completo sigue en la base. */
const MAXIMO_DEL_DETALLE = 2000;

const detalleDe = (anterior: unknown): string | null => {
  if (anterior === null || anterior === undefined) return null;
  const completo = JSON.stringify(anterior);
  return completo.length > MAXIMO_DEL_DETALLE ? `${completo.slice(0, MAXIMO_DEL_DETALLE)}…` : completo;
};

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('hora', 'Hora'),
  texto('usuario', 'Usuario'),
  texto('accion', 'Acción'),
  texto('recurso', 'Registro'),
  texto('referencia', 'Referencia'),
  texto('motivo', 'Motivo'),
  texto('detalle', 'Antes del cambio'),
];

/** «Auditoría de Ventas» (§14.2, S-06): quién hizo qué, cuándo y por qué. */
export function armarAuditoriaDeVentas(entradas: readonly EntradaDeAuditoria[]): CuerpoDeReporte {
  return {
    totales: [totalEntero('entradas', 'Entradas', entradas.length)],
    secciones: [
      {
        clave: 'entradas',
        titulo: 'Entradas',
        columnas: COLUMNAS,
        filas: entradas.map(({ anterior, ...e }) => ({ ...e, detalle: detalleDe(anterior) })),
      },
    ],
  };
}

/** Lo que se vendió mientras una función estaba apagada o encendida (§24.10, «historial de ventanas»). */
export interface VentanaDeFuncion {
  funcion: string;
  desde: string;
  hasta: string | null;
  apagadaPor: string | null;
  autorizadaPor: string | null;
  motivo: string | null;
  ventas: number;
  total: string;
}

export function armarVentanas(ventanas: readonly VentanaDeFuncion[]): CuerpoDeReporte {
  return {
    totales: [totalEntero('ventanas', 'Ventanas', ventanas.length)],
    secciones: [
      {
        clave: 'ventanas',
        titulo: 'Funciones apagadas',
        columnas: [
          texto('funcion', 'Función'),
          fecha('desde', 'Apagada'),
          fecha('hasta', 'Encendida'),
          texto('apagadaPor', 'Apagó'),
          texto('autorizadaPor', 'Autorizó'),
          texto('motivo', 'Motivo'),
          entero('ventas', 'Ventas en la ventana'),
          dinero('total', 'Total vendido'),
        ],
        filas: ventanas.map((v) => ({ ...v })),
      },
    ],
  };
}
