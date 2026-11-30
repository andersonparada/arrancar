import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReferenciasDeCajas, type ReferenciaParaElegir } from '../../servicios/referencias-de-cajas.api';
import { opcionesDeReferencias } from './opciones-de-caja';

/**
 * Lo que se puede elegir en el formulario de la caja. Las localidades solo se piden a quien las ve en Empresas y las
 * bodegas a quien las ve en Inventarios, con ese módulo activo: sin ello el campo no se ofrece (y lo guardado se conserva).
 */
export function usarReferenciasDeCaja(edicion: Ref<{ localidadId: string | null; bodegaId: string | null }>) {
  const sesion = usarSesion();
  const puedeElegirLocalidad = sesion.puede('empresas.localidades.ver');
  const puedeElegirBodega = sesion.moduloActivo('inventarios') && sesion.puede('inventarios.bodegas.ver');
  const { datos: localidades } = usarCarga(
    async () => (puedeElegirLocalidad ? apiReferenciasDeCajas.localidades() : []),
    [] as ReferenciaParaElegir[],
    'No se pudieron cargar las localidades.',
  );
  const { datos: bodegas } = usarCarga(
    async () => (puedeElegirBodega ? apiReferenciasDeCajas.bodegas() : []),
    [] as ReferenciaParaElegir[],
    'No se pudieron cargar las bodegas.',
  );
  const opciones = computed(() => ({
    localidadId: opcionesDeReferencias(localidades.value, edicion.value.localidadId),
    bodegaId: opcionesDeReferencias(bodegas.value, edicion.value.bodegaId),
  }));
  return { opciones, puedeElegirLocalidad, puedeElegirBodega };
}
