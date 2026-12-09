import { definirRecurso, dpi, siNo, texto } from '../../src/definicion/indice.js';

/**
 * Jornalero: trabajador de campo con su afiliación al IGSS (`docs/modulos/diseno-cultivos.md` §22.1, CU-P28 = a).
 * Es de la empresa y no de una localidad, porque un jornalero trabaja en varias fincas. Genere su código con:
 *   npm run generar -- recurso cultivos/jornalero
 */
export const recurso = definirRecurso({
  modulo: 'cultivos',
  entidad: 'Jornalero',
  plural: 'Jornaleros',
  textos: { singular: 'jornalero', plural: 'jornaleros' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'HardHat',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, largoMaximo: 120 }),
    dpi: dpi({ unico: true }),
    afiliadoIgss: siNo({ etiqueta: 'Afiliado al IGSS' }),
    numeroDeAfiliacion: texto({ largoMaximo: 20, etiqueta: 'Número de afiliación' }),
  },
});
