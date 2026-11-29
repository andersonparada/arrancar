import { computed, ref, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiTraslados, type DestinoDeTraslado } from '../../servicios/traslados.api';
import { erroresDeRenglones } from '../documentos/edicion-de-renglones';
import { usarBaseDeDocumento } from '../documentos/usar-base-de-documento';
import {
  datosDeTraslado,
  type EdicionDeTraslado,
  destinoVigente,
  erroresDeTraslado,
  opcionesDeDestino,
  resumenDeTraslado,
  trasladoNuevo,
} from './edicion-de-traslado';

const textoDe = (opciones: OpcionDeRegistro[], valor: string | null): string =>
  opciones.find((opcion) => opcion.valor === valor)?.texto ?? '';

/** Las bodegas de destino: las que da el servidor, sin la de origen; al cambiar el origen se quita un destino igual. */
function usarDestinos(edicion: Ref<EdicionDeTraslado>) {
  const { datos: destinos } = usarCarga(
    () => apiTraslados.destinos(),
    [] as DestinoDeTraslado[],
    'No se pudieron cargar las bodegas de destino.',
  );
  watch(
    () => edicion.value.bodegaId,
    (origen) => (edicion.value.bodegaDeDestinoId = destinoVigente(edicion.value.bodegaDeDestinoId, origen)),
  );
  return computed(() => opcionesDeDestino(destinos.value, edicion.value.bodegaId));
}

/** El formulario de un traslado: origen, destino (sin el origen), renglones con sus lotes y confirmación con resumen. */
export function usarFormularioDeTraslado() {
  const edicion = ref(trasladoNuevo());
  const base = usarBaseDeDocumento(edicion, 'salida', 'inventarios.traslados.ficha');
  const opcionesDeDestinos = usarDestinos(edicion);

  const resumen = () =>
    resumenDeTraslado(
      edicion.value,
      textoDe(base.opcionesDeBodegas.value, edicion.value.bodegaId),
      textoDe(opcionesDeDestinos.value, edicion.value.bodegaDeDestinoId),
    );

  const guardar = () =>
    base.registrar({
      errores: () => ({ ...erroresDeTraslado(edicion.value), ...erroresDeRenglones(edicion.value.renglones, false) }),
      resumen,
      titulo: 'Registrar traslado',
      enviar: () => apiTraslados.trasladar(datosDeTraslado(edicion.value)),
    });

  return { ...base, edicion, opcionesDeDestinos, guardar };
}
