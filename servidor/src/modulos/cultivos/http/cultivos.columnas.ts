import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los cultivos: los mismos datos del formulario, en el mismo orden. */
export const columnasDeCultivos = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'clase',
    titulo: 'Clase',
    requerido: true,
    tipo: 'lista',
    opciones: { anual: 'Anual', permanente: 'Permanente', semipermanente: 'Semipermanente' },
  },
  { clave: 'nombreCientifico', titulo: 'Nombre científico', requerido: false, tipo: 'texto' },
  {
    clave: 'tratamientoDeSiembra',
    titulo: 'Tratamiento de la siembra',
    requerido: false,
    tipo: 'lista',
    opciones: { plantacion: 'Plantación', ciclo_productivo: 'Ciclo productivo' },
  },
  { clave: 'diasDeCiclo', titulo: 'Días de ciclo', requerido: false, tipo: 'entero' },
  { clave: 'mesesDeFormacion', titulo: 'Meses de formación', requerido: false, tipo: 'entero' },
  { clave: 'diasAPrimeraCosecha', titulo: 'Días a la primera cosecha', requerido: false, tipo: 'entero' },
  { clave: 'vidaProductivaMeses', titulo: 'Vida productiva (meses)', requerido: false, tipo: 'entero' },
  { clave: 'unidadDeRendimiento', titulo: 'Unidad del rendimiento', requerido: false, tipo: 'texto' },
  { clave: 'rendimientoEsperado', titulo: 'Rendimiento esperado por manzana', requerido: false, tipo: 'decimal' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
