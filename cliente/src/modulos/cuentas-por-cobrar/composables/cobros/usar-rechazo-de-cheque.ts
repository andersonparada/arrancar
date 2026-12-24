import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroConDetalle, CuentaParaDepositar, PreparacionDelRechazo } from '../../servicios/tipos-de-cobros';
import { fechaDeHoy } from '../reglas-de-acciones';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  edicionDeRechazoVacia,
  erroresDeRechazo,
  esChequeVigente,
  impedimentoDelRechazo,
  pideDondeSeDebito,
  resumenDelRechazo,
  solicitudDeRechazo,
  type EdicionDeRechazo,
  type SituacionDelRechazo,
} from './edicion-de-rechazo';
import { opcionesDeCuentas } from './usar-datos-del-cobro';

/** Las cuentas donde pudo debitar el banco; se traen solo cuando hay que preguntarlo. */
function usarCuentasDelDebito() {
  const cuentas = ref<CuentaParaDepositar[]>([]);
  const aviso = ref<string | null>(null);
  async function traer(): Promise<void> {
    aviso.value = null;
    try {
      cuentas.value = await apiCobros.cuentasParaDepositar();
    } catch {
      aviso.value = 'No se pudieron traer las cuentas bancarias. Revise que tenga permiso para verlas.';
    }
  }
  return { opciones: computed(() => opcionesDeCuentas(cuentas.value)), aviso, traer };
}

/** Lo que hay que saber antes de rechazar: si el cheque sigue en la caja, en cuántos recibos salió y lo ya devuelto. */
function usarPreparacion(cobro: Ref<CobroConDetalle | null>) {
  const preparado = ref<PreparacionDelRechazo | null>(null);
  const fallo = ref<string | null>(null);
  async function traer(): Promise<void> {
    preparado.value = null;
    fallo.value = null;
    try {
      preparado.value = await apiCobros.prepararRechazo(cobro.value!.id);
    } catch {
      fallo.value = 'No se pudo revisar el cheque antes de rechazarlo. Cierre la ventana e inténtelo de nuevo.';
    }
  }
  const responsable = computed(() => preparado.value?.preguntaPorLaCaja?.responsable ?? null);
  const delCheque = (): DelCheque => ({
    preguntaPorLaCaja: responsable.value !== null,
    recibosDelCheque: preparado.value?.recibos ?? 1,
    ...(preparado.value
      ? { devuelto: { devoluciones: preparado.value.devoluciones, deudaDespues: preparado.value.deudaDespues } }
      : {}),
  });
  /** Sin esto el resumen callaría lo ya devuelto: no se deja confirmar. */
  const lista = computed(() => preparado.value !== null);
  return { responsable, fallo, lista, traer, delCheque };
}

type DelCheque = Pick<SituacionDelRechazo, 'preguntaPorLaCaja' | 'recibosDelCheque' | 'devuelto'>;

/** Lo que la ventana muestra y si se ofrece: la situación del cobro, con sus permisos y funciones. */
function usarSituacion(cobro: Ref<CobroConDetalle | null>, delCheque: () => DelCheque) {
  const sesion = usarSesion();
  const situacion = computed<SituacionDelRechazo | null>(() =>
    cobro.value ? { cobro: cobro.value, bancosActivo: sesion.moduloActivo('bancos'), ...delCheque() } : null,
  );
  const puede = computed(
    () =>
      !!situacion.value &&
      esChequeVigente(situacion.value.cobro) &&
      sesion.config('cuentas-por-cobrar.funciones.cartera', false) &&
      sesion.puede('cuentas-por-cobrar.cobros.rechazar'),
  );
  const pideDebito = computed(() => !!situacion.value && pideDondeSeDebito(situacion.value));
  const impedimento = computed(() => (situacion.value ? impedimentoDelRechazo(situacion.value) : null));
  return { situacion, puede, pideDebito, impedimento };
}

/** La ventana: valida, envía y deja en la ficha el cobro rechazado con los avisos que responde el servidor. */
function usarVentanaDeRechazo(cobro: Ref<CobroConDetalle | null>, situacion: () => SituacionDelRechazo) {
  const avisos = ref<string[]>([]);
  const ventana = usarVentanaDeAccion<EdicionDeRechazo, CobroConDetalle>({
    inicial: () => edicionDeRechazoVacia(fechaDeHoy()),
    validar: (edicion) => erroresDeRechazo(edicion, situacion(), fechaDeHoy()),
    enviar: (edicion) => apiCobros.rechazar(cobro.value!.id, solicitudDeRechazo(edicion, situacion())),
    exito: 'El cheque quedó registrado como rechazado.',
    alTerminar: (respuesta) => {
      cobro.value = respuesta;
      avisos.value = respuesta.avisos;
    },
  });
  return { ...ventana, avisos };
}

function usarResumen(
  cobro: Ref<CobroConDetalle | null>,
  edicion: Ref<EdicionDeRechazo>,
  situacion: Ref<SituacionDelRechazo | null>,
) {
  return computed(() =>
    cobro.value && situacion.value ? resumenDelRechazo(cobro.value, edicion.value, situacion.value) : [],
  );
}

/** Lo que cambia el texto de la ventana: cómo se cobró y si la empresa lleva cuentas bancarias. */
function usarDatosDelCobroRechazado(cobro: Ref<CobroConDetalle | null>) {
  return {
    directo: computed(() => cobro.value?.forma === 'directo'),
    conBancos: usarSesion().moduloActivo('bancos'),
  };
}

/** La ventana «El banco rechazó el cheque» de la ficha de un cobro. */
export function usarRechazoDeCheque(cobro: Ref<CobroConDetalle | null>) {
  const caja = usarPreparacion(cobro);
  const { situacion, puede, pideDebito, impedimento } = usarSituacion(cobro, caja.delCheque);
  const cuentas = usarCuentasDelDebito();
  const ventana = usarVentanaDeRechazo(cobro, () => situacion.value!);
  const resumen = usarResumen(cobro, ventana.edicion, situacion);
  const abrir = (): void => {
    ventana.abrir();
    void caja.traer();
    if (pideDebito.value) void cuentas.traer();
  };
  const datos = usarDatosDelCobroRechazado(cobro);

  return { ...ventana, ...datos, abrir, caja, cuentas, puede, pideDebito, impedimento, resumen, hoy: fechaDeHoy() };
}
