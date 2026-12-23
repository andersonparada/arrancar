import { watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiInicio } from '../servicios/inicio.api';
import { fechaPropuesta, type FormularioDeInicio } from './edicion-de-inicio';

/**
 * Propone la fecha de un inicio nuevo y la cambia con el caso mientras el usuario no haya escrito otra. Si la carga
 * inicial no se puede leer, se propone el día 1 del mes.
 */
export function usarFechaPropuesta(formulario: Ref<FormularioDeInicio>) {
  const sesion = usarSesion();
  let fechaDeLaCarga: string | null = null;
  let propuesta: string | null = null;

  function aplicar(): void {
    if (formulario.value.fecha !== '' && formulario.value.fecha !== propuesta) return;
    propuesta = fechaPropuesta(formulario.value.caso, fechaDeLaCarga, new Date());
    formulario.value.fecha = propuesta;
  }

  watch(
    () => formulario.value.caso,
    () => {
      if (propuesta !== null) aplicar();
    },
  );

  return async function proponer(): Promise<void> {
    const empresaId = sesion.empresa?.id;
    if (empresaId) fechaDeLaCarga = await apiInicio.fechaDeLaCarga(empresaId).catch(() => null);
    aplicar();
  };
}
