import { ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCostos } from '../../servicios/costos.api';
import { fechaDeHoyEn } from '../activos/fecha-de-hoy';
import { edicionDeMejoraNueva, renglonDeMejoraNuevo } from './edicion-de-mejora';

/**
 * Si la empresa propone la procedencia según la clase. La pregunta exige `costos.crear`; sin él (o si falla) no se
 * propone nada y el usuario la elige.
 */
function usarPreferenciaDeProcedencia(activoId: string) {
  const sesion = usarSesion();
  const proponeProcedencia = ref(false);

  async function traer(): Promise<void> {
    if (!sesion.puede('activos-fijos.costos.crear')) return;
    const propuesta = await apiCostos.proponer(activoId, 'adquisicion').catch(() => null);
    proponeProcedencia.value = propuesta?.procedenciaPropuesta === 'segun_clase';
  }

  return { proponeProcedencia, traer };
}

/** Lo que se escribe en la ventana de la mejora: abrirla vacía y agregar o quitar costos. */
export function usarEdicionDeMejora(activoId: string, errores: Ref<Record<string, string>>) {
  const preferencia = usarPreferenciaDeProcedencia(activoId);
  const { config } = usarSesion();
  const hoy = () => fechaDeHoyEn(config('core.regional.zona_horaria', 'America/Guatemala'));
  const edicion = ref(edicionDeMejoraNueva(hoy()));
  const ventanaAbierta = ref(false);
  let ultimaClave = 1;

  function abrir(): void {
    edicion.value = edicionDeMejoraNueva(hoy());
    errores.value = {};
    ultimaClave = 1;
    ventanaAbierta.value = true;
    void preferencia.traer();
  }

  const agregarRenglon = (): void => {
    edicion.value.renglones.push(renglonDeMejoraNuevo(++ultimaClave));
  };
  const quitarRenglon = (clave: number): void => {
    edicion.value.renglones = edicion.value.renglones.filter((renglon) => renglon.clave !== clave);
  };

  const { proponeProcedencia } = preferencia;
  return { edicion, ventanaAbierta, proponeProcedencia, abrir, agregarRenglon, quitarRenglon };
}
