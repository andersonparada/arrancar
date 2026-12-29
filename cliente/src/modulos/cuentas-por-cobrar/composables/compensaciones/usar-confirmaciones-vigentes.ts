import { ref, watch, type Ref } from 'vue';
import { sinErrorDe } from '@/modulos/core/composables/usar-formulario';
import { lineasDe, type EdicionDeCompensacion, type Montos } from './edicion-de-compensacion';

export const CONFIRMACIONES = [
  'confirmoSinRetencionPorCobrar',
  'confirmoSinRetencionPorPagar',
  'confirmoElUmbral',
] as const;

export type Confirmacion = (typeof CONFIRMACIONES)[number];

export type Preguntas = Partial<Record<Confirmacion, string>>;

const firmaDelLado = (montos: Montos): string =>
  JSON.stringify(lineasDe(montos).sort((a, b) => a.cargoId.localeCompare(b.cargoId)));

/** Lo que además de los documentos cambia lo que se avisó del umbral. */
const firmaDelPapel = ({ fecha, tipoDeRespaldo, numeroDeRespaldo, fechaDeRespaldo }: EdicionDeCompensacion): string =>
  JSON.stringify([fecha, tipoDeRespaldo, numeroDeRespaldo.trim(), fechaDeRespaldo]);

function alCambiarLoPreguntado(
  edicion: Ref<EdicionDeCompensacion>,
  retirar: (...campos: Confirmacion[]) => void,
): void {
  watch(
    () => firmaDelLado(edicion.value.porCobrar),
    () => retirar('confirmoSinRetencionPorCobrar', 'confirmoElUmbral'),
  );
  watch(
    () => firmaDelLado(edicion.value.porPagar),
    () => retirar('confirmoSinRetencionPorPagar', 'confirmoElUmbral'),
  );
  watch(
    () => firmaDelPapel(edicion.value),
    () => retirar('confirmoElUmbral'),
  );
}

/**
 * Lo que se confirmó vale solo para lo que se preguntó: al cambiar los documentos o montos de un lado (y, para el
 * umbral, la fecha o el respaldo) se desmarca y el servidor vuelve a preguntar. Guarda además cada pregunta, para que
 * la casilla marcada siga diciendo de qué documentos habla aunque otro intento falle por otra causa.
 */
export function usarConfirmacionesVigentes(
  edicion: Ref<EdicionDeCompensacion>,
  errores: Ref<Record<string, string>>,
): Ref<Preguntas> {
  const preguntas = ref<Preguntas>({});

  function retirar(...campos: Confirmacion[]): void {
    for (const campo of campos) {
      edicion.value[campo] = false;
      delete preguntas.value[campo];
      errores.value = sinErrorDe(errores.value, campo);
    }
  }

  watch(errores, (nuevos) => {
    for (const campo of CONFIRMACIONES) if (nuevos[campo]) preguntas.value[campo] = nuevos[campo];
  });
  alCambiarLoPreguntado(edicion, retirar);
  return preguntas;
}
