import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiControles, type ControlesGuardados, type SolicitudDeControles } from '../../servicios/controles.api';
import {
  autorizacionVacia,
  edicionDe,
  PIDE_SEGUNDA_PERSONA,
  solicitudDeControles,
  topesQueSuben,
  type AutorizacionDeTope,
  type EdicionDeControles,
} from './edicion-de-controles';

const VACIA: EdicionDeControles = {
  topeDeDescuentoSinPermiso: '',
  topeMaximoDeDescuento: '',
  topeDeGasto: '',
  topeDeCobroDirecto: '',
  minutosDeBloqueo: '',
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '',
  montoDeDevolucionSinAutorizacion: '',
  diasParaAceptarDevoluciones: '',
};

const AUTOAPROBADO =
  'Controles guardados. El tope subió sin otra persona porque nadie más tiene el permiso: quedó marcado como autoaprobado.';

/** Envía los controles; si el servidor pide a otra persona, deja la pantalla lista. La contraseña nunca se conserva. */
async function enviarControles(solicitud: SolicitudDeControles, autorizacion: AutorizacionDeTope) {
  try {
    return await apiControles.guardar(solicitud);
  } catch (error) {
    if (error instanceof ErrorApi && PIDE_SEGUNDA_PERSONA.includes(error.codigo)) autorizacion.pedida = true;
    throw error;
  } finally {
    autorizacion.contrasena = '';
  }
}

/** Trae los controles y recuerda lo guardado, para saber qué topes se están subiendo. */
function usarControlesGuardados() {
  const guardados = ref<EdicionDeControles>(VACIA);
  const recordar = (controles: ControlesGuardados): EdicionDeControles => {
    const { autoaprobado: _autoaprobado, ...datos } = controles;
    guardados.value = edicionDe(datos);
    return edicionDe(datos);
  };
  const carga = usarCarga(
    async () => recordar(await apiControles.obtener()),
    VACIA,
    'No se pudieron cargar los controles.',
  );
  return { ...carga, guardados, recordar };
}

/** Ver y guardar los controles de ventas y caja de la empresa. */
export function usarControles() {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const motivo = ref('');
  const autorizacion = reactive(autorizacionVacia());
  const { datos: edicion, cargando, fallo, cargar, guardados, recordar } = usarControlesGuardados();
  const topes = computed(() => topesQueSuben(guardados.value, edicion.value));

  async function guardar(): Promise<void> {
    let autoaprobado = false;
    const bien = await enviar(async () => {
      const solicitud = solicitudDeControles(edicion.value, motivo.value, autorizacion);
      const respuesta = await enviarControles(solicitud, autorizacion);
      autoaprobado = !!respuesta.autoaprobado;
      edicion.value = recordar(respuesta);
    });
    if (!bien) return;
    motivo.value = '';
    Object.assign(autorizacion, autorizacionVacia());
    avisos.exito(autoaprobado ? AUTOAPROBADO : 'Controles guardados.');
  }

  return { edicion, cargando, fallo, cargar, enviando, errores, guardar, motivo, autorizacion, topes };
}
