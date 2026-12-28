import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDescuentos, type AbonoConAdvertencias, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import { camposDeLaClase } from './campos-de-la-clase';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { unicaOpcion, sinDisponibles } from '../pagos/opciones-de-medios';
import type { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
import {
  REINTEGRO_PIDE_APROBACION,
  datosDelReintegro,
  erroresDeReintegro,
  exitoAlAnularReintegro,
  reintegroCerrado,
  reintegroNuevo,
  resumenDelReintegro,
  sePuedePasarAlFiniquito,
  type EdicionDeReintegro,
} from './reintegro-de-descuento';
import { exitoDelReintegro } from './textos-del-pago-de-reintegro';
import { reintegroDeEmbargo } from './reintegro-de-embargo';
import { usarAnulacionDeAbono } from './usar-anulacion-de-abono';
import { usarListaDeAbonos } from './usar-lista-de-abonos';
import { usarPagoDeReintegro } from './usar-pago-de-reintegro';

type Medios = ReturnType<typeof usarMediosDePago>;

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

const medioElegido = (medios: Medios, edicion: EdicionDeReintegro): string | undefined => {
  const [opciones, elegido] =
    edicion.forma === 'transferencia'
      ? [medios.opcionesDeCuentas.value, edicion.cuentaBancariaId]
      : [medios.opcionesDeChequeras.value, edicion.chequeraId];
  const texto = opciones.find((opcion) => opcion.valor === elegido)?.texto;
  return texto && sinDisponibles(texto);
};

const nuevoPara = (
  medios: Medios,
  datos: { descuento: Descuento; persona: string; porBancos: boolean; puedePagar: boolean },
) =>
  reintegroNuevo({
    ...datos,
    cuentaBancariaId: unicaOpcion(medios.opcionesDeCuentas.value),
    chequeraId: unicaOpcion(medios.opcionesDeChequeras.value),
  });

/** El código con que el servidor dice desde qué fecha se puede devolver lo retenido de un embargo. */
const FECHA_ANTERIOR = 'devolucion_con_fecha_anterior';

/**
 * Envía el reintegro; si Bancos pide aprobación, la ventana pasa a ofrecer devolverlo con la planilla. Un rechazo por
 * la fecha se deja además junto al campo, con la fecha desde la que sí se puede.
 */
async function registrar(edicion: Ref<EdicionDeReintegro>, descuentoId: string, marcarFecha: (texto: string) => void) {
  try {
    return await apiDescuentos.reintegrar(descuentoId, datosDelReintegro(edicion.value));
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === REINTEGRO_PIDE_APROBACION) edicion.value.pideAprobacion = true;
    if (error instanceof ErrorApi && error.codigo === FECHA_ANTERIOR) marcarFecha(error.message);
    throw error;
  }
}

/** Manda el reintegro y, si lo rechazan por la fecha, lo marca en su campo; devuelve lo registrado o nulo. */
async function enviarElReintegro(
  partes: {
    edicion: Ref<EdicionDeReintegro>;
    formulario: ReturnType<typeof usarFormulario>;
    avisos: ReturnType<typeof usarAvisos>;
  },
  descuentoId: string,
): Promise<AbonoConAdvertencias | null> {
  const { edicion, formulario, avisos } = partes;
  let deLaFecha = '';
  let registrado: AbonoConAdvertencias | null = null;
  const bien = await formulario.enviar(async () => {
    registrado = await registrar(edicion, descuentoId, (texto) => (deLaFecha = texto));
    mostrarAdvertencias(avisos, registrado.advertencias);
  });
  if (!bien && deLaFecha) formulario.errores.value = { fecha: deLaFecha };
  return bien ? registrado : null;
}

/** Registrar un reintegro: se revisa, se confirma con lo que va a pasar y se envía. */
function usarRegistro(edicion: Ref<EdicionDeReintegro>, medios: Medios, alTerminar: (exito: string) => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    formulario.errores.value = erroresDeReintegro(actual);
    const id = actual.descuento?.id;
    if (Object.keys(formulario.errores.value).length || !id) return;
    const mensaje = resumenDelReintegro(actual, medioElegido(medios, actual));
    const opciones = { titulo: 'Confirmar el reintegro', mensaje, textoConfirmar: 'Registrar reintegro' };
    if (!(await avisos.confirmar(opciones))) return;
    const registrado = await enviarElReintegro({ edicion, formulario, avisos }, id);
    if (!registrado) return;
    await alTerminar(exitoDelReintegro(registrado, actual.descuento?.seDevuelveConElFiniquito));
    edicion.value.pideAprobacion = edicion.value.conLaPlanilla = false;
    edicion.value.monto = '';
    edicion.value.motivo = '';
  }
  return { formulario, guardar };
}

function usarAnulacion(
  edicion: Ref<EdicionDeReintegro>,
  estadoDe: (id: string) => string | undefined,
  alTerminar: (exito: string) => Promise<void>,
) {
  const avisos = usarAvisos();
  let estado: string | undefined;
  return usarAnulacionDeAbono({
    edicion,
    anularEnElServidor: (descuentoId, id, motivo) => {
      estado = estadoDe(id);
      return apiDescuentos.anularReintegro(descuentoId, id, motivo);
    },
    alTerminar: async (respuesta) => {
      mostrarAdvertencias(avisos, respuesta?.advertencias);
      await alTerminar(exitoAlAnularReintegro(estado, sePuedePasarAlFiniquito(edicion.value)));
    },
  });
}

/** Abrir la ventana limpia, con el medio de la empresa ya elegido si hay uno solo. */
function usarApertura(
  contexto: Pick<Contexto, 'nombreDe'> & { puedePagar: boolean },
  medios: Medios,
  ventana: { edicion: Ref<EdicionDeReintegro>; limpiar: () => void; cargar: () => Promise<void> },
) {
  const { reintegroPorBancos } = usarConfiguracionDeDescuentos();
  return async (descuento: Descuento): Promise<void> => {
    ventana.limpiar();
    const persona = contexto.nombreDe(descuento.trabajadorId) || 'la persona';
    const porBancos = medios.bancosActivo && reintegroPorBancos;
    const { puedePagar } = contexto;
    ventana.edicion.value = nuevoPara(medios, { descuento, persona, porBancos, puedePagar });
    await ventana.cargar();
  };
}

/** Lo de anular un reintegro, con los nombres que usa la ventana. */
const deAnulacion = (anulacion: ReturnType<typeof usarAnulacion>) => ({
  anulacion: anulacion.formulario,
  anulando: anulacion.anulando,
  motivoDeAnulacion: anulacion.motivo,
  anular: anulacion.anular,
  empezarAnulacion: anulacion.empezar,
  cancelarAnulacion: anulacion.cancelar,
});

/** Deja la ventana como recién abierta. */
function limpiarVentana(partes: {
  registro: ReturnType<typeof usarRegistro>;
  anulacion: ReturnType<typeof usarAnulacion>;
  lista: ReturnType<typeof usarListaDeReintegros>;
}): void {
  partes.registro.formulario.errores.value = {};
  partes.anulacion.cancelar();
  partes.lista.abonos.value = [];
}

/** Con lo autorizado ya viene el monto; a quien ya no trabaja aquí se le paga por Bancos o en efectivo. */
function alDiaConElEmbargo(
  edicion: EdicionDeReintegro,
  resumen: ResumenDeResoluciones,
  { bancosActivo, yaSeRegistro }: { bancosActivo: boolean; yaSeRegistro: boolean },
): void {
  Object.assign(edicion, reintegroDeEmbargo(edicion.descuento!, resumen, yaSeRegistro));
  if (!edicion.monto && Number(resumen.porReintegrar) > 0) edicion.monto = resumen.porReintegrar;
  if (!edicion.seLePagaAparte) return;
  edicion.porBancos = bancosActivo;
  edicion.conLaPlanilla = false;
  edicion.recibidoPor ||= edicion.persona;
}

/** La lista de reintegros; en un embargo, además lo que hoy se puede devolver según el servidor. */
function usarListaDeReintegros(edicion: Ref<EdicionDeReintegro>, bancosActivo: boolean) {
  const avisos = usarAvisos();
  const lista = usarListaDeAbonos(edicion, 'reintegro');

  async function cargar(): Promise<void> {
    await lista.cargar();
    const { descuento, abierta } = edicion.value;
    if (!abierta || !descuento || !camposDeLaClase(descuento.clase).esEmbargo) return;
    try {
      const resumen = await apiEmbargos.resoluciones(descuento.id);
      if (edicion.value.descuento?.id !== descuento.id) return;
      const yaSeRegistro = lista.abonos.value.some((abono) => abono.estado !== 'anulado');
      alDiaConElEmbargo(edicion.value, resumen, { bancosActivo, yaSeRegistro });
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo saber cuánto se puede devolver.');
    }
  }
  return { ...lista, cargar };
}

/** Los reintegros de un descuento: ver los que hay, registrar otro y anular uno con su motivo. */
export function usarReintegros({ nombreDe, recargar, puedePagar }: Contexto & { puedePagar: boolean }, medios: Medios) {
  const avisos = usarAvisos();
  const edicion = ref<EdicionDeReintegro>(reintegroCerrado());
  const lista = usarListaDeReintegros(edicion, medios.bancosActivo);

  async function despues(exito: string): Promise<void> {
    avisos.exito(exito);
    await recargar();
    await lista.cargar();
  }
  const estadoDe = (id: string) => lista.abonos.value.find((abono) => abono.id === id)?.estado;
  const anulacion = usarAnulacion(edicion, estadoDe, despues);
  const registro = usarRegistro(edicion, medios, despues);
  const limpiar = (): void => limpiarVentana({ registro, anulacion, lista });
  const abrir = usarApertura({ nombreDe, puedePagar }, medios, { edicion, limpiar, cargar: lista.cargar });
  const pago = usarPagoDeReintegro({ ventana: edicion, medios, alTerminar: despues });

  return {
    ...{ pago, puedePagar, edicion, abrir, reintegros: lista.abonos, cargando: lista.cargando },
    ...{ registro: registro.formulario, guardar: registro.guardar },
    ...deAnulacion(anulacion),
    cerrar: () => (edicion.value = reintegroCerrado()),
  };
}
