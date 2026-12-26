import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRetenciones, type DestinoDeRetencion, type PagoDeRetencion } from '../../servicios/retenciones.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarClaveDeIntento } from '../pagos/clave-de-intento';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { avisosVisibles } from './detalles-del-pago';
import {
  datosDelPago,
  erroresDelPago,
  pagoVacio,
  resumenDelPago,
  type EdicionDePagoDeRetencion,
} from './edicion-de-pago-de-retencion';
import type { GrupoDeRetencion } from './grupos-de-retencion';

const cerrada = (): EdicionDePagoDeRetencion => ({ ...pagoVacio([]), abierta: false });

/** El último pago hecho, con sus avisos, hasta que se entiende. */
function usarResultado() {
  const resultado = ref<PagoDeRetencion | null>(null);
  const conContabilidad = usarSesion().moduloActivo('contabilidad');
  const registrar = (pago: PagoDeRetencion) =>
    (resultado.value = { ...pago, avisos: avisosVisibles(pago.avisos, conContabilidad) });
  return { resultado, registrar, entendido: () => (resultado.value = null) };
}

function usarDestino() {
  const avisos = usarAvisos();
  const destino = ref<DestinoDeRetencion | null>(null);
  const cargar = async (descuentoId: string): Promise<void> => {
    destino.value = null;
    try {
      destino.value = await apiRetenciones.destino(descuentoId);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo saber a quién se entrega.');
    }
  };
  return { destino, cargar };
}

interface Envio {
  formulario: ReturnType<typeof usarFormulario>;
  conBancos: boolean;
  registrar: (pago: PagoDeRetencion) => void;
}

/** Confirma y manda el pago; la misma clave sirve a los reintentos de lo mismo. Dice si quedó hecho. */
function usarEnvioDelPago({ formulario, conBancos, registrar }: Envio) {
  const avisos = usarAvisos();
  const clave = usarClaveDeIntento();
  return async (edicion: EdicionDePagoDeRetencion, receptor: string): Promise<boolean | null> => {
    const mensaje = resumenDelPago(edicion, receptor);
    if (!(await avisos.confirmar({ titulo: 'Confirmar el pago', mensaje, textoConfirmar: 'Pagar' }))) return null;
    const datos = datosDelPago(edicion, conBancos);
    const hecho = await formulario.enviar(async () =>
      registrar(await apiRetenciones.pagar({ ...datos, claveDeIdempotencia: clave.para(datos) })),
    );
    if (!hecho) return false;
    clave.olvidar();
    avisos.exito('Pago registrado.');
    return true;
  };
}

/** La ventana: se abre con lo del grupo y busca a quién se entrega. */
function usarVentana(errores: Ref<Record<string, string>>, cargar: (descuentoId: string) => Promise<void>) {
  const edicion = ref<EdicionDePagoDeRetencion>(cerrada());
  const abrir = (grupo: GrupoDeRetencion): Promise<void> => {
    errores.value = {};
    edicion.value = pagoVacio(grupo.lineas);
    return cargar(grupo.descuentoId);
  };
  return { edicion, abrir, cerrar: () => (edicion.value = cerrada()) };
}

/** Pagar lo retenido de un grupo: elegir, revisar y confirmar. Un doble toque no paga dos veces. */
export function usarPagoDeRetencion(alTerminar: () => Promise<void>) {
  const medios = usarMediosDePago();
  const formulario = usarFormulario();
  const { enviando, errores } = formulario;
  const { destino, cargar } = usarDestino();
  const salida = usarResultado();
  const enviarPago = usarEnvioDelPago({ formulario, conBancos: medios.bancosActivo, registrar: salida.registrar });
  const { edicion, abrir, cerrar } = usarVentana(errores, cargar);
  let ocupado = false;

  async function guardar(): Promise<void> {
    if (ocupado || !destino.value) return;
    errores.value = erroresDelPago(edicion.value, { conBancos: medios.bancosActivo, hoy: fechaDeHoy() });
    if (Object.keys(errores.value).length) return;
    ocupado = true;
    const hecho = await enviarPago(edicion.value, destino.value.receptor).finally(() => (ocupado = false));
    if (hecho === null) return;
    if (hecho) edicion.value = cerrada();
    // Aunque falle (otra persona ya pagó o cambió lo frenado), la lista se pone al día.
    await alTerminar();
  }

  return { edicion, destino, medios, errores, enviando, abrir, cerrar, guardar, ...salida };
}
