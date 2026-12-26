import { ref } from 'vue';

export interface PreguntaConTexto {
  titulo: string;
  explicacion: string;
  etiqueta: string;
  textoConfirmar: string;
  /** Lo mínimo que hay que escribir. */
  minimo: number;
  maximo: number;
  peligroso: boolean;
  alConfirmar: (texto: string) => Promise<void>;
}

export const errorDelTexto = (texto: string, { minimo, maximo }: PreguntaConTexto): string | null => {
  const largo = texto.trim().length;
  return largo < minimo || largo > maximo ? `Escriba de ${minimo} a ${maximo} letras.` : null;
};

/** Una ventana que pide un texto (motivo o acuse) antes de actuar; un doble toque no envía dos veces. */
export function usarMotivo() {
  const pregunta = ref<PreguntaConTexto | null>(null);
  const texto = ref('');
  const error = ref<string | null>(null);
  const enviando = ref(false);

  const preguntar = (nueva: PreguntaConTexto) => {
    texto.value = '';
    error.value = null;
    pregunta.value = nueva;
  };

  async function confirmar(): Promise<void> {
    const actual = pregunta.value;
    if (!actual || enviando.value) return;
    error.value = errorDelTexto(texto.value, actual);
    if (error.value) return;
    enviando.value = true;
    await actual.alConfirmar(texto.value.trim()).finally(() => (enviando.value = false));
    pregunta.value = null;
  }

  const cerrar = () => (pregunta.value = null);
  return { pregunta, texto, error, enviando, preguntar, confirmar, cerrar };
}
