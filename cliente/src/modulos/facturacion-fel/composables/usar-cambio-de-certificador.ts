import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConexiones, type Conexion, type SituacionDelCambio } from '../servicios/conexiones.api';
import type { ModoDeCambio } from './edicion-de-conexion';
import { revisarElAvisoDeFacturas } from './usar-aviso-de-facturas';

const HECHO: Record<ModoDeCambio, string> = {
  cambiar_certificador: 'Listo: las formas de venta ya certifican con la conexión nueva.',
  volver_al_portal: 'Listo: factura en el portal de la SAT y regístrelo con «Venta con factura».',
};

interface Estado {
  conexion: Ref<Conexion | null>;
  modo: Ref<ModoDeCambio>;
  situacion: Ref<SituacionDelCambio | null>;
  nuevaId: Ref<string | null>;
}

/** Lee lo que pasaría; si no se puede, cierra y dice por qué. */
async function leerLaSituacion({ conexion, situacion }: Estado): Promise<void> {
  try {
    situacion.value = await apiConexiones.situacionDelCambio(conexion.value!.id);
  } catch (error) {
    conexion.value = null;
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudo revisar la conexión.');
  }
}

const hacerElCambio = ({ conexion, modo, nuevaId }: Estado): Promise<void> =>
  modo.value === 'volver_al_portal'
    ? apiConexiones.volverAlPortal(conexion.value!.id)
    : apiConexiones.reemplazar(conexion.value!.id, nuevaId.value!);

/** Cambiar de certificador o dejarlo: primero se lee qué pasaría y luego se confirma. */
export function usarCambioDeCertificador(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const estado: Estado = {
    conexion: ref(null),
    modo: ref('cambiar_certificador'),
    situacion: ref(null),
    nuevaId: ref(null),
  };
  const { enviando, errores, enviar } = usarFormulario();
  const cerrar = () => void (estado.conexion.value = null);

  async function abrir(una: Conexion, como: ModoDeCambio): Promise<void> {
    [estado.conexion.value, estado.modo.value] = [una, como];
    [estado.situacion.value, estado.nuevaId.value, errores.value] = [null, null, {}];
    await leerLaSituacion(estado);
  }

  async function confirmar(): Promise<void> {
    if (!(await enviar(() => hacerElCambio(estado)))) return;
    cerrar();
    avisos.exito(HECHO[estado.modo.value]);
    revisarElAvisoDeFacturas();
    await alCambiar();
  }

  return { ...estado, enviando, errores, abrir, confirmar, cerrar };
}
