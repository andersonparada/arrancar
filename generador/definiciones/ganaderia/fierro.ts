import { definirRecurso, fecha, texto } from '../../src/definicion/indice.js';

/**
 * Fierro (marca de hierro con la que se señala el ganado) de la empresa. Sin imagen ni documento: los archivos
 * llegan en GAN-AR (`docs/modulos/diseno-ganaderia.md` §5.2). Genere su código con:
 *   npm run generar -- recurso ganaderia/fierro
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Fierro',
  plural: 'Fierros',
  textos: { singular: 'fierro', plural: 'fierros' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Stamp',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 60 }),
    numeroDeRegistro: texto({ largoMaximo: 40, unico: true }),
    fechaDeRegistro: fecha(),
    registradoEn: texto({ largoMaximo: 120 }),
    titular: texto({ largoMaximo: 150 }),
  },
});
