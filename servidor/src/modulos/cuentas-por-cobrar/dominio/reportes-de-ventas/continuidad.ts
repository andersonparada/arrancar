import type { ContinuidadLeida, DocumentoPorRevisarLeido } from './filas-leidas.js';
import {
  entero,
  fecha,
  siNo,
  suma,
  texto,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

const COLUMNAS_DE_CONTINUIDAD = [
  texto('numeracion', 'Numeración'),
  texto('prefijo', 'Prefijo'),
  entero('anio', 'Año'),
  entero('numeroInicial', 'Número inicial fijado'),
  texto('reemplazaA', 'Reemplaza a'),
  texto('reemplazadaPor', 'Reemplazada por'),
  entero('primero', 'Primero'),
  entero('ultimo', 'Último'),
  entero('emitidos', 'Emitidos'),
  entero('vigentes', 'Vigentes'),
  entero('anulados', 'Anulados'),
  entero('faltantes', 'Faltan'),
  texto('numerosFaltantes', 'Números que faltan'),
];

const COLUMNAS_POR_REVISAR = [
  texto('numeracion', 'Numeración'),
  texto('numero', 'Número'),
  fecha('fecha', 'Fecha'),
  fecha('registradoEl', 'Registrado el'),
  siNo('fechaAnteriorAlPrevio', 'Fecha anterior a la del número previo'),
  siNo('despuesDelCierre', 'Registrado después del cierre del año'),
];

const porRevisar = (documentos: readonly DocumentoPorRevisarLeido[]): SeccionDeReporte => ({
  clave: 'por-revisar',
  titulo: 'Documentos por revisar',
  columnas: COLUMNAS_POR_REVISAR,
  filas: documentos.map((documento) => ({ ...documento })),
});

export interface DatosDeContinuidad {
  numeraciones: readonly ContinuidadLeida[];
  documentos: readonly DocumentoPorRevisarLeido[];
  /** Quien pide no ve todas las cajas: la lista de documentos puede estar incompleta (los números no). */
  soloLoVisible: boolean;
}

/** Continuidad de cada numeración de control: siempre completa, sin montos ni clientes (§25.10, SEG-NC4). */
export function armarContinuidad({ numeraciones, documentos, soloLoVisible }: DatosDeContinuidad): CuerpoDeReporte {
  const faltantes = suma(numeraciones, (n) => n.faltantes);
  return {
    totales: [totalEntero('faltantes', 'Números que faltan', faltantes)],
    notas: soloLoVisible ? ['«Documentos por revisar» solo incluye los de las cajas que usted puede ver.'] : [],
    secciones: [
      {
        clave: 'numeraciones',
        titulo: 'Numeraciones',
        columnas: COLUMNAS_DE_CONTINUIDAD,
        filas: numeraciones.map((n) => ({ ...n, numerosFaltantes: n.numerosFaltantes.join(', ') || null })),
      },
      porRevisar(documentos),
    ],
  };
}
