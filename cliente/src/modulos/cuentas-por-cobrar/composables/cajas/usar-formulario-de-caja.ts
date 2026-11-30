import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCajas, type Caja, type DatosCaja } from '../../servicios/cajas.api';
import { datosDeCaja, edicionDe } from './edicion-de-caja';
import { usarReferenciasDeCaja } from './referencias-de-caja';

const guardarCaja = (id: string | null, datos: DatosCaja) =>
  id ? apiCajas.actualizar(id, datos) : apiCajas.crear(datos);

/** Un 409 (por ejemplo, inactivar con un turno abierto) no es un fallo: se devuelve su mensaje para mostrarlo. */
async function intentarGuardar(id: string | null, datos: DatosCaja): Promise<Caja | string> {
  try {
    return await guardarCaja(id, datos);
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 409) return error.message;
    throw error;
  }
}

/** Trae la caja a editar (o el formulario en blanco); si falla, `fallo` evita que se guarde lo vacío. */
function usarCargaDeCaja(cajaId: string | null) {
  return usarCarga(
    async () => edicionDe(cajaId ? await apiCajas.obtener(cajaId) : undefined),
    edicionDe(),
    'No se pudo cargar la caja.',
  );
}

/** Registrar una caja o editarla en página completa; sin id es nueva. */
export function usarFormularioDeCaja(cajaId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { datos: edicion, cargando, fallo, cargar } = usarCargaDeCaja(cajaId);
  const referencias = usarReferenciasDeCaja(edicion);
  const conflicto = ref('');

  /** @returns La caja guardada, o `null` si el servidor no la aceptó. */
  async function guardar(): Promise<Caja | null> {
    if (fallo.value) return null;
    let guardada: Caja | null = null;
    conflicto.value = '';
    const aceptado = await enviar(async () => {
      const resultado = await intentarGuardar(cajaId, datosDeCaja(edicion.value));
      if (typeof resultado === 'string') conflicto.value = resultado;
      else guardada = resultado;
    });
    if (aceptado && guardada) avisos.exito(cajaId ? 'Caja actualizada.' : 'Caja registrada.');
    return guardada;
  }

  return { edicion, cargando, fallo, recargar: cargar, enviando, errores, referencias, conflicto, guardar };
}
