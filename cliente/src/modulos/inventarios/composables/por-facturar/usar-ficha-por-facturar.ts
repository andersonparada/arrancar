import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { abrirArchivo } from '@/modulos/core/utilidades/archivos';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiPorFacturar, type EntradaPorFacturar, type SalidaSinFactura } from '../../servicios/por-facturar.api';
import { fechaDeHoy } from '../compartido/fechas';
import { datosDeLaEntrada, lineasDeLaEntrada, posterioresDe, type Posterior } from './detalle-de-la-entrada';
import { estaPendiente, senalesDe } from './senales';
import { usarBajaSinFactura, usarDevolucionSinFactura } from './usar-cierre-de-la-entrada';
import { usarMotivoDeLaFicha } from './usar-motivo-de-la-ficha';
import { usarPrecioDeLaEntrada } from './usar-precio-de-la-entrada';
import { peticionDeAnular, peticionDeCambiarFoto, peticionDeDeshacer } from './peticiones-de-la-ficha';

type Motivo = ReturnType<typeof usarMotivoDeLaFicha> & { alTerminar: () => Promise<void> };

function usarSubidaDeFoto() {
  const avisos = usarAvisos();
  const subiendo = ref(false);

  async function subir(id: string, archivo: File, porQue?: string): Promise<void> {
    subiendo.value = true;
    try {
      const respuesta = await apiPorFacturar.subirFoto(id, archivo, porQue);
      respuesta.avisos.forEach((aviso) => avisos.info(aviso));
    } finally {
      subiendo.value = false;
    }
  }

  return { avisos, subiendo, subir };
}

/** La foto del vale: se sube directa la primera vez; cambiarla pide el motivo. */
function usarFoto(entrada: () => EntradaPorFacturar | null, motivo: Motivo) {
  const { avisos, subiendo, subir } = usarSubidaDeFoto();
  const fallo = (error: Error) => avisos.error(error.message);

  async function subirLaPrimera(id: string, archivo: File): Promise<void> {
    await subir(id, archivo);
    avisos.exito('Foto guardada.');
    await motivo.alTerminar();
  }

  async function elegir(archivo: File): Promise<void> {
    const actual = entrada();
    const problema = problemaDelDocumento(archivo, PDF_O_FOTO);
    if (!actual || problema) return void (problema && avisos.error(problema));
    if (!actual.tieneFoto) return subirLaPrimera(actual.id, archivo).catch(fallo);
    motivo.pedir(peticionDeCambiarFoto((porQue) => subir(actual.id, archivo, porQue)));
  }

  async function ver(): Promise<void> {
    const actual = entrada();
    if (actual) await apiPorFacturar.foto(actual.id).then(abrirArchivo, fallo);
  }

  return { subiendo, elegir, ver };
}

/** «No me van a dar factura»: qué documento corresponde; lo decide el servidor. */
function usarSalidaSinFactura(entrada: () => EntradaPorFacturar | null) {
  const salida = ref<SalidaSinFactura | null>(null);
  const avisos = usarAvisos();

  async function consultar(): Promise<void> {
    const actual = entrada();
    if (!actual) return;
    await apiPorFacturar.sinFactura(actual.id).then(
      (respuesta) => (salida.value = respuesta),
      (error: Error) => avisos.error(error.message),
    );
  }

  return { salida, consultar, cerrar: () => (salida.value = null) };
}

function usarEntrada(id: string) {
  const verCostos = usarSesion().puede('inventarios.costos.ver');
  const { datos, cargando, cargar } = usarCarga<EntradaPorFacturar | null>(
    () => apiPorFacturar.obtener(id),
    null,
    'No se pudo cargar la entrada.',
  );
  return {
    entrada: datos,
    cargando,
    cargar,
    verCostos,
    datos: computed(() => (datos.value ? datosDeLaEntrada(datos.value, verCostos) : [])),
    lineas: computed(() => (datos.value ? lineasDeLaEntrada(datos.value) : [])),
    posteriores: computed(() => (datos.value ? posterioresDe(datos.value) : [])),
    senales: computed(() => (datos.value ? senalesDe(datos.value, fechaDeHoy()) : [])),
    pendiente: computed(() => !!datos.value && estaPendiente(datos.value)),
  };
}

/** La ficha de una entrada: sus datos y señales, y todo lo que se le puede hacer. */
export function usarFichaPorFacturar(id: string) {
  const base = usarEntrada(id);
  const actual = () => base.entrada.value;
  const motivo = { ...usarMotivoDeLaFicha(base.cargar), alTerminar: base.cargar };
  return {
    ...base,
    motivo,
    precio: usarPrecioDeLaEntrada(base.cargar),
    devolucion: usarDevolucionSinFactura(base.cargar),
    baja: usarBajaSinFactura(base.cargar),
    foto: usarFoto(actual, motivo),
    sinFactura: usarSalidaSinFactura(actual),
    anular: () => actual() && motivo.pedir(peticionDeAnular(actual()!)),
    deshacer: (posterior: Posterior) => motivo.pedir(peticionDeDeshacer(posterior)),
  };
}
