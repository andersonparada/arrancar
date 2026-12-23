import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiJornadas, type ListaDeJornadas } from '../../servicios/jornadas.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';

const VACIA: ListaDeJornadas = {
  jornadas: [],
  totales: { personas: 0, jornales: '0', unidades: [], montoEsperado: null },
};

const haceDias = (dias: number): string => fechaDeHoy(new Date(Date.now() - dias * 86_400_000));

/** Las jornadas de una cuadrilla entre dos fechas (por omisión el último mes), con sus totales. */
export function usarJornadasDeLaCuadrilla(cuadrillaId: string) {
  const desde = ref(haceDias(30));
  const hasta = ref(fechaDeHoy());
  const carga = usarCarga(
    () => apiJornadas.listar({ cuadrillaId, desde: desde.value, hasta: hasta.value }),
    VACIA,
    'No se pudieron cargar las jornadas.',
  );
  watch([desde, hasta], () => {
    if (desde.value && hasta.value) void carga.cargar();
  });
  return { desde, hasta, lista: carga.datos, cargando: carga.cargando };
}
