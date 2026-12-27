import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAplicaciones, type SanidadDelAnimal } from '../../servicios/aplicaciones.api';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarReferenciasDeDescarga } from '../descarga/usar-referencias-de-descarga';
import type { Especie } from '../especies';
import { claveNueva } from '../pesos/captura-de-manga';
import { erroresDeRetiroDeEtiqueta } from './retiro-de-etiqueta';
import {
  aplicacionNueva,
  datosDeAplicacion,
  erroresDeAplicacion,
  type EdicionDeAplicacion,
} from './edicion-de-aplicacion';
import { usarCorreccionDeAplicacion } from './usar-correccion-de-aplicacion';

/** La ventana de aplicar un producto al animal: al guardar, recarga la sanidad. */
function usarVentanaDeAplicacion(animalId: string, especie: () => Especie, recargar: () => Promise<void>) {
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAplicacion>(aplicacionNueva());
  /** La misma clave para todos los intentos de guardar lo mismo: si la señal se cae, no se duplica. */
  let clave = claveNueva();

  function abrir(): void {
    edicion.value = { ...aplicacionNueva(sesion.usuario?.nombre ?? ''), abierta: true };
    errores.value = {};
    clave = claveNueva();
  }

  async function guardar(): Promise<void> {
    const datos = datosDeAplicacion(edicion.value, animalId, clave);
    const faltan = erroresDeRetiroDeEtiqueta(edicion.value, especie());
    if (!datos || Object.keys(faltan).length) {
      errores.value = { ...erroresDeAplicacion(edicion.value), ...faltan };
      return;
    }
    if (!(await enviar(() => apiAplicaciones.registrar({ ...datos, jornadaId: null })))) return;
    usarAvisos().exito('Aplicación registrada.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las bodegas y existencias del producto que se está aplicando, para descontar de Inventarios. */
function usarReferenciasDelProducto(edicion: Ref<EdicionDeAplicacion>, productos: Ref<ProductoParaAplicar[]>) {
  return usarReferenciasDeDescarga({
    bodegaId: () => edicion.value.descarga.bodegaId,
    articuloId: () => productos.value.find((p) => p.id === edicion.value.productoId)?.articuloId ?? null,
    loteId: () => edicion.value.descarga.loteId,
  });
}

/** La sanidad del animal, si el usuario puede verla. */
function usarSanidadCargada(animalId: string) {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga<SanidadDelAnimal | null>(
    () => (sesion.puede('ganaderia.sanidad.ver') ? apiAplicaciones.sanidadDelAnimal(animalId) : Promise.resolve(null)),
    null,
    'No se pudo cargar la sanidad del animal.',
  );
  return { sanidad: datos, cargando, cargar };
}

/** La pestaña Sanidad de la ficha del animal: sus aplicaciones, su retiro vigente, y aplicar o corregir. */
export function usarSanidadDelAnimal(animalId: string, especie: () => Especie) {
  const catalogos = usarCatalogos(['ganaderia.sanidad.crear']);
  const { sanidad, cargando, cargar } = usarSanidadCargada(animalId);
  const ventana = usarVentanaDeAplicacion(animalId, especie, cargar);
  const referencias = usarReferenciasDelProducto(ventana.edicion, catalogos.productosParaAplicar);

  return {
    sanidad,
    cargando,
    productos: catalogos.productosParaAplicar,
    ventana,
    referencias,
    ...usarCorreccionDeAplicacion(cargar, 'desaparece de la sanidad del animal y su retiro se recalcula.'),
  };
}
