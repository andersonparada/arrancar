import { definirRecurso, entero, lista, texto } from '../../src/definicion/indice.js';

/**
 * Instalación de una finca (galpón, corral…) donde puede estar un lote (GP-19 = a, paso GAN-E-b9). El generador solo
 * arma lo básico: la finca y su alcance, eliminar, el selector del lote y los traslados se completan a mano
 * (`docs/modulos/diseno-ganaderia.md`, «GAN-E-b9 hecho»). Genere su código con:
 *   npm run generar -- recurso ganaderia/instalacion
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Instalacion',
  plural: 'Instalaciones',
  textos: { singular: 'instalación', plural: 'instalaciones' },
  genero: 'femenino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Fence',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, largoMaximo: 80 }),
    tipo: lista(
      {
        corral: 'Corral',
        galpon: 'Galpón',
        porqueriza: 'Porqueriza',
        maternidad: 'Maternidad (cerdas)',
        precebo: 'Precebo (lechones)',
        aprisco: 'Aprisco',
        caballeriza: 'Caballeriza',
        establo: 'Establo',
        otro: 'Otro',
      },
      { requerido: true },
    ),
    capacidad: entero({ minimo: 1, etiqueta: 'Capacidad (cabezas)' }),
  },
});
