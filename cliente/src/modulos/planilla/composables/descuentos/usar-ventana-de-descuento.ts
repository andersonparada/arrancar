import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { aumentoDeLaDeuda, cambiaElSubtipo, montoTotalBaja } from './cambios-del-monto';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { FALTA_QUE_TRAE } from '../embargos/edicion-del-oficio';
import { ENLACE_A_LA_BANDEJA, mensajeDelGuardado, quedaPorAutorizar } from '../embargos/resultado-por-autorizar';
import { camposDeLaClase } from './campos-de-la-clase';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { AVISO_DE_OTRA_ORDEN, debeAvisarDeOtraOrden } from './aviso-de-otra-orden';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { queSePerdona, tratamientoDe, type TratamientosDeCondonacion } from './condonacion-de-descuento';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
import {
  datosDelDescuento,
  datosParaCorregir,
  edicionComoOtroIgual,
  edicionDe,
  edicionNueva,
  erroresDeDescuento,
  type EdicionDeDescuento,
} from './edicion-de-descuento';

interface Contexto {
  /** La persona de la ficha, si se abre desde ahí: ya viene elegida. */
  trabajadorId: string | null;
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

const MENSAJE_DE_CORREGIR =
  'Se corrigen los datos del descuento desde la próxima planilla. Lo que ya se descontó se queda como está y el cambio queda en la auditoría con lo que había antes.';

const NOTA_DE_SEGUNDA_PERSONA =
  'Si la persona tiene otra orden o dinero retenido, parte del cambio puede quedar por autorizar por otra persona; mientras tanto rige lo de antes.';

/** Lo que además pasa si al corregir sube o baja lo que la persona debe. */
export function mensajeDeCorregir(edicion: EdicionDeDescuento, tratamientos: TratamientosDeCondonacion): string {
  const partes = [MENSAJE_DE_CORREGIR];
  if (camposDeLaClase(edicion.clase).esEmbargo) partes.push(NOTA_DE_SEGUNDA_PERSONA);
  if (aumentoDeLaDeuda(edicion) > 0) {
    partes.push(`La deuda sube ${formatearMonto(aumentoDeLaDeuda(edicion))}: guarde el documento que lo respalda.`);
  }
  if (cambiaElSubtipo(edicion)) {
    partes.push('Cambia de qué es la deuda: no hace partida. Concilie la cuenta con su contador.');
  }
  if (montoTotalBaja(edicion)) {
    partes.push(
      'Al bajar el monto total se perdona la diferencia.',
      ...queSePerdona(edicion, tratamientoDe(edicion, tratamientos)),
    );
  }
  return partes.join(' ');
}

/** Guarda o corrige, y devuelve lo que el servidor avisa (inicio lejano, aumento de deuda, condonación). */
async function enviarAlServidor(edicion: EdicionDeDescuento): Promise<AvisoDePago[] | undefined> {
  if (edicion.id) return (await apiDescuentos.corregir(edicion.id, datosParaCorregir(edicion))).advertencias;
  return (await apiDescuentos.crear(datosDelDescuento(edicion))).advertencias;
}

/** Envía y, si el servidor pregunta qué trae el oficio, deja la pregunta a la vista. */
async function enviarPreguntando(edicion: Ref<EdicionDeDescuento>): Promise<AvisoDePago[] | undefined> {
  try {
    return await enviarAlServidor(edicion.value);
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === FALTA_QUE_TRAE)
      edicion.value.expedientePreguntado = edicion.value.expediente;
    throw error;
  }
}

/** Solo da por hecho lo que se hizo; lo que espera a otra persona lleva a la bandeja. */
function avisarDelGuardado(
  avisos: ReturnType<typeof usarAvisos>,
  esNuevo: boolean,
  advertencias: AvisoDePago[] | undefined,
): void {
  const enlace = quedaPorAutorizar(advertencias) ? ENLACE_A_LA_BANDEJA : undefined;
  avisos.exito(mensajeDelGuardado(esNuevo, advertencias), enlace);
  mostrarAdvertencias(avisos, advertencias);
}

/** Validar, confirmar si se corrige, enviar y avisar; devuelve si se guardó. */
function usarGuardado(edicion: Ref<EdicionDeDescuento>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { tratamientos } = usarConfiguracionDeDescuentos();

  const confirmarCorreccion = (): Promise<boolean> =>
    avisos.confirmar({ titulo: 'Corregir descuento', mensaje: mensajeDeCorregir(edicion.value, tratamientos) });

  const aceptaOtraOrden = async (): Promise<boolean> =>
    !(await debeAvisarDeOtraOrden(edicion.value)) ||
    avisos.confirmar({ titulo: 'Ya tiene otra orden', mensaje: AVISO_DE_OTRA_ORDEN, textoConfirmar: 'Registrar' });

  async function guardar(): Promise<boolean> {
    errores.value = erroresDeDescuento(edicion.value);
    if (Object.keys(errores.value).length) {
      avisos.error('Revise los campos marcados.');
      return false;
    }
    const id = edicion.value.id;
    if (id ? !(await confirmarCorreccion()) : !(await aceptaOtraOrden())) return false;
    let advertencias: AvisoDePago[] | undefined;
    if (!(await enviar(async () => (advertencias = await enviarPreguntando(edicion))))) return false;
    avisarDelGuardado(avisos, id === null, advertencias);
    await recargar();
    return true;
  }

  return { enviando, errores, guardar };
}

/** Las formas de abrir la ventana: vacía (o con la persona de la ficha), con uno para corregir, o como «otro igual». */
function usarAperturas(edicion: Ref<EdicionDeDescuento>, contexto: Contexto, limpiarErrores: () => void) {
  const nueva = () => edicionNueva({ trabajadorId: contexto.trabajadorId, fecha: fechaDeHoy() });
  const nombreDe = (descuento: Descuento) => contexto.nombreDe(descuento.trabajadorId);
  return {
    abrir(descuento?: Descuento): void {
      limpiarErrores();
      edicion.value = descuento ? edicionDe(descuento, nombreDe(descuento)) : nueva();
    },
    abrirComoOtroIgual(descuento: Descuento): void {
      limpiarErrores();
      edicion.value = edicionComoOtroIgual(descuento, { nombre: nombreDe(descuento), fecha: fechaDeHoy() });
    },
  };
}

/**
 * La ventana para registrar o corregir un descuento. «Guardar y registrar otro» la deja vacía para seguir con el
 * siguiente; al corregir se confirma con lo que va a pasar.
 */
export function usarVentanaDeDescuento(contexto: Contexto) {
  const edicion = ref<EdicionDeDescuento>({ ...edicionNueva({ fecha: fechaDeHoy() }), abierta: false });
  const { enviando, errores, guardar } = usarGuardado(edicion, contexto.recargar);
  const aperturas = usarAperturas(edicion, contexto, () => (errores.value = {}));

  async function guardarYSeguir(registrarOtro: boolean): Promise<void> {
    const eraNuevo = edicion.value.id === null;
    if (!(await guardar())) return;
    if (registrarOtro && eraNuevo) aperturas.abrir();
    else edicion.value.abierta = false;
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, ...aperturas, guardar: guardarYSeguir, cerrar };
}
