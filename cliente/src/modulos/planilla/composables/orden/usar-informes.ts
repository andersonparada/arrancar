import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiInformes, type AsuntoDeInforme, type Informe } from '../../servicios/informes.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { datosDeInforme, erroresDeInforme, informeVacio, type EdicionDeInforme } from './edicion-de-informe';

export interface InformePrevio {
  planillaId?: string | null;
  asunto?: AsuntoDeInforme | null;
}

interface Ventana {
  descuentoId: string;
  edicion: EdicionDeInforme;
}

/** La ventana de un informe nuevo. */
function usarInformeNuevo(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const ventana = ref<Ventana | null>(null);

  const abrir = (descuentoId: string, previo: InformePrevio = {}) => {
    errores.value = {};
    ventana.value = { descuentoId, edicion: informeVacio(fechaDeHoy(), previo) };
  };

  async function guardar(): Promise<void> {
    const actual = ventana.value;
    if (!actual || enviando.value) return;
    errores.value = erroresDeInforme(actual.edicion, fechaDeHoy());
    if (Object.keys(errores.value).length) return;
    let creado: Informe | undefined;
    const registrar = async () =>
      (creado = await apiInformes.registrar(actual.descuentoId, datosDeInforme(actual.edicion)));
    if (!(await enviar(registrar))) return;
    avisos.exito(creado!.avisos[0]?.detalle ?? 'Informe anotado.');
    ventana.value = null;
    await alCambiar();
  }

  const cerrar = () => (ventana.value = null);
  return { ventana, errores, enviando, abrir, cerrar, guardar };
}

/** Anotar un informe, completar su acuse o anular el que se escribió por error. */
export function usarInformes(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar, enviando } = usarFormulario();

  async function cambiar(accion: () => Promise<unknown>, hecho: string): Promise<void> {
    if (enviando.value || !(await enviar(accion))) return;
    avisos.exito(hecho);
    await alCambiar();
  }

  return {
    nuevo: usarInformeNuevo(alCambiar),
    anotarAcuse: (id: string, acuse: string) => cambiar(() => apiInformes.anotarAcuse(id, acuse), 'Acuse anotado.'),
    anular: (id: string, motivo: string) => cambiar(() => apiInformes.anular(id, motivo), 'Informe anulado.'),
  };
}
