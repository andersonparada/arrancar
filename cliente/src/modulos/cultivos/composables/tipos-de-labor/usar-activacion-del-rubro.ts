import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';

/** Al activar una labor con su rubro inactivo, ofrece activar también el rubro. */
export function usarActivacionDelRubro(recargarRubros: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();

  async function activar({ id, nombre, orden }: Rubro): Promise<void> {
    try {
      await apiRubros.actualizar(id, { nombre, orden, activo: true });
      avisos.exito(`Rubro «${nombre}» activado.`);
      await recargarRubros();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo activar el rubro. Actívelo en Rubros.');
    }
  }

  return async function ofrecer(rubro: Rubro | null): Promise<void> {
    if (!rubro || !sesion.puede('cultivos.rubros.editar')) return;
    const aceptado = await avisos.confirmar({
      titulo: 'Activar el rubro',
      mensaje: `El rubro «${rubro.nombre}» de esta labor está inactivo y no sale al anotar costos. ¿Activarlo también?`,
      textoConfirmar: 'Activar rubro',
    });
    if (aceptado) await activar(rubro);
  };
}
