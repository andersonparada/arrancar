import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConceptosDeCaja, type ConceptoDeCaja } from '../../servicios/conceptos-de-caja.api';

/** Eliminar un concepto de caja, después de confirmarlo: solo si no se ha usado; si ya se usó, se inactiva. */
export function usarEliminacionDeConceptoDeCaja(alEliminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(registro: ConceptoDeCaja): Promise<void> {
    const mensaje = `¿Eliminar el concepto de caja "${registro.nombre}"? Esta acción no se puede deshacer. Si ya se usó, mejor inactívelo.`;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar concepto de caja',
      mensaje,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiConceptosDeCaja.eliminar(registro.id)))) return;
    avisos.exito('Concepto de caja eliminado.');
    await alEliminar();
  }

  return { eliminar };
}
