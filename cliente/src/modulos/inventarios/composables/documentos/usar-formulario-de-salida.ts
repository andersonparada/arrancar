import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { fechaDeHoy } from '../compartido/fechas';
import { ref, toRef, watch, type Ref } from 'vue';
import { apiDocumentos } from '../../servicios/documentos.api';
import { datosDeSalida, erroresDeSalida, salidaNueva, type EdicionDeSalida } from './edicion-de-documento';
import { erroresDeRenglones, type EdicionDeRenglon } from './edicion-de-renglones';
import { llevaConceptoDeGasto } from './destinos-de-salida';
import { departamentoVigente } from './opciones-de-documento';
import { usarBaseDeDocumento } from './usar-base-de-documento';
import { usarDestinosDeSalida } from './usar-referencias-de-documento';

/** Los destinos de la salida; al cambiar de localidad se quita un departamento que no sea de la nueva, y al cambiar de destino, el activo. */
function usarDestinosSincronizados(edicion: Ref<EdicionDeSalida>) {
  const destinos = usarDestinosDeSalida(toRef(() => edicion.value.localidadId));
  watch(
    () => edicion.value.localidadId,
    () => {
      edicion.value.departamentoId = departamentoVigente(destinos.departamentos.value, edicion.value.departamentoId);
    },
  );
  watch(
    () => edicion.value.destino,
    () => (edicion.value.activoFijoId = null),
  );
  return destinos;
}

/** Pone el concepto que propone el artículo, solo en un destino con concepto de gasto y si el usuario no eligió ya uno. */
function proponerConcepto(edicion: EdicionDeSalida, propuesto: string | null | undefined): void {
  if (llevaConceptoDeGasto(edicion.destino) && propuesto && !edicion.conceptoDeGastoId) {
    edicion.conceptoDeGastoId = propuesto;
  }
}

/** `inventarios.salidas.exigir_uso_de_la_obra`: si la salida a obra debe decir qué sale (U-6). */
const exigeUsoDeLaObra = (): boolean => usarSesion().config<boolean>('inventarios.salidas.exigir_uso_de_la_obra', true);

const erroresDelFormulario = (edicion: EdicionDeSalida, exigirUso: boolean): Record<string, string> => ({
  ...erroresDeSalida(edicion, exigirUso),
  ...erroresDeRenglones(edicion.renglones, false),
});

/** El formulario de una salida por consumo: destino con su concepto de gasto, renglones y confirmación con resumen. */
export function usarFormularioDeSalida() {
  const exigirUso = exigeUsoDeLaObra();
  const edicion = ref(salidaNueva(fechaDeHoy(), usarSesion().moduloActivo('libro-de-compras'), exigirUso));
  const { registrar, resumen, renglones, catalogo, ...base } = usarBaseDeDocumento(edicion, 'salida');

  const destinos = usarDestinosSincronizados(edicion);

  /** El artículo propone su concepto de gasto, salvo que el usuario ya haya elegido uno. */
  async function elegirArticulo(renglon: EdicionDeRenglon): Promise<void> {
    await renglones.alElegirArticulo(renglon);
    proponerConcepto(edicion.value, catalogo.articuloDe(renglon.articuloId)?.conceptoDeGastoId);
  }

  const guardar = () =>
    registrar({
      errores: () => erroresDelFormulario(edicion.value, exigirUso),
      resumen,
      titulo: 'Registrar salida',
      enviar: () => apiDocumentos.registrarSalida(datosDeSalida(edicion.value)),
    });

  return {
    edicion,
    catalogo,
    ...base,
    destinos,
    renglones: { ...renglones, alElegirArticulo: elegirArticulo },
    guardar,
  };
}
