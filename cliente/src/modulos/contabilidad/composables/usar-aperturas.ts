import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEnlaces } from '../servicios/enlaces.api';
import { apiInicio, type InicioContable, type VistaPreviaDeAperturas } from '../servicios/inicio.api';
import {
  aperturasEsperanLaCarga,
  avisosDeLaVistaPrevia,
  esFechaValida,
  puedeArmarAperturas,
  resumenParaConfirmar,
} from './aperturas-del-inicio';

const ESPERA_AL_ESCRIBIR_MS = 400;

/** Los nombres de los roles de enlace, para decir «Falta la cuenta de X» sin mostrar llaves; sin permiso, vacío. */
async function nombresDeRoles(): Promise<Record<string, string>> {
  if (!usarSesion().puede('contabilidad.enlaces.ver')) return {};
  const roles = await apiEnlaces.listar().catch(() => []);
  return Object.fromEntries(roles.map((r) => [r.rol, r.nombre]));
}

/** Si la carga inicial de la empresa activa está cerrada; `null` si no se pudo leer (el servidor decide al armar). */
async function leerCargaCerrada(empresaId: string | undefined): Promise<boolean | null> {
  if (!empresaId) return null;
  return apiInicio.cargaInicialCerrada(empresaId).catch(() => null);
}

const mensajeDe = (error: unknown, siNo: string): string => (error instanceof Error ? error.message : siNo);

/** Pide la vista previa de una fecha: la vista, o el mensaje de por qué no se pudo; `null` en ambos si la fecha no sirve. */
async function pedirVista(fecha: string): Promise<{ vista: VistaPreviaDeAperturas | null; fallo: string | null }> {
  if (!esFechaValida(fecha)) return { vista: null, fallo: null };
  try {
    return { vista: await apiInicio.vistaPrevia(fecha), fallo: null };
  } catch (error) {
    return { vista: null, fallo: mensajeDe(error, 'No se pudo calcular la vista previa.') };
  }
}

/** Trae la vista previa cada vez que cambia la fecha (esperando a que termine de escribirse); gana la última pedida. */
function usarVistaPrevia(fecha: () => string) {
  const vista = ref<VistaPreviaDeAperturas | null>(null);
  const cargando = ref(false);
  const fallo = ref<string | null>(null);
  let pedida = 0;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  async function traer(): Promise<void> {
    const numero = ++pedida;
    cargando.value = esFechaValida(fecha());
    const resultado = await pedirVista(fecha());
    if (numero !== pedida) return;
    ({ vista: vista.value, fallo: fallo.value } = resultado);
    cargando.value = false;
  }

  watch(fecha, () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(traer, ESPERA_AL_ESCRIBIR_MS);
  });
  onBeforeUnmount(() => clearTimeout(temporizador));
  return { vista, cargando, fallo, traer };
}

/** Confirma con el resumen de lo que se va a armar y las arma; devuelve si quedaron armadas. */
async function confirmarYArmar(
  vista: VistaPreviaDeAperturas | null,
  { fecha, motivo }: { fecha: string; motivo: string },
): Promise<boolean> {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: 'Armar las aperturas',
    mensaje: resumenParaConfirmar(vista, fecha),
    textoConfirmar: 'Armar las aperturas',
  });
  if (!confirmado) return false;
  try {
    await apiInicio.armarAperturas(motivo.trim() || undefined);
    avisos.exito('Las aperturas quedaron armadas.');
    return true;
  } catch (error) {
    avisos.error(mensajeDe(error, 'No se pudieron armar las aperturas.'));
    return false;
  }
}

/** Los avisos de la vista previa con nombres de rol, y si se ofrece armar (con la fecha del formulario ya guardada). */
function usarDecisiones(
  previa: ReturnType<typeof usarVistaPrevia>,
  fecha: () => string,
  inicio: Readonly<Ref<InicioContable | null>>,
) {
  const sesion = usarSesion();
  const nombres = ref<Record<string, string>>({});
  void nombresDeRoles().then((n) => (nombres.value = n));
  const cargaCerrada = ref<boolean | null>(null);
  void leerCargaCerrada(sesion.empresa?.id).then((c) => (cargaCerrada.value = c));
  const avisosDeLaApertura = computed(() =>
    previa.vista.value ? avisosDeLaVistaPrevia(previa.vista.value, nombres.value) : [],
  );
  // Con la fecha del formulario sin guardar, la vista previa no es la de lo que se armaría: primero se guarda.
  const puedeArmar = computed(
    () =>
      puedeArmarAperturas(inicio.value, sesion.puede('contabilidad.inicio.editar'), cargaCerrada.value) &&
      inicio.value?.fecha === fecha(),
  );
  const esperaLaCarga = computed(() => aperturasEsperanLaCarga(inicio.value, cargaCerrada.value));
  return { avisosDeLaApertura, puedeArmar, esperaLaCarga };
}

/**
 * La vista previa de las aperturas de los módulos para la fecha del formulario y armarlas cuando el inicio quedó sin
 * ellas. `alArmar` recarga el inicio para que la pantalla muestre que ya quedaron.
 */
export function usarAperturas(
  { fecha, motivo }: { fecha: () => string; motivo: Readonly<Ref<string>> },
  inicio: Readonly<Ref<InicioContable | null>>,
  alArmar: () => Promise<void>,
) {
  const armando = ref(false);
  const previa = usarVistaPrevia(fecha);
  void previa.traer();

  async function armar(): Promise<void> {
    armando.value = true;
    try {
      if (!(await confirmarYArmar(previa.vista.value, { fecha: fecha(), motivo: motivo.value }))) return;
      await alArmar();
      await previa.traer();
    } finally {
      armando.value = false;
    }
  }

  return { ...previa, ...usarDecisiones(previa, fecha, inicio), armando, armar };
}
