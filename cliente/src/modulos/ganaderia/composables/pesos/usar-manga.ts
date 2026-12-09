import { computed, type Ref } from 'vue';
import {
  pendientesDeLaManga,
  resumenDeLaManga,
  textoParaTerminarLaManga,
  type AnimalParaPesar,
  type PesadaCapturada,
} from './captura-de-manga';
import { usarCapturaDeManga } from './usar-captura-de-manga';
import { usarCierreDeManga, usarEstadoDeLaManga, usarRetomaDeManga } from './usar-estado-de-la-manga';
import { usarPreparacionDeManga } from './usar-preparacion-de-manga';

export type { FaseDeLaManga } from './usar-estado-de-la-manga';

/** Cuántos se han pesado, el promedio y, si la manga es de un lote, los que faltan. */
function usarResumenDeManga(pesadas: Ref<PesadaCapturada[]>, animalesDelLote: Ref<AnimalParaPesar[] | null>) {
  return {
    resumen: computed(() => resumenDeLaManga(pesadas.value)),
    pendientes: computed(() =>
      animalesDelLote.value ? pendientesDeLaManga(animalesDelLote.value, pesadas.value) : null,
    ),
  };
}

/** La pantalla Manga de pesaje: preparar la jornada, pesar en serie, terminar y ver el resumen. */
export function usarManga() {
  const estado = usarEstadoDeLaManga();
  const captura = usarCapturaDeManga(estado.jornada, estado.animalesDelLote);
  usarRetomaDeManga(estado.iniciar, captura.recuperar);
  const { resumen, pendientes } = usarResumenDeManga(captura.pesadas, estado.animalesDelLote);
  const textoDeCierre = () =>
    `${textoParaTerminarLaManga(resumen.value, pendientes.value?.length ?? null, captura.unidad.mostrar)} Ya no se podrán agregar más pesos a esta manga.`;

  return {
    fase: estado.fase,
    jornada: estado.jornada,
    captura,
    preparacion: usarPreparacionDeManga(estado.iniciar),
    resumen,
    pendientes,
    nueva: async () => {
      captura.pesadas.value = [];
      await estado.reiniciar();
    },
    ...usarCierreDeManga(
      () => estado.jornada.value,
      textoDeCierre,
      () => (estado.fase.value = 'terminada'),
    ),
  };
}
