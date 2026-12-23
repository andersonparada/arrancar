import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConstancias } from '../../servicios/constancias.api';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { VENTANA_DE_CONSTANCIA } from '../../textos-de-retenciones';
import {
  conMesDeclarado,
  datosDeConstancia,
  diferenciaDeLaConstancia,
  edicionDeConstanciaAbierta,
  edicionDeConstanciaVacia,
  erroresDeConstancia,
  mesDeclaradoDe,
  sinEleccionDelMes,
  sumaDeLasRetenciones,
  type EdicionDeConstancia,
} from './edicion-de-constancia';
import { CLAVE_DEL_MES_DE_PRIVADOS, CLAVE_DEL_MES_DEL_SECTOR_PUBLICO, type ReglasDelMes } from './mes-de-la-retencion';

/** Sube el archivo si lo hay; si falla, la constancia ya quedó guardada y se avisa cómo seguir. */
async function subirElArchivo(id: string, archivo: File | null): Promise<void> {
  if (!archivo) return;
  try {
    await apiConstancias.subirArchivo(id, archivo);
  } catch {
    usarAvisos().error(VENTANA_DE_CONSTANCIA.archivoNoSubio);
  }
}

interface Guardada {
  id: string;
  avisos: string[];
}

/** Guarda; si el mes que toca ya está declarado no hay error: la ventana pregunta en qué mes restar. */
async function registrar(edicion: Ref<EdicionDeConstancia>): Promise<Guardada | null> {
  try {
    const { resultado, avisos } = await apiConstancias.registrar(datosDeConstancia(edicion.value));
    return { id: resultado.id, avisos };
  } catch (error) {
    const declarado = mesDeclaradoDe(error);
    if (!declarado) throw error;
    edicion.value = conMesDeclarado(edicion.value, declarado);
    return null;
  }
}

/** Las dos opciones de la empresa tal como llegaron en la sesión. */
function usarReglasDelMes(): () => ReglasDelMes {
  const sesion = usarSesion();
  return () => ({
    privados: sesion.config<ReglasDelMes['privados']>(CLAVE_DEL_MES_DE_PRIVADOS, null),
    sectorPublico: sesion.config<ReglasDelMes['sectorPublico']>(CLAVE_DEL_MES_DEL_SECTOR_PUBLICO, null),
  });
}

const CAMPOS = ['numero', 'fecha', 'total', 'archivo', 'periodo', 'motivoDelPeriodo', 'eleccion', 'declarado'] as const;

const ERROR_DE_CAMPO: Partial<Record<(typeof CAMPOS)[number], string>> = {
  periodo: 'periodoDeAplicacion',
  eleccion: 'mesElegido',
  declarado: 'mesElegido',
};

/** La ventana y sus errores: abrir con lo marcado, quitar cada error al corregirlo y empezar de nuevo con otra fecha. */
function usarVentana(errores: Ref<Record<string, string>>) {
  const edicion = ref<EdicionDeConstancia>(edicionDeConstanciaVacia());
  const reglas = usarReglasDelMes();
  for (const campo of CAMPOS) {
    quitarErrorAlCambiar(errores, ERROR_DE_CAMPO[campo] ?? campo, () => edicion.value[campo]);
  }
  watch(
    () => edicion.value.fecha,
    () => (edicion.value = sinEleccionDelMes(edicion.value)),
  );
  return {
    edicion,
    abrir: (retenciones: readonly RetencionRecibida[]): void => {
      edicion.value = edicionDeConstanciaAbierta(retenciones, reglas());
      errores.value = {};
    },
    cerrar: (): void => {
      edicion.value.abierta = false;
    },
  };
}

/**
 * La ventana de registrar una constancia con las retenciones marcadas. Si el mes que toca ya está declarado,
 * pregunta si se rectifica o se resta en otro, en vez de dejar al usuario sin salida.
 */
export function usarRegistroDeConstancia(alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, abrir, cerrar } = usarVentana(errores);

  async function guardar(): Promise<void> {
    errores.value = erroresDeConstancia(edicion.value);
    if (Object.keys(errores.value).length > 0) return;
    const guardada: { valor?: Guardada | null } = {};
    const bien = await enviar(async () => {
      guardada.valor = await registrar(edicion);
    });
    if (!bien || !guardada.valor) return;
    const { id, avisos } = guardada.valor;
    cerrar();
    usarAvisos().exito(VENTANA_DE_CONSTANCIA.exito);
    avisos.forEach((aviso) => usarAvisos().info(aviso));
    await subirElArchivo(id, edicion.value.archivo);
    await alTerminar();
  }

  const abierta = computed(() => edicion.value.abierta);
  const diferencia = computed(() => diferenciaDeLaConstancia(edicion.value));
  const suma = computed(() => sumaDeLasRetenciones(edicion.value));
  return { edicion, enviando, errores, abrir, cerrar, guardar, abierta, diferencia, suma };
}
