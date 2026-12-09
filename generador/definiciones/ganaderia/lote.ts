import { decimal, definirRecurso, fecha, lista, texto, textoLargo } from '../../src/definicion/indice.js';

/**
 * Lote de manejo (`docs/modulos/diseno-ganaderia.md` §5.5): un grupo de animales de una finca y una especie; con
 * metas es un plan de levante. El generador solo arma lo básico: la finca, el estado, el cierre, las pertenencias
 * (`animales_en_lotes`), agregar y sacar animales, cerrar y reabrir se completan a mano. Genere su código con:
 *   npm run generar -- recurso ganaderia/lote
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'Lote',
  plural: 'Lotes',
  textos: { singular: 'lote', plural: 'lotes' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'administracion',
  icono: 'Layers',
  baja: 'eliminar',
  mostrar: 'nombre',
  campos: {
    codigo: texto({ requerido: true, unico: true, largoMaximo: 20 }),
    nombre: texto({ requerido: true, largoMaximo: 120 }),
    especie: lista({ bovino: 'Bovinos', bubalino: 'Búfalos' }, { requerido: true }),
    finalidad: lista(
      {
        levante: 'Levante',
        engorde: 'Engorde',
        cria: 'Cría',
        ordeno: 'Ordeño',
        reemplazo: 'Reemplazo',
        descarte: 'Descarte',
        otro: 'Otro',
      },
      { requerido: true },
    ),
    fechaDeInicio: fecha({ requerido: true }),
    pesoMetaKg: decimal({ decimales: 2 }),
    gdpMetaKg: decimal({ decimales: 3 }),
    fechaObjetivo: fecha(),
    observaciones: textoLargo(),
  },
});
