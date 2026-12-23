import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los tipos de labor: los mismos datos del formulario, en el mismo orden. */
export const columnasDeTiposDeLabor = (opciones: Record<'rubroId', () => Promise<OpcionDeReferencia[]>>): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'rubroId',
    titulo: 'Rubro',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'rubroNombre',
    opciones: opciones.rubroId,
  },
  { clave: 'aplicaInsumos', titulo: 'Aplica insumos', requerido: true, tipo: 'siNo' },
  { clave: 'esCosecha', titulo: 'Es cosecha', requerido: true, tipo: 'siNo' },
  { clave: 'esTransformacion', titulo: 'Es transformación (curado, secado, ensilado)', requerido: true, tipo: 'siNo' },
  { clave: 'unidadSugerida', titulo: 'Unidad de pago sugerida', requerido: false, tipo: 'texto' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
