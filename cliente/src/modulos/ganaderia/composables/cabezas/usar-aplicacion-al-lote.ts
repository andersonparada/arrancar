import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCabezas, type DatosDeAplicacionDeLote } from '../../servicios/cabezas.api';
import type { Lote } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarReferenciasDeDescarga } from '../descarga/usar-referencias-de-descarga';
import { aplicacionNueva, datosDeAplicacion, erroresDeAplicacion } from '../sanidad/edicion-de-aplicacion';
import { errorDeRetiroDeHuevos, erroresDeRetiroDeEtiqueta, pideRetiroDeHuevos } from '../sanidad/retiro-de-etiqueta';
import { crearClaveDeCaptura } from './clave-de-captura';
import { cabezasEscritas, textoDeCabezas } from './lotes-por-cabezas';

type Edicion = ReturnType<typeof aplicacionNueva>;

/** Lo que se manda al aplicar un producto a cabezas; sin animal ni jornada. Los días de huevo, solo si se piden. */
function datosDelLote(edicion: Edicion, { cabezas, conHuevos }: { cabezas: number; conHuevos: boolean }) {
  const datos = datosDeAplicacion(edicion, '', '');
  if (!datos) return null;
  const { animalId: _animal, claveDeCaptura: _clave, ...resto } = datos;
  return { ...resto, cabezas, ...(conHuevos && { diasDeRetiroDeHuevos: Number(edicion.diasDeRetiroDeHuevos) }) };
}

interface Escrito {
  lote: Lote;
  cabezas: string;
  conHuevos: boolean;
}

function erroresDelLote(edicion: Edicion, { lote, cabezas, conHuevos }: Escrito): Record<string, string> {
  const faltan: Record<string, string> = {
    ...(conHuevos ? errorDeRetiroDeHuevos(edicion.diasDeRetiroDeHuevos) : {}),
    ...erroresDeAplicacion(edicion),
    ...erroresDeRetiroDeEtiqueta(edicion, lote.especie),
  };
  if (!cabezasEscritas(cabezas)) faltan.cabezas = 'Escriba a cuántas cabezas se aplicó.';
  return faltan;
}

/** Lo que se ofrece para escribir: los productos y las bodegas de donde se descuenta. */
function usarOfrecidos(edicion: Ref<Edicion>) {
  const catalogos = usarCatalogos(['ganaderia.sanidad.crear']);
  const referencias = usarReferenciasDeDescarga({
    bodegaId: () => edicion.value.descarga.bodegaId,
    articuloId: () =>
      catalogos.productosParaAplicar.value.find((p) => p.id === edicion.value.productoId)?.articuloId ?? null,
    loteId: () => edicion.value.descarga.loteId,
  });
  return { referencias, productos: catalogos.productosParaAplicar };
}

/** Lo escrito en la ventana y cómo se vuelve a empezar. */
function usarEscrito(lote: () => Lote, errores: Ref<Record<string, string>>) {
  const sesion = usarSesion();
  const edicion = ref(aplicacionNueva());
  const cabezas = ref('');

  const empezar = (): void => {
    edicion.value = { ...aplicacionNueva(sesion.usuario?.nombre ?? ''), abierta: true };
    cabezas.value = String(lote().cabezas || '');
    errores.value = {};
  };

  return { edicion, cabezas, empezar };
}

/**
 * La ventana «Aplicar un producto» a un lote por cabezas; su retiro vale para todo el lote. `categorias` son las que el
 * lote ha tenido: con ellas se sabe si se pregunta por los huevos.
 */
export function usarAplicacionAlLote(
  lote: () => Lote,
  alGuardar: () => Promise<void>,
  categorias: () => readonly string[] = () => [],
) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, cabezas, empezar } = usarEscrito(lote, errores);
  const clave = crearClaveDeCaptura();
  const conHuevos = computed(() => pideRetiroDeHuevos(lote().especie, categorias()));

  async function guardar(): Promise<void> {
    const escrito = { lote: lote(), cabezas: cabezas.value, conHuevos: conHuevos.value };
    errores.value = erroresDelLote(edicion.value, escrito);
    const datos = datosDelLote(edicion.value, {
      cabezas: cabezasEscritas(cabezas.value) ?? 0,
      conHuevos: conHuevos.value,
    });
    if (Object.keys(errores.value).length || !datos) return;
    const conClave: DatosDeAplicacionDeLote = { ...datos, claveDeCaptura: clave.para([lote().id, datos]) };
    if (!(await enviar(() => apiCabezas.aplicar(lote().id, conClave)))) return;
    clave.usada();
    usarAvisos().exito(`Aplicación registrada en ${textoDeCabezas(datos.cabezas)}.`);
    await alGuardar();
  }

  return { edicion, cabezas, errores, enviando, conHuevos, empezar, guardar, ...usarOfrecidos(edicion) };
}
