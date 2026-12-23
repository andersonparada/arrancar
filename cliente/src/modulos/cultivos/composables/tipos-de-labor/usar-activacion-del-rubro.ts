import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';

async function activar({ id, nombre, orden }: Rubro, recargarRubros: () => Promise<void>): Promise<void> {
  const avisos = usarAvisos();
  try {
    await apiRubros.actualizar(id, { nombre, orden, activo: true });
    avisos.exito(`Rubro «${nombre}» activado.`);
    await recargarRubros();
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo activar el rubro. Actívelo en Rubros.');
  }
}

/** Al activar una labor con su rubro inactivo, ofrece activar también el rubro, o dice a quién pedírselo. */
export function usarActivacionDelRubro(recargarRubros: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();

  return async function ofrecer(rubro: Rubro | null): Promise<void> {
    if (!rubro) return;
    if (!sesion.puede('cultivos.rubros.editar')) {
      avisos.info(
        `Pida que activen el rubro «${rubro.nombre}» en Rubros; mientras tanto esta labor no se podrá registrar.`,
      );
      return;
    }
    const aceptado = await avisos.confirmar({
      titulo: 'Activar el rubro',
      mensaje: `El rubro «${rubro.nombre}» de esta labor está inactivo. Sin activar el rubro no se podrán registrar labores de este tipo. ¿Activarlo también?`,
      textoConfirmar: 'Activar rubro',
    });
    if (aceptado) await activar(rubro, recargarRubros);
  };
}
