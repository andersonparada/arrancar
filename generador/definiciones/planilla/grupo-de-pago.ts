import { definirRecurso, fecha, lista, texto } from '../../src/definicion/indice.js';

/**
 * Grupo de pago: los trabajadores que se pagan juntos con la misma periodicidad (`docs/modulos/diseno-planilla.md`
 * §5.12). La localidad (`localidadId`) y el alcance por grupo (con su tabla de accesos) se agregan a mano sobre lo
 * generado. Genere su código con:
 *   npm run generar -- recurso planilla/grupo-de-pago
 */
export const recurso = definirRecurso({
  modulo: 'planilla',
  entidad: 'GrupoDePago',
  plural: 'GruposDePago',
  textos: { singular: 'grupo de pago', plural: 'grupos de pago' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'UsersRound',
  baja: 'inactivar',
  campos: {
    codigo: texto({ requerido: true, unico: true, largoMaximo: 12 }),
    nombre: texto({ requerido: true, unico: true, largoMaximo: 80 }),
    periodicidad: lista(
      { mensual: 'Mensual', quincenal: 'Quincenal', catorcenal: 'Catorcenal', semanal: 'Semanal' },
      { requerido: true, etiqueta: 'Cada cuánto se paga' },
    ),
    fechaAncla: fecha({ requerido: true, etiqueta: 'Fecha ancla (inicio de un período)' }),
  },
});
