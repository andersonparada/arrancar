import { definirRecurso, lista, texto } from '../../src/definicion/indice.js';

/**
 * Raza de la empresa, por especie. Se siembra al listar por primera vez, solo con las especies habilitadas
 * (`docs/modulos/diseno-ganaderia.md` §5.3). Genere su código con:
 *   npm run generar -- recurso ganaderia/raza
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Raza',
  plural: 'Razas',
  textos: { singular: 'raza', plural: 'razas' },
  genero: 'femenino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Dna',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, largoMaximo: 60 }),
    especie: lista({ bovino: 'Bovinos', bubalino: 'Búfalos' }, { requerido: true }),
  },
});
