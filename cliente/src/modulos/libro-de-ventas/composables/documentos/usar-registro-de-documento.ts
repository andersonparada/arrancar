import { hayAlgoEscrito } from './algo-escrito';
import { computed, reactive, ref, type Ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { RespuestaSobreLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import { textoDeListo } from '@/modulos/core/utilidades/ventas-del-dia';
import type { RegistroDeDocumento } from '../../servicios/documentos.api';
import { dejarAvisosDelRegistro } from './avisos-del-registro';
import { edicionParaOtro, edicionVacia, erroresDeEdicion, type EdicionDeDocumento } from './edicion-de-documento';
import { usarCatalogosDelRegistro } from './usar-catalogos-del-registro';
import { usarLigaDelRegistro } from './usar-liga-del-registro';
import { usarEnvio, type Envio } from './usar-envio-del-documento';

/** Si lo escrito se pierde al salir, pregunta antes (una vez registrado ya no hay nada que perder). */
function preguntarAntesDeSalir(edicion: EdicionDeDocumento, registrado: Ref<boolean>) {
  const avisos = usarAvisos();
  let inicial = JSON.stringify(edicion);
  onBeforeRouteLeave(async () => {
    if (registrado.value || JSON.stringify(edicion) === inicial || !hayAlgoEscrito(edicion)) return true;
    return avisos.confirmar({
      titulo: '¿Salir sin registrar?',
      mensaje: 'Lo que escribió en este documento se perderá.',
      textoConfirmar: 'Salir sin registrar',
      peligroso: true,
    });
  });
  return () => (inicial = JSON.stringify(edicion));
}

/** A dónde se va con el documento registrado: a su ficha o al formulario listo para el próximo. */
function usarSalidas(edicion: EdicionDeDocumento, envio: Envio, registrado: Ref<boolean>) {
  const router = useRouter();
  const avisos = usarAvisos();
  const reiniciarCambios = preguntarAntesDeSalir(edicion, registrado);

  async function irALaFicha(creado: RegistroDeDocumento, listo = 'Documento registrado.'): Promise<void> {
    registrado.value = true;
    dejarAvisosDelRegistro(creado.documento.id, creado.avisos);
    avisos.exito(listo);
    await router.push({ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: creado.documento.id } });
  }

  function seguirConOtro(creado: RegistroDeDocumento, listo?: string): void {
    avisos.exito(listo ?? `Documento ${creado.documento.numero} registrado. Siga con el próximo.`);
    creado.avisos.forEach((aviso) => avisos.info(aviso));
    Object.assign(edicion, edicionParaOtro(edicion));
    envio.intentado.value = false;
    reiniciarCambios();
  }

  return { irALaFicha, seguirConOtro };
}

/** Registrar: con éxito va a la ficha; «y seguir con otro» deja el formulario listo para el próximo documento. */
function usarAcciones(edicion: EdicionDeDocumento, envio: Envio, registrado: Ref<boolean>) {
  const salidas = usarSalidas(edicion, envio, registrado);

  async function registrar(confirmar?: { motivo: string }): Promise<void> {
    const creado = await envio.registrar(confirmar);
    if (creado) await salidas.irALaFicha(creado);
  }

  async function registrarYOtro(confirmar?: { motivo: string }): Promise<void> {
    const creado = await envio.registrar(confirmar);
    if (creado) salidas.seguirConOtro(creado);
  }

  return { registrar, registrarYOtro, ...salidas };
}

/** Con la factura del día se dice cuántas ventas quedaron con ella. */
function listoDelDia({ facturaDelDia, ventasAnotadas }: RespuestaSobreLasVentas, { documento }: RegistroDeDocumento) {
  if (!facturaDelDia) return undefined;
  return textoDeListo(ventasAnotadas!.length, [documento.serie, documento.numero].filter(Boolean).join('-'));
}

/** Si el servidor pide confirmar la factura especial, reenvía con el motivo por el mismo botón con el que se intentó. */
function usarReenvioConMotivo(envio: Envio, acciones: ReturnType<typeof usarAcciones>) {
  let ultima: 'registrar' | 'registrarYOtro' = 'registrar';
  const { confirmacion } = envio;

  async function confirmarFesp(): Promise<void> {
    const motivo = confirmacion.motivoConfirmado();
    if (!motivo) return;
    confirmacion.cerrar();
    await acciones[ultima]({ motivo });
    if (!confirmacion.abierta.value) confirmacion.motivo.value = '';
  }

  /** Registra con lo contestado y sigue como con el botón que se usó. */
  async function responder(respuesta: RespuestaSobreLasVentas, desdeElAviso: boolean): Promise<boolean | void> {
    // Desde el aviso nadie pasó por «Registrar»: el tipo que no es del régimen se confirma aquí.
    if (desdeElAviso && !(await envio.tipos.confirmar())) return false;
    const creado = await envio.contestar(respuesta);
    const listo = listoDelDia(respuesta, creado);
    if (ultima === 'registrar') await acciones.irALaFicha(creado, listo);
    else acciones.seguirConOtro(creado, listo);
  }

  return {
    registrar: () => ((ultima = 'registrar'), acciones.registrar()),
    registrarYOtro: () => ((ultima = 'registrarYOtro'), acciones.registrarYOtro()),
    confirmarFesp,
    responder,
  };
}

/** El formulario de un documento nuevo: lo escrito, lo que falta y registrar (y seguir con otro). */
export function usarRegistroDeDocumento() {
  const edicion = reactive(edicionVacia(new Date()));
  const catalogos = usarCatalogosDelRegistro(edicion);
  const envio = usarEnvio(edicion);
  const { responder, ...acciones } = usarReenvioConMotivo(envio, usarAcciones(edicion, envio, ref(false)));
  const liga = usarLigaDelRegistro(edicion, responder);
  envio.alPreguntar.abrir = liga.preguntar;
  const { enviando, errores, problema, intentado, pideElIva, confirmacion, tipos } = envio;

  return {
    edicion,
    catalogos,
    enviando,
    errores,
    problema,
    intentado,
    pideElIva,
    confirmacion,
    tipos,
    pendientes: computed(() => envio.pendientesCon()),
    erroresLocales: computed(() => erroresDeEdicion(edicion)),
    liga,
    ...acciones,
  };
}
