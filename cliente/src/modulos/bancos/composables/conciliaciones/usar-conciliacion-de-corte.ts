import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConciliaciones, type Conciliacion } from '../../servicios/conciliaciones.api';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';
import { textoDeConfirmacionDeCorte } from '../cortes/detalles-de-corte';

/**
 * Iniciar la conciliación de un corte de tarjeta: confirma con el resumen del corte y, si sale bien, abre la
 * conciliación para marcar de una vez (sin pasar por la lista).
 */
export function usarConciliacionDeCorte() {
  const avisos = usarAvisos();
  const router = useRouter();
  const { enviando, enviar } = usarFormulario();

  async function conciliar(corte: CorteDeTarjeta): Promise<void> {
    const aceptado = await avisos.confirmar({
      titulo: 'Conciliar corte',
      mensaje: textoDeConfirmacionDeCorte(corte),
      textoConfirmar: 'Conciliar',
    });
    if (!aceptado) return;
    const resultado: { creada?: Conciliacion } = {};
    const datos = { cuentaBancariaId: corte.cuentaBancariaId, corteId: corte.id };
    if (!(await enviar(async () => (resultado.creada = await apiConciliaciones.iniciar(datos))))) return;
    avisos.exito('Conciliación iniciada.');
    const conciliacionId = resultado.creada?.id;
    if (conciliacionId) await router.push({ name: 'bancos.conciliaciones.conciliar', params: { conciliacionId } });
  }

  return { conciliando: enviando, conciliar };
}
