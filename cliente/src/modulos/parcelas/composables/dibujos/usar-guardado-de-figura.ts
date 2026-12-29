import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDibujos, type NuevoDibujo } from '../../servicios/dibujos.api';
import { apiParcelas, type FichaDeParcela } from '../../servicios/parcelas.api';

/** La parcela de la pantalla y el paso final, igual para un archivo y para una tabla. */
export function usarGuardadoDeFigura(parcelaId: string) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const parcela = usarCarga(
    () => apiParcelas.obtener(parcelaId),
    null as FichaDeParcela | null,
    'No se pudo cargar la parcela.',
  );

  async function guardar(dibujo: NuevoDibujo, alGuardar: () => void): Promise<void> {
    if (!(await enviar(() => apiDibujos.registrar(parcelaId, dibujo)))) return;
    alGuardar();
    avisos.exito('Dibujo guardado. La superficie de la parcela no cambió.');
    void router.push({ name: 'parcelas.parcelas.ficha', params: { parcelaId }, query: { pestana: 'dibujo' } });
  }

  return { parcela: parcela.datos, cargando: parcela.cargando, enviando, guardar };
}
