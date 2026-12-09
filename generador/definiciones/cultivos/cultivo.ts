import { decimal, definirRecurso, entero, lista, texto } from '../../src/definicion/indice.js';

/**
 * Cultivo (maíz, tabaco, papaya, café…): catálogo editable de cada empresa, con valores sugeridos de tiempos y
 * rendimiento que la empresa cambia (`docs/modulos/diseno-cultivos.md` §5.1, §22.2 y §22.11). Sus variedades y
 * productos se escriben a mano. Genere su código con:
 *   npm run generar -- recurso cultivos/cultivo
 */
export const recurso = definirRecurso({
  modulo: 'cultivos',
  entidad: 'Cultivo',
  plural: 'Cultivos',
  textos: { singular: 'cultivo', plural: 'cultivos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Sprout',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 80 }),
    clase: lista({ anual: 'Anual', permanente: 'Permanente', semipermanente: 'Semipermanente' }, { requerido: true }),
    nombreCientifico: texto({ largoMaximo: 120, etiqueta: 'Nombre científico' }),
    tratamientoDeSiembra: lista(
      { plantacion: 'Plantación', ciclo_productivo: 'Ciclo productivo' },
      { etiqueta: 'Tratamiento de la siembra' },
    ),
    diasDeCiclo: entero({ minimo: 1, maximo: 3650, etiqueta: 'Días de ciclo' }),
    mesesDeFormacion: entero({ minimo: 1, maximo: 240, etiqueta: 'Meses de formación' }),
    diasAPrimeraCosecha: entero({ minimo: 1, maximo: 3650, etiqueta: 'Días a la primera cosecha' }),
    vidaProductivaMeses: entero({ minimo: 1, maximo: 1200, etiqueta: 'Vida productiva (meses)' }),
    unidadDeRendimiento: texto({ largoMaximo: 30, etiqueta: 'Unidad del rendimiento' }),
    rendimientoEsperado: decimal({ decimales: 2, etiqueta: 'Rendimiento esperado por manzana' }),
  },
});
