import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos, type DatosPresupuesto, type Presupuesto } from '../../servicios/presupuestos.api';
import { datosDePresupuesto, edicionDeDatos } from './edicion-de-datos';

const guardarPresupuesto = (id: string | null, datos: DatosPresupuesto) =>
  id ? apiPresupuestos.actualizar(id, datos) : apiPresupuestos.crear(datos);

/** Registrar un presupuesto o editar sus datos; sin id es nuevo. */
export function usarFormularioDePresupuesto(presupuestoId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { datos: edicion, cargando } = usarCarga(
    async () => edicionDeDatos(presupuestoId ? await apiPresupuestos.obtener(presupuestoId) : undefined),
    edicionDeDatos(),
    'No se pudo cargar el presupuesto.',
  );

  /** @returns El presupuesto guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Presupuesto | null> {
    let guardado: Presupuesto | null = null;
    const aceptado = await enviar(async () => {
      guardado = await guardarPresupuesto(presupuestoId, datosDePresupuesto(edicion.value));
    });
    if (aceptado) avisos.exito(presupuestoId ? 'Presupuesto actualizado.' : 'Listo: ahora anote lo que espera.');
    return guardado;
  }

  return { edicion, cargando, enviando, errores, guardar };
}
