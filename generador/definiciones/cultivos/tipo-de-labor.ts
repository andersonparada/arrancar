import { definirRecurso, referencia, siNo, texto } from '../../src/definicion/indice.js';

/**
 * Tipo de labor (siembra, fertilización, corte…): catálogo editable de cada empresa, con el rubro al que carga su
 * costo (`docs/modulos/diseno-cultivos.md` §5.4 y §22.4). Se siembra al listar por primera vez. Genere su código con:
 *   npm run generar -- recurso cultivos/tipo-de-labor
 */
export const recurso = definirRecurso({
  modulo: 'cultivos',
  entidad: 'TipoDeLabor',
  plural: 'TiposDeLabor',
  textos: { singular: 'tipo de labor', plural: 'tipos de labor' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Hammer',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 60 }),
    rubro: referencia('Rubro', { requerido: true }),
    aplicaInsumos: siNo({ etiqueta: 'Aplica insumos' }),
    esCosecha: siNo({ etiqueta: 'Es cosecha' }),
    esTransformacion: siNo({ etiqueta: 'Es transformación (curado, ensilado)' }),
  },
});
