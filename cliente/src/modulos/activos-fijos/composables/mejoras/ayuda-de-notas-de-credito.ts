/**
 * Las notas de ayuda de CT-ORI-e sobre las notas de crédito aplicadas a un activo (C-1 a C-4 y C-6), validadas por
 * `contador-guatemala`. Ningún texto cita un artículo de ley.
 */
export interface NotaDeAyuda {
  titulo: string;
  puntos: string[];
  /** Habla de partidas o del balance: solo sirve a quien lleva la contabilidad en la aplicación. */
  soloConContabilidad?: boolean;
}

const NOTAS: NotaDeAyuda[] = [
  {
    titulo: 'Desde cuándo cuenta el costo',
    puntos: [
      'El costo de una mejora o de un costo posterior cuenta desde la fecha de la mejora, en el libro contable y en ' +
        'el fiscal: es el día en que quedó incorporada al bien. La factura conserva su propia fecha.',
    ],
  },
  {
    titulo: 'Si anula una nota de crédito de otro ejercicio',
    puntos: [
      'Si la nota dejó exceso sobre el valor en libros, la partida va a ajustes de ejercicios anteriores. No corrige ' +
        'la declaración del ISR del año anterior: su contador decide si se rectifica.',
    ],
    soloConContabilidad: true,
  },
  {
    titulo: 'Si anula una nota que ya estaba en la apertura de la contabilidad',
    puntos: [
      'El exceso va a apertura por regularizar. Su contador la salda contra otros ingresos si la nota es del ' +
        'ejercicio en que inició la contabilidad, o contra ajustes de ejercicios anteriores si es de uno anterior.',
    ],
    soloConContabilidad: true,
  },
  {
    titulo: 'Depreciación acumulada con saldo deudor',
    puntos: [
      'Si la empresa empieza a depreciar el mes siguiente, un balance a mitad de mes puede mostrar saldo deudor en ' +
        'la depreciación acumulada después de una nota de crédito. Desaparece al cerrar el mes.',
    ],
    soloConContabilidad: true,
  },
  {
    titulo: 'Si no puede guardar una mejora por una nota de crédito posterior',
    puntos: [
      'Si anula la nota en su mismo mes, vuelva a aplicarla con su fecha original.',
      'Si la anula en un mes posterior, aplíquela con la fecha de la anulación. Con la fecha original, el balance de ' +
        'fin de mes mostraría la nota dos veces. Puede quedar un exceso menor, que se compensa con la depreciación ' +
        'de esos meses.',
      'Si el activo tiene cambios posteriores, anúlelos antes, del último al primero.',
      'Si la nota ya no se puede anular, consulte a su contador. No cambie la fecha real de la mejora solo para ' +
        'poder guardarla.',
    ],
  },
];

/** Las notas que le sirven a la empresa: las de partidas y balance solo con Contabilidad activa. */
export const notasDeAyuda = (conContabilidad: boolean): NotaDeAyuda[] =>
  NOTAS.filter((nota) => conContabilidad || !nota.soloConContabilidad);
