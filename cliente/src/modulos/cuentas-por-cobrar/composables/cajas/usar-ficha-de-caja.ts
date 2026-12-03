import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCajas, type Caja } from '../../servicios/cajas.api';
import { mensajeDeEliminacion } from './edicion-de-caja';

/** La ficha de la caja: sus datos y lo que puede hacer con ella quien la gestiona. */
export function usarFichaDeCaja(cajaId: string) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const { datos: registro, cargando } = usarCarga(
    () => apiCajas.obtener(cajaId),
    null as Caja | null,
    'No se pudo cargar la caja.',
  );
  const editar = () => router.push({ name: 'cuentas-por-cobrar.cajas.editar', params: { cajaId } });

  /** Confirma y elimina; si ya se usó, el aviso del servidor dice qué hacer. */
  async function eliminar(): Promise<void> {
    if (!registro.value) return;
    const mensaje = mensajeDeEliminacion(registro.value.nombre);
    if (!(await avisos.confirmar({ mensaje, textoConfirmar: 'Eliminar', peligroso: true }))) return;
    if (!(await enviar(() => apiCajas.eliminar(cajaId)))) return;
    avisos.exito('Caja eliminada.');
    await router.push({ name: 'cuentas-por-cobrar.cajas' });
  }

  return { registro, cargando, editar, eliminar };
}
