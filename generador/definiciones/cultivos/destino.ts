import { definirRecurso, texto } from '../../src/definicion/indice.js';

/**
 * Destino de un ciclo (grano, silo, forraje verde, elote): catálogo editable de cada empresa
 * (`docs/modulos/diseno-cultivos.md` §22.3). Se siembra al listar por primera vez. Genere su código con:
 *   npm run generar -- recurso cultivos/destino
 */
export const recurso = definirRecurso({
  modulo: 'cultivos',
  entidad: 'Destino',
  plural: 'Destinos',
  textos: { singular: 'destino', plural: 'destinos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Split',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 40 }),
  },
});
