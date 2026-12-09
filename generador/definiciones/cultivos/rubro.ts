import { definirRecurso, entero, texto } from '../../src/definicion/indice.js';

/**
 * Rubro de costo de un ciclo (preparación de tierra, siembra, fertilización…): catálogo editable de cada empresa
 * (`docs/modulos/diseno-cultivos.md` §5.4). Se siembra al listar por primera vez. Genere su código con:
 *   npm run generar -- recurso cultivos/rubro
 */
export const recurso = definirRecurso({
  modulo: 'cultivos',
  entidad: 'Rubro',
  plural: 'Rubros',
  textos: { singular: 'rubro', plural: 'rubros' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'ListTree',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 60 }),
    orden: entero({ requerido: true, minimo: 0, maximo: 999 }),
  },
});
