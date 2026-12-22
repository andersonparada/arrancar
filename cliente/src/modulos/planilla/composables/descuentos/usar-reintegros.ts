import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { unicaOpcion } from '../pagos/opciones-de-medios';
import type { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
import {
  REINTEGRO_PIDE_APROBACION,
  datosDelReintegro,
  erroresDeReintegro,
  reintegroCerrado,
  reintegroNuevo,
  resumenDelReintegro,
  type EdicionDeReintegro,
} from './reintegro-de-descuento';
import { usarAnulacionDeAbono } from './usar-anulacion-de-abono';
import { usarListaDeAbonos } from './usar-lista-de-abonos';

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
  return opciones.find((opcion) => opcion.valor === elegido)?.texto;
};

const nuevoPara = (medios: Medios, datos: { descuento: Descuento; persona: string; porBancos: boolean }) =>
  reintegroNuevo({
    ...datos,
    cuentaBancariaId: unicaOpcion(medios.opcionesDeCuentas.value),
    chequeraId: unicaOpcion(medios.opcionesDeChequeras.value),
  });

/** Envía el reintegro; si Bancos pide aprobación, la ventana pasa a ofrecer devolverlo con la planilla. */
async function registrar(edicion: Ref<EdicionDeReintegro>, descuentoId: string) {
  try {
    return await apiDescuentos.reintegrar(descuentoId, datosDelReintegro(edicion.value));
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === REINTEGRO_PIDE_APROBACION) edicion.value.pideAprobacion = true;
    throw error;
  }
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
    const enviar = async () => mostrarAdvertencias(avisos, (await registrar(edicion, id)).advertencias);
    if (!(await formulario.enviar(enviar))) return;
    await alTerminar('Reintegro registrado.');
    edicion.value.pideAprobacion = edicion.value.conLaPlanilla = false;
    edicion.value.monto = '';
    edicion.value.motivo = '';
  }
  return { formulario, guardar };
}

function usarAnulacion(edicion: Ref<EdicionDeReintegro>, alTerminar: (exito: string) => Promise<void>) {
  const avisos = usarAvisos();
  return usarAnulacionDeAbono({
    edicion,
    anularEnElServidor: (descuentoId, id, motivo) => apiDescuentos.anularReintegro(descuentoId, id, motivo),
    alTerminar: async (respuesta) => {
      mostrarAdvertencias(avisos, respuesta?.advertencias);
      await alTerminar('Reintegro anulado: el saldo del descuento volvió a bajar.');
    },
  });
}

/** Abrir la ventana limpia, con el medio de la empresa ya elegido si hay uno solo. */
function usarApertura(
  contexto: Pick<Contexto, 'nombreDe'>,
  medios: Medios,
  ventana: { edicion: Ref<EdicionDeReintegro>; limpiar: () => void; cargar: () => Promise<void> },
) {
  const { reintegroPorBancos } = usarConfiguracionDeDescuentos();
  return async (descuento: Descuento): Promise<void> => {
    ventana.limpiar();
    const persona = contexto.nombreDe(descuento.trabajadorId) || 'la persona';
    const porBancos = medios.bancosActivo && reintegroPorBancos;
    ventana.edicion.value = nuevoPara(medios, { descuento, persona, porBancos });
    await ventana.cargar();
  };
}

/** Los reintegros de un descuento: ver los que hay, registrar otro y anular uno con su motivo. */
export function usarReintegros({ nombreDe, recargar }: Contexto, medios: Medios) {
  const avisos = usarAvisos();
  const edicion = ref<EdicionDeReintegro>(reintegroCerrado());
  const lista = usarListaDeAbonos(edicion, 'reintegro');

  async function despues(exito: string): Promise<void> {
    avisos.exito(exito);
    await recargar();
    await lista.cargar();
  }
  const anulacion = usarAnulacion(edicion, despues);
  const registro = usarRegistro(edicion, medios, despues);
  const limpiar = (): void => {
    registro.formulario.errores.value = {};
    anulacion.cancelar();
    lista.abonos.value = [];
  };
  const abrir = usarApertura({ nombreDe }, medios, { edicion, limpiar, cargar: lista.cargar });

  return {
    ...{ edicion, reintegros: lista.abonos, cargando: lista.cargando, registro: registro.formulario, abrir },
    ...{ anulacion: anulacion.formulario, anulando: anulacion.anulando, motivoDeAnulacion: anulacion.motivo },
    ...{ guardar: registro.guardar, anular: anulacion.anular, empezarAnulacion: anulacion.empezar },
    cancelarAnulacion: anulacion.cancelar,
    cerrar: () => (edicion.value = reintegroCerrado()),
  };
}
