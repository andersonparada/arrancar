import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLocalidades, type DatosLocalidad, type Localidad } from '../../servicios/localidades.api';
import { datosDeLocalidad, edicionDe } from './edicion-de-localidad';
import { usarReferenciasDeLocalidad } from './referencias-de-localidad';
import { usarCodigoDeLocalidad } from './usar-codigo-de-localidad';

/** Un 409 (código, nombre o establecimiento repetido) no es un fallo: se devuelve su mensaje para mostrarlo. */
async function intentarGuardar(guardar: () => Promise<Localidad>): Promise<Localidad | string> {
  try {
    return await guardar();
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 409) return error.message;
    throw error;
  }
}

/** Actualizar la que ya existe o crear la nueva cuidando que su código no se repita. */
const guardadoDe =
  (id: string | null, datos: DatosLocalidad, crear: (datos: DatosLocalidad) => Promise<Localidad>) => () =>
    id ? apiLocalidades.actualizar(id, datos) : crear(datos);

/** La localidad que se edita; una nueva llega con el código ya propuesto. */
const cargarEdicion = (localidadId: string | null, proponer: () => Promise<string>) => async () =>
  localidadId ? edicionDe(await apiLocalidades.obtener(localidadId)) : { ...edicionDe(), codigo: await proponer() };

/** Registrar una localidad o editarla en página completa; sin id es nueva. */
export function usarFormularioDeLocalidad(localidadId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const codigo = usarCodigoDeLocalidad();
  const { datos: edicion, cargando } = usarCarga(
    cargarEdicion(localidadId, codigo.proponer),
    edicionDe(),
    'No se pudo cargar la localidad.',
  );
  const referencias = usarReferenciasDeLocalidad(edicion);
  const conflicto = ref('');

  /** @returns La localidad guardada, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Localidad | null> {
    let guardado: Localidad | null = null;
    conflicto.value = '';
    const aceptado = await enviar(async () => {
      const datos = datosDeLocalidad(edicion.value);
      const resultado = await intentarGuardar(guardadoDe(localidadId, datos, codigo.crear));
      if (typeof resultado === 'string') conflicto.value = resultado;
      else guardado = resultado;
    });
    if (aceptado && guardado) avisos.exito(localidadId ? 'Localidad actualizada.' : 'Localidad registrada.');
    return guardado;
  }

  return { edicion, cargando, enviando, errores, referencias, conflicto, guardar };
}
