import { computed, ref } from 'vue';
import { apiDocumentos } from '../../servicios/documentos.api';
import { ETIQUETAS_DE_CAUSA_DE_SALIDA_ESPECIAL } from '../compartido/etiquetas';
import {
  avisoDeIvaDeSalidaEspecial,
  datosDeSalidaEspecial,
  erroresDeSalidaEspecial,
  resumenDeSalidaEspecial,
  salidaEspecialNueva,
} from './edicion-de-salida-especial';
import { erroresDeRenglones } from './edicion-de-renglones';
import { usarBaseDeDocumento } from './usar-base-de-documento';

/**
 * El formulario de una salida especial: retiro del dueño, donación o muestra. Pide el soporte, avisa del IVA según la
 * causa y deja anotar la factura FEL de una vez o después, en la ficha.
 */
export function usarFormularioDeSalidaEspecial() {
  const edicion = ref(salidaEspecialNueva());
  const { registrar, renglones, catalogo, ...base } = usarBaseDeDocumento(edicion, 'salida');
  const aviso = computed(() => avisoDeIvaDeSalidaEspecial(edicion.value.causa));
  const nombreDeLaBodega = () =>
    base.opcionesDeBodegas.value.find((opcion) => opcion.valor === edicion.value.bodegaId)?.texto ?? '';

  const resumen = () => {
    const causa = edicion.value.causa ? ETIQUETAS_DE_CAUSA_DE_SALIDA_ESPECIAL[edicion.value.causa] : '';
    return resumenDeSalidaEspecial(edicion.value, nombreDeLaBodega(), causa);
  };

  const guardar = () =>
    registrar({
      errores: () => ({
        ...erroresDeSalidaEspecial(edicion.value),
        ...erroresDeRenglones(edicion.value.renglones, false),
      }),
      resumen,
      titulo: 'Registrar salida especial',
      enviar: () => apiDocumentos.registrarSalidaEspecial(datosDeSalidaEspecial(edicion.value)),
    });

  return { edicion, catalogo, ...base, aviso, renglones, guardar };
}
