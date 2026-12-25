import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiDescuentos,
  type Descuento,
  type PlanDeAnticipo,
  type ResultadoDeAnticipo,
} from '../../servicios/descuentos.api';
import { conAyudaDeLoGuardado } from '../pagos/dinero-guardado';
import { usarClaveDeIntento } from '../pagos/clave-de-intento';
import type { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import {
  anticipoNuevo,
  datosDelAnticipo,
  datosDelPlan,
  datosDelPago,
  erroresDeAnticipo,
  erroresDelPago,
  formaInicialDePago,
  pagoNuevo,
  registraSinMedioPorOmision,
  type EdicionDeAnticipo,
  type EdicionDePagoDeAnticipo,
} from './edicion-de-anticipo';
import { resumenDelPagoDeAnticipo, resumenDelRegistroPorPagar } from './resumen-de-anticipo';
import { textoDeAnticipoRegistrado } from './textos-de-descuentos';

interface Contexto {
  trabajadorId: string | null;
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

type Medios = ReturnType<typeof usarMediosDePago>;

/** Sin saber las cuentas no se puede decir que no hay: se espera a que carguen antes de elegir la forma. */
const alCargarLosMedios = ({ cargando }: Medios): Promise<void> =>
  new Promise((resolver) => {
    if (!cargando.value) return resolver();
    const dejarDeMirar = watch(cargando, (sigue) => {
      if (sigue) return;
      dejarDeMirar();
      resolver();
    });
  });

const disponibles = (medios: Medios) => ({
  bancosActivo: medios.bancosActivo,
  // Si la carga falló, se toma como que sí hay: no se propone el dinero guardado a ciegas.
  cuentas: medios.fallo.value ? 1 : medios.opcionesDeCuentas.value.length,
  chequeras: medios.opcionesDeChequeras.value.length,
  conDineroGuardado: medios.conDineroGuardado,
});

const formaInicial = (medios: Medios) => formaInicialDePago(disponibles(medios));

const sinMedioPorOmision = (medios: Medios) => registraSinMedioPorOmision(disponibles(medios));

const mediosDe = (medios: Medios) => ({
  cuentas: medios.opcionesDeCuentas.value,
  chequeras: medios.opcionesDeChequeras.value,
});

/** Lo que se envía: el contenido (para la clave del intento), el resumen que se confirma y la llamada. */
interface Envio {
  contenido: unknown;
  resumen: string;
  /** Registrar sin medio: no se paga nada ahora, así que no se habla de pagar ni se pide la constancia. */
  soloRegistra?: boolean;
  enviarCon: (clave: string) => Promise<ResultadoDeAnticipo>;
}

/** Confirmar con el resumen del dinero, enviar con su clave de intento (un reintento no paga dos veces) y avisar. */
function usarEnvio(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const clave = usarClaveDeIntento();

  async function pagar(envio: Envio): Promise<boolean> {
    const titulo = envio.soloRegistra ? 'Confirmar el registro del anticipo' : 'Confirmar el pago del anticipo';
    const textoConfirmar = envio.soloRegistra ? 'Registrar anticipo' : 'Pagar anticipo';
    if (!(await avisos.confirmar({ titulo, mensaje: envio.resumen, textoConfirmar }))) return false;
    let resultado: ResultadoDeAnticipo | undefined;
    const llamada = async () => (resultado = await envio.enviarCon(clave.para(envio.contenido)));
    if (!(await enviar(llamada)) || !resultado) return false;
    clave.olvidar();
    avisos.exito(textoDeAnticipoRegistrado(resultado.descuento));
    mostrarAdvertencias(avisos, resultado.avisos, resultado.advertencias);
    await recargar();
    return true;
  }
  return { enviando, errores, pagar, enviar };
}

const resumenDelRegistro = (
  datos: { actual: EdicionDeAnticipo; persona: string; plan: PlanDeAnticipo },
  medios: Medios,
) => {
  const { actual, persona, plan } = datos;
  return actual.paraQueOtroPague
    ? resumenDelRegistroPorPagar({
        ...{ persona, monto: actual.monto, cuota: actual.cuota, plan },
        autorizacionEscrita: actual.autorizacionEscrita,
      })
    : resumenDelPagoDeAnticipo({
        ...{ persona, monto: actual.monto, pago: actual, cuota: actual.cuota, plan },
        autorizacionEscrita: actual.autorizacionEscrita,
        alRegistrar: true,
        medios: mediosDe(medios),
      });
};

const resumenDelPago = (actual: EdicionDePagoDeAnticipo, medios: Medios): string =>
  resumenDelPagoDeAnticipo({
    ...{ persona: actual.trabajadorNombre, monto: actual.monto, pago: actual, cuota: actual.cuota },
    medios: mediosDe(medios),
  });

/** El plan lo calcula el servidor con las reglas de la empresa; si algo no cumple (plazo, permisos), el error sale en el campo. */
async function verElPlan(
  actual: EdicionDeAnticipo,
  enviar: (llamada: () => Promise<unknown>) => Promise<boolean>,
): Promise<PlanDeAnticipo | null> {
  let plan: PlanDeAnticipo | undefined;
  const llamada = async () => (plan = await apiDescuentos.planDeAnticipo(datosDelPlan(actual)));
  return (await enviar(llamada)) && plan ? plan : null;
}

/** Registrar un anticipo nuevo y pagarlo en el mismo paso (con Bancos o en efectivo). */
export function usarVentanaDeAnticipo(contexto: Contexto, medios: Medios) {
  const edicion = ref<EdicionDeAnticipo>({ ...anticipoNuevo(), abierta: false });
  const { enviando, errores, pagar, enviar } = usarEnvio(contexto.recargar);

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    errores.value = erroresDeAnticipo(actual);
    if (Object.keys(errores.value).length) return;
    const plan = await verElPlan(actual, enviar);
    if (!plan) return;
    const persona = contexto.nombreDe(actual.trabajadorId ?? '') || 'la persona';
    const resumen = resumenDelRegistro({ actual, persona, plan }, medios);
    const enviarCon = (clave: string) =>
      conAyudaDeLoGuardado(() => apiDescuentos.registrarAnticipo(datosDelAnticipo(actual, clave)));
    const soloRegistra = actual.paraQueOtroPague;
    if (await pagar({ contenido: actual, resumen, soloRegistra, enviarCon })) edicion.value.abierta = false;
  }

  const abrir = async (): Promise<void> => {
    await alCargarLosMedios(medios);
    errores.value = {};
    edicion.value = anticipoNuevo(contexto.trabajadorId, formaInicial(medios), sinMedioPorOmision(medios));
  };
  return { edicion, enviando, errores, guardar, abrir, cerrar: () => (edicion.value.abierta = false) };
}

const datosPorPagar = (descuento: Descuento, { nombreDe }: Contexto) => ({
  id: descuento.id,
  trabajadorNombre: nombreDe(descuento.trabajadorId) || 'la persona',
  monto: descuento.montoTotal ?? '',
  cuota: descuento.cuota ?? '',
});

/** Pagar un anticipo que quedó «por pagar»: lo registró otra persona y ahora sale el dinero. */
export function usarVentanaDePagoDeAnticipo(contexto: Contexto, medios: Medios) {
  const edicion = ref<EdicionDePagoDeAnticipo>({
    ...pagoNuevo({ id: '', trabajadorNombre: '', monto: '' }),
    abierta: false,
  });
  const { enviando, errores, pagar } = usarEnvio(contexto.recargar);

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    errores.value = erroresDelPago(actual);
    if (Object.keys(errores.value).length || !actual.id) return;
    const resumen = resumenDelPago(actual, medios);
    const enviarCon = (clave: string) =>
      conAyudaDeLoGuardado(() => apiDescuentos.pagarAnticipo(actual.id!, datosDelPago(actual, clave)));
    if (await pagar({ contenido: actual, resumen, enviarCon })) edicion.value.abierta = false;
  }

  const abrir = async (descuento: Descuento): Promise<void> => {
    await alCargarLosMedios(medios);
    errores.value = {};
    edicion.value = pagoNuevo(datosPorPagar(descuento, contexto), formaInicial(medios));
  };
  return { edicion, enviando, errores, guardar, abrir, cerrar: () => (edicion.value.abierta = false) };
}
