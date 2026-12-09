import { definirRecurso, fecha, lista, siNo, texto, textoLargo } from '../../src/definicion/indice.js';

/**
 * Establecimiento pecuario: los datos sanitarios de una finca (CUE, inscripción en el MAGA, tenencia y titular). La
 * localidad, el titular tercero y las especies son de otros módulos o listas y se completan a mano
 * (`docs/modulos/diseno-ganaderia.md` §5.1). Genere su código con:
 *   npm run generar -- recurso ganaderia/establecimiento
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Establecimiento',
  plural: 'Establecimientos',
  textos: { singular: 'establecimiento', plural: 'establecimientos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Warehouse',
  baja: 'eliminar',
  mostrar: 'cue',
  campos: {
    cue: texto({ requerido: true, unico: true, largoMaximo: 13 }),
    inscritoEnMaga: siNo(),
    fechaDeInscripcion: fecha(),
    georreferenciadoAnteSat: siNo(),
    tenencia: lista({ propia: 'Propia', arrendada: 'Arrendada', ajena: 'Ajena' }, { requerido: true }),
    titular: texto({ largoMaximo: 150 }),
    observaciones: textoLargo(),
  },
});
