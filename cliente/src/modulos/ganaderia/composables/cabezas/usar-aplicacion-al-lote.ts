import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCabezas, type DatosDeAplicacionDeLote } from '../../servicios/cabezas.api';
import type { Lote } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarReferenciasDeDescarga } from '../descarga/usar-referencias-de-descarga';
import { aplicacionNueva, datosDeAplicacion, erroresDeAplicacion } from '../sanidad/edicion-de-aplicacion';
import { erroresDeRetiroDeEtiqueta } from '../sanidad/retiro-de-etiqueta';
import { crearClaveDeCaptura } from './clave-de-captura';
import { cabezasEscritas, textoDeCabezas } from './lotes-por-cabezas';

/** Lo que se manda al aplicar un producto a cabezas; sin animal ni jornada. */
function datosDelLote(edicion: ReturnType<typeof aplicacionNueva>, cabezas: number) {
  const datos = datosDeAplicacion(edicion, '', '');
  if (!datos) return null;
  const { animalId: _animal, claveDeCaptura: _clave, ...resto } = datos;
  return { ...resto, cabezas };
}

type Edicion = ReturnType<typeof aplicacionNueva>;

function erroresDelLote(edicion: Edicion, lote: Lote, cabezas: string): Record<string, string> {
  const faltan: Record<string, string> = {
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

/** La ventana «Aplicar un producto» a un lote por cabezas; su retiro vale para todo el lote. */
export function usarAplicacionAlLote(lote: () => Lote, alGuardar: () => Promise<void>) {
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(aplicacionNueva());
  const cabezas = ref('');
  const clave = crearClaveDeCaptura();

  const empezar = (): void => {
    edicion.value = { ...aplicacionNueva(sesion.usuario?.nombre ?? ''), abierta: true };
    cabezas.value = String(lote().cabezas || '');
    errores.value = {};
  };

  async function guardar(): Promise<void> {
    errores.value = erroresDelLote(edicion.value, lote(), cabezas.value);
    const datos = datosDelLote(edicion.value, cabezasEscritas(cabezas.value) ?? 0);
    if (Object.keys(errores.value).length || !datos) return;
    const conClave: DatosDeAplicacionDeLote = { ...datos, claveDeCaptura: clave.para([lote().id, datos]) };
    if (!(await enviar(() => apiCabezas.aplicar(lote().id, conClave)))) return;
    clave.usada();
    usarAvisos().exito(`Aplicación registrada en ${textoDeCabezas(datos.cabezas)}.`);
    await alGuardar();
  }

  return { edicion, cabezas, errores, enviando, empezar, guardar, ...usarOfrecidos(edicion) };
}
