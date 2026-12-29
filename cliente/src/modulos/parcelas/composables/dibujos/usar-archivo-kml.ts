import { computed, ref } from 'vue';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDibujos, type KmlLeido } from '../../servicios/dibujos.api';
import { dibujoDeArchivo, problemaDelArchivo, terrenosDe, type DatosDelLevantado } from './figura-leida';
import { usarGuardadoDeFigura } from './usar-guardado-de-figura';

/** Subir el archivo y quedarse con lo que trae; si solo un terreno sirve, ya queda elegido. */
function usarLecturaDeKml(parcelaId: string) {
  const { enviando, enviar } = usarFormulario();
  const leido = ref<KmlLeido | null>(null);
  const elegido = ref<number | null>(null);
  const clave = ref('');
  const problema = ref<string | null>(null);

  const elegir = (indice: number | null): void => {
    elegido.value = indice;
    clave.value = crypto.randomUUID();
  };

  const figurasLeidas = () => leido.value?.figuras ?? [];

  async function leer(archivo: File): Promise<void> {
    leido.value = null;
    elegir(null);
    problema.value = problemaDelArchivo(archivo);
    if (problema.value) return;
    await enviar(async () => (leido.value = await apiDibujos.leerKml(parcelaId, archivo)));
    const buenos = terrenosDe(figurasLeidas()).filter(({ figura }) => figura.geometria);
    if (buenos.length === 1) elegir(buenos[0]!.indice);
  }

  return { leido, elegido, clave, problema, leyendo: enviando, leer, elegir };
}

/** La pantalla «Dibujo desde un archivo KML». */
export function usarArchivoKml(parcelaId: string) {
  const lectura = usarLecturaDeKml(parcelaId);
  const guardado = usarGuardadoDeFigura(parcelaId);
  const terrenos = computed(() => terrenosDe(lectura.leido.value?.figuras ?? []));
  const figura = computed(() => lectura.leido.value?.figuras[lectura.elegido.value ?? -1] ?? null);
  usarAvisoAlSalir(() => figura.value !== null);

  async function guardar(datos: DatosDelLevantado): Promise<void> {
    const { leido, clave } = lectura;
    const geometria = figura.value?.geometria;
    if (!leido.value || !geometria) return;
    const dibujo = dibujoDeArchivo({ claveDeIdempotencia: clave.value, geometria, ...datos }, leido.value);
    await guardado.guardar(dibujo, () => (lectura.leido.value = null));
  }

  return { ...lectura, ...guardado, terrenos, figura, guardar };
}
