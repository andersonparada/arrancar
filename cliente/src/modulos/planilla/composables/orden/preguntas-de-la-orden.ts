/** Las preguntas con texto de la ficha de una orden. */
import type { PreguntaConTexto } from './usar-motivo';

type AlConfirmar = PreguntaConTexto['alConfirmar'];

export const preguntaDeConfirmarAnulacion = (alConfirmar: AlConfirmar): PreguntaConTexto => ({
  titulo: 'Confirmar la anulación por error',
  explicacion:
    'La orden se anuló, pero sigue contando frente a las demás hasta que otra persona confirme que fue un error de ' +
    'registro. Si el juzgado la levantó, no la confirme.',
  etiqueta: 'Qué se registró mal',
  textoConfirmar: 'Pedir la confirmación',
  minimo: 10,
  maximo: 300,
  peligroso: false,
  alConfirmar,
});

export const preguntaDeAnularInforme = (alConfirmar: AlConfirmar): PreguntaConTexto => ({
  titulo: 'Anular el informe',
  explicacion: 'El informe queda anotado como anulado y deja de contar como informado.',
  etiqueta: 'Motivo',
  textoConfirmar: 'Anular informe',
  minimo: 1,
  maximo: 300,
  peligroso: true,
  alConfirmar,
});

export const preguntaDeAcuse = (alConfirmar: AlConfirmar): PreguntaConTexto => ({
  titulo: 'Anotar el acuse de recibo',
  explicacion: 'Lo que prueba que el juzgado recibió el informe.',
  etiqueta: 'Acuse de recibo',
  textoConfirmar: 'Guardar',
  minimo: 1,
  maximo: 150,
  peligroso: false,
  alConfirmar,
});
