import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const TIPOS = {
  vacuna: 'Vacuna',
  desparasitante: 'Desparasitante',
  antibiotico: 'Antibiótico',
  antiinflamatorio: 'Antiinflamatorio',
  vitamina: 'Vitamina',
  hormonal: 'Hormonal',
  otro: 'Otro',
};

const UNIDADES = { ml: 'ml', cc: 'cc', g: 'g', mg: 'mg', dosis: 'Dosis', tableta: 'Tableta', otra: 'Otra' };

/** Las columnas del Excel de los productos sanitarios; el artículo de Inventarios se escribe por su código o nombre. */
export const columnasDeProductosSanitarios = (articulos: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'tipo', titulo: 'Tipo', requerido: true, tipo: 'lista', opciones: TIPOS },
  { clave: 'principioActivo', titulo: 'Principio activo', requerido: false, tipo: 'texto' },
  { clave: 'diasDeRetiroDeLeche', titulo: 'Días de retiro de leche', requerido: true, tipo: 'entero' },
  { clave: 'diasDeRetiroDeCarne', titulo: 'Días de retiro de carne', requerido: true, tipo: 'entero' },
  { clave: 'dosisSugerida', titulo: 'Dosis sugerida', requerido: false, tipo: 'decimal' },
  { clave: 'unidadDeDosis', titulo: 'Unidad de dosis', requerido: false, tipo: 'lista', opciones: UNIDADES },
  {
    clave: 'articuloId',
    titulo: 'Artículo de Inventarios',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: articulos,
  },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
