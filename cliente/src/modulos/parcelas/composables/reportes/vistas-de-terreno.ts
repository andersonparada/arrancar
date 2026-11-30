import type {
  FilaDeHistorialDeUso,
  FilaDeParcelaIncompleta,
  FilaDeSuperficie,
  ReporteDeHistorialDeUsos,
  ReporteDeParcelasIncompletas,
  ReporteDeSuperficie,
} from '../../servicios/tipos-de-reportes';
import { decimalesDe } from '../superficie/edicion-de-superficie';
import { ETIQUETAS_DE_USO, etiquetaDe } from './etiquetas-de-parcelas';
import type { ColumnaDeVista, FilaDeVista, Formatos, VistaDeReporte } from './tipos-de-vista';

const COLUMNAS_DE_SUPERFICIE: ColumnaDeVista[] = [
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'uso', titulo: 'Uso' },
  { clave: 'parcelas', titulo: 'Parcelas', derecha: true },
  { clave: 'totalM2', titulo: 'Total (m²)', derecha: true },
  { clave: 'utilM2', titulo: 'Útil (m²)', derecha: true },
  { clave: 'totalHa', titulo: 'Total (ha)', derecha: true },
  { clave: 'utilHa', titulo: 'Útil (ha)', derecha: true },
  { clave: 'totalMz', titulo: 'Total (mz)', derecha: true },
  { clave: 'utilMz', titulo: 'Útil (mz)', derecha: true },
];

const COLUMNAS_DE_HISTORIAL: ColumnaDeVista[] = [
  { clave: 'parcela', titulo: 'Parcela' },
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'uso', titulo: 'Uso' },
  { clave: 'desde', titulo: 'Desde' },
  { clave: 'hasta', titulo: 'Hasta' },
  { clave: 'licencia', titulo: 'Licencia INAB' },
];

const COLUMNAS_DE_INCOMPLETAS: ColumnaDeVista[] = [
  { clave: 'parcela', titulo: 'Parcela' },
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'falta', titulo: 'Qué falta' },
];

function filaDeSuperficie(fila: FilaDeSuperficie, indice: number, formatos: Formatos): FilaDeVista {
  const m2 = decimalesDe('m2');
  const ha = decimalesDe('hectarea');
  const mz = decimalesDe('manzana');
  const uso = etiquetaDe(ETIQUETAS_DE_USO, fila.uso ?? 'sin_uso');
  return {
    id: `${fila.localidadId}-${fila.uso ?? 'total'}-${indice}`,
    enfasis: fila.esTotal,
    celdas: {
      localidad: fila.localidadNombre,
      uso: fila.esTotal ? 'Total de la localidad' : uso,
      parcelas: String(fila.parcelas),
      totalM2: formatos.cantidad(fila.totalM2, m2),
      utilM2: formatos.cantidad(fila.utilM2, m2),
      totalHa: formatos.cantidad(fila.totalHa, ha),
      utilHa: formatos.cantidad(fila.utilHa, ha),
      totalMz: formatos.cantidad(fila.totalMz, mz),
      utilMz: formatos.cantidad(fila.utilMz, mz),
    },
  };
}

/** Superficie por localidad y uso: una fila por uso y, al final de cada localidad, su total. */
export function vistaDeSuperficie(reporte: ReporteDeSuperficie, formatos: Formatos): VistaDeReporte {
  const totales = reporte.filas.filter((fila) => fila.esTotal);
  const parcelas = totales.reduce((suma, fila) => suma + fila.parcelas, 0);
  return {
    cifras: [
      { etiqueta: 'A la fecha', valor: formatos.fecha(reporte.fecha) },
      { etiqueta: 'Localidades', valor: String(totales.length) },
      { etiqueta: 'Parcelas (hojas)', valor: String(parcelas) },
    ],
    totales: null,
    tabla: {
      descripcion: 'Superficie de las parcelas activas por localidad y uso, en m², hectáreas y manzanas',
      columnas: COLUMNAS_DE_SUPERFICIE,
      filas: reporte.filas.map((fila, indice) => filaDeSuperficie(fila, indice, formatos)),
    },
  };
}

function filaDeHistorial(fila: FilaDeHistorialDeUso, indice: number, formatos: Formatos): FilaDeVista {
  const uso = etiquetaDe(ETIQUETAS_DE_USO, fila.uso);
  return {
    id: `${fila.parcelaId}-${fila.desde}-${indice}`,
    celdas: {
      parcela: `${fila.parcelaCodigo} · ${fila.parcelaNombre}`,
      localidad: fila.localidadNombre,
      uso: fila.detalle ? `${uso} (${fila.detalle})` : uso,
      desde: formatos.fecha(fila.desde),
      hasta: fila.hasta ? formatos.fecha(fila.hasta) : 'Vigente',
      licencia: formatos.texto(fila.licenciaInab),
    },
  };
}

/** Historial de usos: los períodos de cada parcela, para incentivos forestales, rotación y auditoría. */
export function vistaDeHistorialDeUsos(reporte: ReporteDeHistorialDeUsos, formatos: Formatos): VistaDeReporte {
  return {
    cifras: [{ etiqueta: 'Períodos', valor: String(reporte.filas.length) }],
    totales: null,
    tabla: {
      descripcion: 'Períodos de uso de cada parcela',
      columnas: COLUMNAS_DE_HISTORIAL,
      filas: reporte.filas.map((fila, indice) => filaDeHistorial(fila, indice, formatos)),
    },
  };
}

function filaIncompleta(fila: FilaDeParcelaIncompleta): FilaDeVista {
  const falta = [fila.sinInmueble ? 'Sin inmueble' : '', fila.sinMedicion ? 'Sin medición' : ''];
  return {
    id: fila.parcelaId,
    celdas: {
      parcela: `${fila.codigo} · ${fila.nombre}`,
      localidad: fila.localidadNombre,
      falta: falta.filter(Boolean).join(' y '),
    },
  };
}

/** Parcelas sin inmueble o sin medición: lo que falta completar. */
export function vistaDeParcelasIncompletas(reporte: ReporteDeParcelasIncompletas): VistaDeReporte {
  return {
    cifras: [
      { etiqueta: 'Parcelas con datos incompletos', valor: String(reporte.filas.length) },
      { etiqueta: 'Sin inmueble', valor: String(reporte.filas.filter((fila) => fila.sinInmueble).length) },
      { etiqueta: 'Sin medición', valor: String(reporte.filas.filter((fila) => fila.sinMedicion).length) },
    ],
    totales: null,
    tabla: {
      descripcion: 'Parcelas activas que no tienen inmueble o no tienen medición',
      columnas: COLUMNAS_DE_INCOMPLETAS,
      filas: reporte.filas.map(filaIncompleta),
    },
  };
}
