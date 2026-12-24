import { ref } from 'vue';

/** Por qué se volvió a la pantalla de entrada, para decirlo ahí. Solo en memoria. */
const motivo = ref<string | null>(null);

export const SESION_VENCIDA = 'Su sesión venció. Vuelva a entrar.';

export const motivoDeSalida = {
  leer: () => motivo.value,
  anotar: (texto: string | null) => void (motivo.value = texto),
};
