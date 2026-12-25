import { hayAlgoEscrito } from './algo-escrito';
import { computed, reactive, ref, watch, type Ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDocumentos, type RegistroDeDocumento } from '../../servicios/documentos.api';
import { avisoDeLaFalta } from './avisos-de-la-falta';
import { pideConfirmarFesp } from './confirmacion-de-fesp';
import { dejarAvisosDelRegistro } from './avisos-del-registro';
import {
  datosDeDocumento,
  edicionParaOtro,
  edicionVacia,
  erroresDeEdicion,
  pendientesDeEdicion,
  pendientesDelIvaDeLaNota,
  type EdicionDeDocumento,
} from './edicion-de-documento';
import { usarCatalogosDelRegistro } from './usar-catalogos-del-registro';
import { usarConfirmacionDeFesp } from './usar-confirmacion-de-fesp';
import { usarTiposDelRegistro } from './usar-tipos-del-registro';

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

/** El servidor no supo el IVA de la nota sobre factura anterior: el campo sale a la vista y se vuelve obligatorio. */
function usarPedidoDeIva(edicion: EdicionDeDocumento) {
  const pideElIva = ref(false);
  watch(
    () => edicion.usaFacturaAnterior,
    () => (pideElIva.value = false),
  );
  const pendientesCon = () => [...pendientesDeEdicion(edicion), ...pendientesDelIvaDeLaNota(edicion, pideElIva.value)];
  return { pideElIva, pendientesCon };
}

function datosParaRegistrar(edicion: EdicionDeDocumento, tipoConfirmado: boolean, confirmar?: { motivo: string }) {
  return { ...datosDeDocumento(edicion), ...(tipoConfirmado && { tipoConfirmado }), ...(confirmar && { confirmar }) };
}

function textoDelRechazo(error: unknown): string | null {
  if (error instanceof ErrorApi && error.erroresCampos.length > 0) return 'Revise los campos marcados.';
  return error instanceof Error ? error.message : null;
}

/** Registrar el documento: valida lo evidente, envía y deja el motivo del rechazo a la vista, no solo en un aviso. */
function usarEnvio(edicion: EdicionDeDocumento) {
  const { enviando, errores, enviar } = usarFormulario();
  const problema = ref<string | null>(null);
  const intentado = ref(false);
  const { pideElIva, pendientesCon } = usarPedidoDeIva(edicion);
  const [confirmacion, tipos] = [usarConfirmacionDeFesp(), usarTiposDelRegistro(edicion)];

  async function registrar(confirmar?: { motivo: string }): Promise<RegistroDeDocumento | null> {
    intentado.value = true;
    problema.value = avisoDeLaFalta(pendientesCon()) || null;
    if (problema.value || !(await tipos.confirmar())) return null;
    let creado: RegistroDeDocumento | null = null;
    await enviar(async () => {
      try {
        creado = await apiDocumentos.registrar(datosParaRegistrar(edicion, !!tipos.aviso, confirmar));
      } catch (error) {
        if (pideConfirmarFesp(error)) return confirmacion.abrir();
        pideElIva.value = error instanceof ErrorApi && error.codigo === 'iva_de_la_nota_requerido';
        problema.value = textoDelRechazo(error);
        throw error;
      }
    });
    return creado;
  }

  return { enviando, errores, problema, intentado, pideElIva, confirmacion, pendientesCon, registrar, tipos };
}

/** Registrar: con éxito va a la ficha; «y seguir con otro» deja el formulario listo para el próximo documento. */
function usarAcciones(edicion: EdicionDeDocumento, envio: ReturnType<typeof usarEnvio>, registrado: Ref<boolean>) {
  const router = useRouter();
  const avisos = usarAvisos();
  const reiniciarCambios = preguntarAntesDeSalir(edicion, registrado);

  async function registrar(confirmar?: { motivo: string }): Promise<void> {
    const creado = await envio.registrar(confirmar);
    if (!creado) return;
    registrado.value = true;
    dejarAvisosDelRegistro(creado.documento.id, creado.avisos);
    avisos.exito('Documento registrado.');
    await router.push({ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: creado.documento.id } });
  }

  async function registrarYOtro(confirmar?: { motivo: string }): Promise<void> {
    const creado = await envio.registrar(confirmar);
    if (!creado) return;
    avisos.exito(`Documento ${creado.documento.numero} registrado. Siga con el próximo.`);
    creado.avisos.forEach((aviso) => avisos.info(aviso));
    Object.assign(edicion, edicionParaOtro(edicion));
    envio.intentado.value = false;
    reiniciarCambios();
  }

  return { registrar, registrarYOtro };
}

/** Si el servidor pide confirmar la factura especial, reenvía con el motivo por el mismo botón con el que se intentó. */
function usarReenvioConMotivo(envio: ReturnType<typeof usarEnvio>, acciones: ReturnType<typeof usarAcciones>) {
  let ultima: 'registrar' | 'registrarYOtro' = 'registrar';
  const { confirmacion } = envio;

  async function confirmarFesp(): Promise<void> {
    const motivo = confirmacion.motivoConfirmado();
    if (!motivo) return;
    confirmacion.cerrar();
    await acciones[ultima]({ motivo });
    if (!confirmacion.abierta.value) confirmacion.motivo.value = '';
  }

  return {
    registrar: () => ((ultima = 'registrar'), acciones.registrar()),
    registrarYOtro: () => ((ultima = 'registrarYOtro'), acciones.registrarYOtro()),
    confirmarFesp,
  };
}

/** El formulario de un documento nuevo: lo escrito, lo que falta y registrar (y seguir con otro). */
export function usarRegistroDeDocumento() {
  const edicion = reactive(edicionVacia(new Date()));
  const catalogos = usarCatalogosDelRegistro(edicion);
  const envio = usarEnvio(edicion);
  const acciones = usarReenvioConMotivo(envio, usarAcciones(edicion, envio, ref(false)));
  const { enviando, errores, problema, intentado, pideElIva, confirmacion } = envio;
  const pendientes = computed(() => envio.pendientesCon());
  const erroresLocales = computed(() => erroresDeEdicion(edicion));

  return {
    edicion,
    catalogos,
    enviando,
    errores,
    problema,
    intentado,
    pideElIva,
    confirmacion,
    tipos: envio.tipos,
    pendientes,
    erroresLocales,
    ...acciones,
  };
}
