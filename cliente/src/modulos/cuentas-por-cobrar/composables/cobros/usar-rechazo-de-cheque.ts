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
      aviso.value = 'No se pudieron traer las cuentas bancarias. Revise que tenga permiso para verlas en Bancos.';
    }
  }
  return { opciones: computed(() => opcionesDeCuentas(cuentas.value)), aviso, traer };
}

/** Lo que la ventana muestra y si se ofrece: la situación del cobro, con sus permisos y funciones. */
function usarSituacion(cobro: Ref<CobroConDetalle | null>) {
  const sesion = usarSesion();
  const situacion = computed<SituacionDelRechazo | null>(() =>
    cobro.value ? { cobro: cobro.value, bancosActivo: sesion.moduloActivo('bancos') } : null,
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

/** La ventana «El banco rechazó el cheque» de la ficha de un cobro. */
export function usarRechazoDeCheque(cobro: Ref<CobroConDetalle | null>) {
  const { situacion, puede, pideDebito, impedimento } = usarSituacion(cobro);
  const cuentas = usarCuentasDelDebito();
  const ventana = usarVentanaDeRechazo(cobro, () => situacion.value!);
  const resumen = computed(() =>
    cobro.value && situacion.value ? resumenDelRechazo(cobro.value, ventana.edicion.value, situacion.value) : [],
  );
  const abrir = (): void => {
    ventana.abrir();
    if (pideDebito.value) void cuentas.traer();
  };

  return { ...ventana, abrir, cuentas, puede, pideDebito, impedimento, resumen, hoy: fechaDeHoy() };
}
