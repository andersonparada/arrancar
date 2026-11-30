import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiContratos, type FichaDeContrato } from '../../servicios/contratos.api';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';
import { resumenDeEliminacion } from './mensajes-de-contrato';

/** Lo que se le pide al operador para terminar o anular: la ventana abierta, la fecha (solo al terminar) y el motivo. */
export interface CierreEnCurso {
  abierta: boolean;
  fecha: string;
  motivo: string;
}

const cierreVacio = (): CierreEnCurso => ({ abierta: false, fecha: hoyEnIso(), motivo: '' });

/** Una ventana de motivo (terminar o anular): abrirla, enviarla y volver a leer la ficha. */
function usarVentanaDeMotivo(
  accion: (cierre: CierreEnCurso) => Promise<unknown>,
  exito: string,
  recargar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const cierre = ref<CierreEnCurso>(cierreVacio());

  function abrir(): void {
    cierre.value = { ...cierreVacio(), abierta: true };
    errores.value = {};
  }

  async function confirmar(): Promise<void> {
    if (!(await enviar(() => accion(cierre.value)))) return;
    avisos.exito(exito);
    cierre.value = cierreVacio();
    await recargar();
  }

  return { cierre, enviando, errores, abrir, confirmar };
}

/** Eliminar un contrato vigente cargado por error: pide confirmar con lo que va a pasar. */
function usarEliminacionDeContrato(registro: Ref<FichaDeContrato | null>) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  return async function eliminar(): Promise<void> {
    if (!registro.value) return;
    const { id } = registro.value;
    const mensaje = resumenDeEliminacion(registro.value);
    if (!(await avisos.confirmar({ mensaje, textoConfirmar: 'Eliminar', peligroso: true }))) return;
    if (!(await enviar(() => apiContratos.eliminar(id)))) return;
    avisos.exito('Contrato eliminado.');
    await router.push({ name: 'parcelas.contratos' });
  };
}

/** Terminar, anular y eliminar el contrato de la ficha; tras terminar o anular se vuelve a leer. */
export function usarCierreDeContrato(registro: Ref<FichaDeContrato | null>, recargar: () => Promise<void>) {
  const id = () => registro.value?.id ?? '';
  return {
    terminacion: usarVentanaDeMotivo(
      ({ fecha, motivo }) => apiContratos.terminar(id(), { fecha, motivo }),
      'Contrato terminado.',
      recargar,
    ),
    anulacion: usarVentanaDeMotivo(({ motivo }) => apiContratos.anular(id(), motivo), 'Contrato anulado.', recargar),
    eliminar: usarEliminacionDeContrato(registro),
  };
}
