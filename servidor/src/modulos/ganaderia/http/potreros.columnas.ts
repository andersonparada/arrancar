import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los potreros (solo exportar): la parcela, sus datos ganaderos y lo que tiene hoy. */
export const columnasDePotreros = (): Columna[] => [
  { clave: 'codigo', titulo: 'Código', requerido: true, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'localidadNombre', titulo: 'Finca', requerido: true, tipo: 'texto' },
  { clave: 'superficieUtilM2', titulo: 'Superficie útil (m²)', requerido: false, tipo: 'decimal' },
  { clave: 'tipoDePasto', titulo: 'Tipo de pasto', requerido: false, tipo: 'texto' },
  { clave: 'fuenteDeAgua', titulo: 'Fuente de agua', requerido: false, tipo: 'texto' },
  { clave: 'capacidadUa', titulo: 'Capacidad (UA)', requerido: false, tipo: 'decimal' },
  { clave: 'diasDeDescanso', titulo: 'Días de descanso', requerido: false, tipo: 'entero' },
  { clave: 'cabezas', titulo: 'Cabezas', requerido: false, tipo: 'entero' },
  { clave: 'unidadesAnimal', titulo: 'Unidades animal', requerido: false, tipo: 'decimal' },
  { clave: 'cargaUaPorHa', titulo: 'Carga (UA/ha)', requerido: false, tipo: 'decimal' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
