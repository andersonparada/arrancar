/** Textos de la pantalla «Cuadre con la SAT». */

export const VENTANA_DEL_CUADRE = {
  titulo: 'Cuadre con la SAT',
  descripcion: 'Compara lo que la SAT tiene de los DTE emitidos con el libro de ventas del mes.',
} as const;

/** Las cuatro listas del cuadre, con lo que significa cada una y qué hacer. */
export const SECCIONES_DEL_CUADRE = {
  sinRegistrar: {
    titulo: 'DTE de la SAT sin registrar',
    ayuda: 'La SAT tiene estos DTE vigentes y el libro del mes no los tiene bien. Cada uno dice qué hacer.',
  },
  anuladosEnLaSat: {
    titulo: 'Anulados en la SAT y vigentes en el libro',
    ayuda: 'El emisor los anuló en la SAT. Anule el documento en el libro con la causa «Anulado por el emisor».',
  },
  montosDistintos: {
    titulo: 'Montos distintos',
    ayuda: 'El total o el IVA del libro no es el que dice la SAT.',
  },
  sinDte: {
    titulo: 'Registrados que la SAT no tiene',
    ayuda: 'Documentos con autorización FEL que no están en lo importado: puede ser un error de captura.',
  },
} as const;

export const TEXTO_DE_RECTIFICAR = 'El mes ya se declaró: hay que rectificar ese mes.';
export const TEXTO_DE_QUE_CUADRA = 'El libro cuadra con la SAT: no hay diferencias.';
export const TEXTO_SIN_DIFERENCIAS = 'Sin diferencias en esta lista.';

/** Qué decir de un DTE de «sin registrar» según su razón. */
export const RAZONES_DE_SIN_REGISTRAR = {
  por_registrar: {
    estado: (descartado: boolean) => (descartado ? 'Descartado' : 'Pendiente'),
    ayuda: 'Regístrelo desde la bandeja de DTE emitidos.',
  },
  anulado_en_el_libro: {
    estado: () => 'Registrado, anulado en el libro',
    ayuda:
      'Su documento se anuló en el libro («Anulado por el emisor») pero la SAT lo tiene vigente. Revise si la SAT de verdad lo anuló; si no, vuelva a subir el archivo de la SAT o corrija el documento.',
  },
  en_otro_periodo: {
    estado: () => 'Registrado en el libro de otro mes',
    ayuda: 'Su documento quedó en el libro de otro mes, así que este mes no lo tiene. Corrija la fecha del documento.',
  },
} as const;
