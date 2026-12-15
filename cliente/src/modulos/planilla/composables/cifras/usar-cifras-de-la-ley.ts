import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCifrasDeLaLey, type FilasDeCifras, type TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';
import { pestanaDe } from './catalogo-de-cifras';
import { fechaDeHoy } from './fecha-de-hoy';
import { tarjetasDe } from './tarjetas-de-cifras';

/** Lo que se trajo y de qué tabla era: una respuesta tardía de otra pestaña nunca se lee con el conversor equivocado. */
interface Traida {
  tabla: TablaDeCifra;
  filas: FilasDeCifras[TablaDeCifra][];
}

export type ModoDeLectura = 'vigente' | 'historial';

/** Soporte → Parámetros legales: la tabla elegida, lo que rige en una fecha o su historial completo. */
export function usarCifrasDeLaLey() {
  const tabla = ref<TablaDeCifra>('parametros');
  const modo = ref<ModoDeLectura>('vigente');
  const fecha = ref(fechaDeHoy());
  const soloHistorial = computed(() => pestanaDe(tabla.value).soloHistorial === true);

  async function traer(): Promise<Traida> {
    const elegida = tabla.value;
    const rige = modo.value === 'vigente' && !soloHistorial.value;
    const filas = await apiCifrasDeLaLey.listar(elegida, rige ? fecha.value || fechaDeHoy() : undefined);
    return { tabla: elegida, filas };
  }

  const { datos, cargando, cargar } = usarCarga<Traida>(
    traer,
    { tabla: 'parametros', filas: [] },
    'No se pudieron cargar las cifras de la ley.',
  );
  watch([tabla, modo, fecha], () => void cargar());

  const tarjetas = computed(() => tarjetasDe(datos.value.tabla, datos.value.filas as never));
  return { tabla, modo, fecha, soloHistorial, tarjetas, cargando, recargar: cargar };
}
