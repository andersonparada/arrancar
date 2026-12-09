import { definirRecurso, entero, fecha, lista, siNo, texto } from '../../src/definicion/indice.js';

/**
 * Fiesta local: el día de la festividad de una localidad (Código de Trabajo, art. 127), que la planilla paga como
 * asueto (`docs/modulos/diseno-planilla.md` §5.3c). La localidad (`localidadId`) y su alcance por registro se
 * agregan a mano sobre lo generado: el generador solo referencia entidades del mismo módulo. Genere su código con:
 *   npm run generar -- recurso planilla/fiesta-local
 */
export const recurso = definirRecurso({
  modulo: 'planilla',
  entidad: 'FiestaLocal',
  plural: 'FiestasLocales',
  textos: { singular: 'fiesta local', plural: 'fiestas locales' },
  genero: 'femenino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'PartyPopper',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, largoMaximo: 80 }),
    repeticion: lista({ anual: 'Todos los años', unica: 'Solo una fecha' }, { requerido: true }),
    mes: entero({ minimo: 1, maximo: 12 }),
    dia: entero({ minimo: 1, maximo: 31 }),
    fecha: fecha(),
    medioDia: siNo({ etiqueta: 'Solo medio día' }),
  },
});
