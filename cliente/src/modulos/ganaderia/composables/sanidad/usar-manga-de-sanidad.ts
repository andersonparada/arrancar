import { usarEstadoDeLaManga, usarCierreDeManga, usarRetomaDeManga } from '../pesos/usar-estado-de-la-manga';
import { usarPreparacionDeManga } from '../pesos/usar-preparacion-de-manga';
import { textoParaTerminarSanidad } from './aplicaciones-de-la-manga';
import { usarCapturaDeSanidad } from './usar-captura-de-sanidad';

/** La Manga de sanidad: preparar la jornada, aplicar un producto animal por animal o a todo el lote, y terminar. */
export function usarMangaDeSanidad() {
  const estado = usarEstadoDeLaManga();
  const captura = usarCapturaDeSanidad(estado.jornada, estado.animalesDelLote);
  usarRetomaDeManga(estado.iniciar, captura.recuperar, (actividad) => actividad === 'sanidad');
  const textoDeCierre = () =>
    `${textoParaTerminarSanidad(captura.aplicadas.value.length, captura.pendientes.value?.length ?? null)} ` +
    'Ya no se podrán agregar más aplicaciones a esta manga.';

  return {
    fase: estado.fase,
    jornada: estado.jornada,
    captura,
    preparacion: usarPreparacionDeManga(estado.iniciar, 'sanidad'),
    nueva: async () => {
      captura.aplicadas.value = [];
      await estado.reiniciar();
    },
    ...usarCierreDeManga(
      () => estado.jornada.value,
      textoDeCierre,
      () => (estado.fase.value = 'terminada'),
    ),
  };
}
