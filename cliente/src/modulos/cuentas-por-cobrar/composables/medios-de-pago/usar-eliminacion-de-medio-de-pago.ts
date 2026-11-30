import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiMediosDePago, type MedioDePago } from '../../servicios/medios-de-pago.api';

/** Eliminar un medio de pago, después de confirmarlo: solo si no se ha usado; si ya se usó, se inactiva. */
export function usarEliminacionDeMedioDePago(alEliminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(registro: MedioDePago): Promise<void> {
    const mensaje = `¿Eliminar el medio de pago "${registro.nombre}"? Esta acción no se puede deshacer. Si ya se usó, mejor inactívelo.`;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar medio de pago',
      mensaje,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiMediosDePago.eliminar(registro.id)))) return;
    avisos.exito('Medio de pago eliminado.');
    await alEliminar();
  }

  return { eliminar };
}
