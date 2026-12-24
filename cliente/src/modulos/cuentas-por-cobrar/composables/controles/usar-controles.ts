import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiControles } from '../../servicios/controles.api';
import { edicionDe, solicitudDeControles, type EdicionDeControles } from './edicion-de-controles';

const VACIA: EdicionDeControles = {
  topeDeDescuentoSinPermiso: '',
  topeMaximoDeDescuento: '',
  topeDeGasto: '',
  minutosDeBloqueo: '',
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '',
};

/** Ver y guardar los controles de ventas y caja de la empresa. */
export function usarControles() {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const motivo = ref('');
  const {
    datos: edicion,
    cargando,
    fallo,
    cargar,
  } = usarCarga(async () => edicionDe(await apiControles.obtener()), VACIA, 'No se pudieron cargar los controles.');

  async function guardar(): Promise<void> {
    const bien = await enviar(async () => {
      edicion.value = edicionDe(await apiControles.guardar(solicitudDeControles(edicion.value, motivo.value)));
    });
    if (!bien) return;
    motivo.value = '';
    avisos.exito('Controles guardados.');
  }

  return { edicion, cargando, fallo, cargar, enviando, errores, guardar, motivo };
}
