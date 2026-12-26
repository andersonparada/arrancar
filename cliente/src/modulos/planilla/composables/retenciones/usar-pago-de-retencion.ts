import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { apiRetenciones, type DestinoDeRetencion, type PagoDeRetencion } from '../../servicios/retenciones.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarClaveDeIntento } from '../pagos/clave-de-intento';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { avisosVisibles } from './detalles-del-pago';
import {
  avisoDeMontoDistinto,
  conLineasAlDia,
  datosDelPago,
  erroresDelPago,
  pagoVacio,
  resumenDelPago,
  totalDelPago,
  type EdicionDePagoDeRetencion,
} from './edicion-de-pago-de-retencion';
import type { GrupoDeRetencion } from './grupos-de-retencion';

const cerrada = (): EdicionDePagoDeRetencion => ({ ...pagoVacio([]), abierta: false });

/** El último pago hecho, con sus avisos, hasta que se entiende. */
function usarResultado() {
  const resultado = ref<PagoDeRetencion | null>(null);
  const conContabilidad = usarSesion().moduloActivo('contabilidad');
  const registrar = (pago: PagoDeRetencion, propios: AvisoDePago[]) =>
    (resultado.value = { ...pago, avisos: [...propios, ...avisosVisibles(pago.avisos, conContabilidad)] });
  return { resultado, registrar, entendido: () => (resultado.value = null) };
}

function usarDestino() {
  const avisos = usarAvisos();
  const destino = ref<DestinoDeRetencion | null>(null);
  const fallo = ref(false);
  const limpiar = (): void => void ((destino.value = null), (fallo.value = false));
  const fallar = (error: unknown, porOmision: string): void => {
    fallo.value = true;
    avisos.error(error instanceof Error ? error.message : porOmision);
  };
  /** `sigue` descarta la respuesta de una ventana que ya se cerró: nombraría a otro. */
  const cargar = async (descuentoId: string, sigue: () => boolean): Promise<void> => {
    try {
      const respuesta = await apiRetenciones.destino(descuentoId);
      if (sigue()) destino.value = respuesta;
    } catch (error) {
      if (sigue()) fallar(error, 'No se pudo saber a quién se entrega.');
    }
  };
  return { destino, fallo, limpiar, fallar, cargar };
}

interface Envio {
  formulario: ReturnType<typeof usarFormulario>;
  conBancos: boolean;
  registrar: (pago: PagoDeRetencion, propios: AvisoDePago[]) => void;
}

/** Confirma y manda el pago; la misma clave sirve a los reintentos de lo mismo. Dice si quedó hecho. */
function usarEnvioDelPago({ formulario, conBancos, registrar }: Envio) {
  const avisos = usarAvisos();
  const clave = usarClaveDeIntento();
  return async (edicion: EdicionDePagoDeRetencion, receptor: string): Promise<boolean | null> => {
    const mensaje = resumenDelPago(edicion, receptor);
    const confirmado = totalDelPago(edicion);
    if (!(await avisos.confirmar({ titulo: 'Confirmar el pago', mensaje, textoConfirmar: 'Pagar' }))) return null;
    const datos = datosDelPago(edicion, conBancos);
    let registrado: string | null = null;
    const hecho = await formulario.enviar(async () => {
      const pago = await apiRetenciones.pagar({ ...datos, claveDeIdempotencia: clave.para(datos) });
      registrado = pago.monto;
      registrar(pago, avisoDeMontoDistinto(confirmado, pago.monto));
    });
    if (!hecho) return false;
    clave.olvidar();
    avisos.exito(registrado === null ? 'Pago registrado.' : `Pago registrado: ${formatearMonto(registrado)}.`);
    return true;
  };
}

/** Lo retenido de la ventana, como está ahora. */
async function loDeHoy(grupo: GrupoDeRetencion) {
  const { lineas, reasignaciones } = await apiRetenciones.porEntregar();
  const ids = new Set(grupo.lineas.map(({ lineaId }) => lineaId));
  const autorizaciones = new Set(grupo.traslados.map(({ autorizacionId }) => autorizacionId));
  return {
    lineas: lineas.filter(({ lineaId }) => ids.has(lineaId)),
    traslados: reasignaciones.filter(({ autorizacionId }) => autorizaciones.has(autorizacionId)),
  };
}

/**
 * Trae de nuevo lo retenido de la ventana (la lista pudo quedar vieja) y después busca a quién se entrega; hasta
 * entonces no se puede pagar.
 */
function usarPuestaAlDia(edicion: Ref<EdicionDePagoDeRetencion>) {
  const { destino, fallo, limpiar, fallar, cargar } = usarDestino();
  let grupo: GrupoDeRetencion | null = null;

  async function ponerAlDia(conservarMarcas: boolean): Promise<void> {
    const actual = grupo;
    if (!actual) return;
    limpiar();
    try {
      const { lineas, traslados } = await loDeHoy(actual);
      if (grupo !== actual) return;
      edicion.value = conLineasAlDia(edicion.value, lineas, { conservarMarcas, traslados });
      await cargar(actual.descuentoId, () => grupo === actual);
    } catch (error) {
      if (grupo === actual) fallar(error, 'No se pudo revisar lo retenido. Cierre y vuelva a abrir.');
    }
  }
  const elegirGrupo = (nuevo: GrupoDeRetencion | null): void => void (grupo = nuevo);
  return { destino, fallo, ponerAlDia, elegirGrupo };
}

/** La ventana: se abre con lo del grupo y enseguida lo pone al día. */
function usarVentana(errores: Ref<Record<string, string>>) {
  const edicion = ref<EdicionDePagoDeRetencion>(cerrada());
  const { destino, fallo, ponerAlDia, elegirGrupo } = usarPuestaAlDia(edicion);
  /** Lo que pasó de otra orden se paga aparte: `deTraslados` abre la ventana solo con eso. */
  const abrir = (grupo: GrupoDeRetencion, { deTraslados = false } = {}): Promise<void> => {
    errores.value = {};
    const lineas = deTraslados ? [] : grupo.lineas;
    const traslados = deTraslados ? grupo.traslados : [];
    elegirGrupo({ ...grupo, lineas, traslados });
    edicion.value = pagoVacio(lineas, traslados);
    return ponerAlDia(false);
  };
  const cerrar = (): void => {
    elegirGrupo(null);
    edicion.value = cerrada();
  };
  return { edicion, destino, fallo, abrir, cerrar, ponerAlDia };
}

/** Pagar lo retenido de un grupo: elegir, revisar y confirmar. Un doble toque no paga dos veces. */
export function usarPagoDeRetencion(alTerminar: () => Promise<void>) {
  const medios = usarMediosDePago();
  const formulario = usarFormulario();
  const { enviando, errores } = formulario;
  const salida = usarResultado();
  const enviarPago = usarEnvioDelPago({ formulario, conBancos: medios.bancosActivo, registrar: salida.registrar });
  const { edicion, destino, fallo, abrir, cerrar, ponerAlDia } = usarVentana(errores);
  let ocupado = false;

  async function guardar(): Promise<void> {
    if (ocupado || !destino.value) return;
    errores.value = erroresDelPago(edicion.value, { conBancos: medios.bancosActivo, hoy: fechaDeHoy() });
    if (Object.keys(errores.value).length) return;
    ocupado = true;
    const hecho = await enviarPago(edicion.value, destino.value.receptor).finally(() => (ocupado = false));
    if (hecho === null) return;
    if (hecho) cerrar();
    // Si falló (otra persona ya pagó o cambió lo frenado), la ventana y la lista se ponen al día.
    else await ponerAlDia(true);
    await alTerminar();
  }

  return { edicion, destino, fallo, medios, errores, enviando, abrir, cerrar, guardar, ...salida };
}
