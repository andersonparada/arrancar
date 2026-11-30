import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  ReporteDeHistorialDeUsosDto,
  ReporteDeParcelasIncompletasDto,
  ReporteDeSuperficieDto,
} from '../aplicacion/dto/reportes.dto.js';
import { dinero, entero, fecha, NOTA_DE_ALCANCE, ROTULOS, rotulo, siNo, texto } from './columnas-de-reporte.js';

/** Una fila del Excel de superficie: un uso de una localidad o el total de la localidad. */
export interface FilaExportadaDeSuperficie {
  localidad: string;
  uso: string | null;
  parcelas: number | null;
  totalM2: string | null;
  utilM2: string | null;
  totalHa: string | null;
  utilHa: string | null;
  totalMz: string | null;
  utilMz: string | null;
}

const SIN_SUPERFICIE: FilaExportadaDeSuperficie = {
  localidad: '',
  uso: null,
  parcelas: null,
  totalM2: null,
  utilM2: null,
  totalHa: null,
  utilHa: null,
  totalMz: null,
  utilMz: null,
};

export function aFilasDeSuperficie(reporte: ReporteDeSuperficieDto): FilaExportadaDeSuperficie[] {
  const filas = reporte.filas.map(({ localidadId: _id, esTotal, uso, localidadNombre, ...cifras }) => ({
    ...cifras,
    localidad: localidadNombre,
    uso: esTotal ? 'Total de la localidad' : rotulo(ROTULOS.usos, uso),
  }));
  const notas = reporte.notas.map((nota) => ({ ...SIN_SUPERFICIE, localidad: nota }));
  const alcance = reporte.soloLocalidadesAsignadas ? [{ ...SIN_SUPERFICIE, localidad: NOTA_DE_ALCANCE }] : [];
  return [...filas, ...notas, ...alcance];
}

export const columnasDeSuperficie: Columna[] = [
  { clave: 'localidad', titulo: 'Localidad', requerido: true, tipo: 'texto' },
  texto('uso', 'Uso'),
  entero('parcelas', 'Parcelas'),
  dinero('totalM2', 'Total (m²)'),
  dinero('utilM2', 'Útil (m²)'),
  dinero('totalHa', 'Total (ha)'),
  dinero('utilHa', 'Útil (ha)'),
  dinero('totalMz', 'Total (mz)'),
  dinero('utilMz', 'Útil (mz)'),
];

/** Una fila del Excel del historial de usos. */
export interface FilaExportadaDeHistorialDeUsos {
  localidad: string;
  codigo: string | null;
  parcela: string | null;
  uso: string | null;
  detalle: string | null;
  desde: string | null;
  hasta: string | null;
  licenciaInab: string | null;
}

export function aFilasDeHistorialDeUsos(reporte: ReporteDeHistorialDeUsosDto): FilaExportadaDeHistorialDeUsos[] {
  const filas = reporte.filas.map((fila) => ({
    localidad: fila.localidadNombre,
    codigo: fila.parcelaCodigo,
    parcela: fila.parcelaNombre,
    uso: rotulo(ROTULOS.usos, fila.uso),
    detalle: fila.detalle,
    desde: fila.desde,
    hasta: fila.hasta,
    licenciaInab: fila.licenciaInab,
  }));
  const nota = { localidad: NOTA_DE_ALCANCE, codigo: null, parcela: null, uso: null };
  return reporte.soloLocalidadesAsignadas
    ? [...filas, { ...nota, detalle: null, desde: null, hasta: null, licenciaInab: null }]
    : filas;
}

export const columnasDeHistorialDeUsos: Columna[] = [
  { clave: 'localidad', titulo: 'Localidad', requerido: true, tipo: 'texto' },
  texto('codigo', 'Código'),
  texto('parcela', 'Parcela'),
  texto('uso', 'Uso'),
  texto('detalle', 'Detalle'),
  fecha('desde', 'Desde'),
  fecha('hasta', 'Hasta'),
  texto('licenciaInab', 'Licencia del INAB'),
];

/** Una fila del Excel de parcelas con datos incompletos. */
export interface FilaExportadaDeParcelaIncompleta {
  localidad: string;
  codigo: string | null;
  parcela: string | null;
  sinInmueble: boolean | null;
  sinMedicion: boolean | null;
}

export function aFilasDeParcelasIncompletas(
  reporte: ReporteDeParcelasIncompletasDto,
): FilaExportadaDeParcelaIncompleta[] {
  const filas = reporte.filas.map((fila) => ({
    localidad: fila.localidadNombre,
    codigo: fila.codigo,
    parcela: fila.nombre,
    sinInmueble: fila.sinInmueble,
    sinMedicion: fila.sinMedicion,
  }));
  const nota = { localidad: NOTA_DE_ALCANCE, codigo: null, parcela: null, sinInmueble: null, sinMedicion: null };
  return reporte.soloLocalidadesAsignadas ? [...filas, nota] : filas;
}

export const columnasDeParcelasIncompletas: Columna[] = [
  { clave: 'localidad', titulo: 'Localidad', requerido: true, tipo: 'texto' },
  texto('codigo', 'Código'),
  texto('parcela', 'Parcela'),
  siNo('sinInmueble', 'Sin inmueble'),
  siNo('sinMedicion', 'Sin medición'),
];
