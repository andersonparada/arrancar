import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import type { EstablecimientoDto } from '../aplicacion/dto/establecimiento.dto.js';

/** El establecimiento como sale en el Excel: las especies van en una sola celda, separadas por «;». */
export type EstablecimientoParaExcel = EstablecimientoDto & { especiesEnTexto: string };

const TENENCIAS = { propia: 'Propia', arrendada: 'Arrendada', ajena: 'Ajena' };

/** Las columnas del Excel de los establecimientos (solo exportar), en el orden del formulario. */
export const columnasDeEstablecimientos = (localidades: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'localidadId',
    titulo: 'Finca',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    tambienPorCodigo: true,
    opciones: localidades,
  },
  { clave: 'cue', titulo: 'CUE', requerido: false, tipo: 'texto' },
  { clave: 'inscritoEnMaga', titulo: 'Inscrito en el MAGA', requerido: true, tipo: 'siNo' },
  { clave: 'fechaDeInscripcion', titulo: 'Fecha de inscripción', requerido: false, tipo: 'fecha' },
  { clave: 'georreferenciadoAnteSat', titulo: 'Georreferenciado ante la SAT', requerido: true, tipo: 'siNo' },
  { clave: 'tenencia', titulo: 'Tenencia', requerido: true, tipo: 'lista', opciones: TENENCIAS },
  { clave: 'titular', titulo: 'Titular', requerido: false, tipo: 'texto' },
  { clave: 'especiesEnTexto', titulo: 'Especies', requerido: false, tipo: 'texto' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
