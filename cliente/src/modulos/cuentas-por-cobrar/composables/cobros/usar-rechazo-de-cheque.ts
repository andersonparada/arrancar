import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroConDetalle, CuentaParaDepositar } from '../../servicios/tipos-de-cobros';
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

/** Si el cheque de la caja puede no haber salido todavía, quién responde por ese turno y en cuántos recibos salió. */
function usarPreguntaDeLaCaja(cobro: Ref<CobroConDetalle | null>) {
  const responsable = ref<string | null>(null);
  const recibos = ref(1);
  const fallo = ref<string | null>(null);
  async function traer(): Promise<void> {
    responsable.value = null;
    recibos.value = 1;
    fallo.value = null;
    if (cobro.value?.forma !== 'caja' && !cobro.value?.grupoDePagoId) return;
    try {
      const preparado = await apiCobros.prepararRechazo(cobro.value.id);
      responsable.value = preparado.preguntaPorLaCaja?.responsable ?? null;
      recibos.value = preparado.recibos;
    } catch {
      fallo.value = 'No se pudo saber si el cheque sigue en la caja. Cierre la ventana e inténtelo de nuevo.';
    }
  }
  return { responsable, recibos, fallo, traer };
}

/** Lo que la ventana muestra y si se ofrece: la situación del cobro, con sus permisos y funciones. */
function usarSituacion(
  cobro: Ref<CobroConDetalle | null>,
  delCheque: () => Pick<SituacionDelRechazo, 'preguntaPorLaCaja' | 'recibosDelCheque'>,
) {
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
  const caja = usarPreguntaDeLaCaja(cobro);
  const { situacion, puede, pideDebito, impedimento } = usarSituacion(cobro, () => ({
    preguntaPorLaCaja: caja.responsable.value !== null,
    recibosDelCheque: caja.recibos.value,
  }));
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
