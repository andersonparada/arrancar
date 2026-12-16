import { computed } from 'vue';
import { apiTrabajadores } from '../../servicios/trabajadores.api';
import { condicionVigente, relacionVigente } from './detalles-de-trabajador';
import {
  afiliacionAbierta,
  afiliacionCerrada,
  completarAbierto,
  completarCerrado,
  datosDeAfiliacion,
  datosParaCompletar,
} from './edicion-de-cambios-de-ficha';
import { usarAccionesDeLaRelacion } from './usar-acciones-de-la-relacion';
import { usarCambioConVentana } from './usar-cambio-con-ventana';
import { usarCertificadoDeTrabajo } from './usar-certificado-de-trabajo';
import { usarCargaDeLaFicha } from './usar-carga-de-la-ficha';
import { usarContratoDeLaFicha } from './usar-contrato-de-la-ficha';
import { usarCondicionesDeLaFicha } from './usar-condiciones-de-la-ficha';
import { usarReferenciasDeTrabajadores } from './usar-referencias-de-trabajadores';
import { usarReingreso } from './usar-reingreso';

/** Las dos ventanas pequeñas de la ficha: afiliación al IGSS y completar datos. */
function usarVentanasDeDatos(trabajadorId: string, carga: ReturnType<typeof usarCargaDeLaFicha>) {
  const { ficha, recargar } = carga;
  const afiliacion = usarCambioConVentana(
    afiliacionCerrada,
    (edicion) => apiTrabajadores.cambiarAfiliacion(trabajadorId, datosDeAfiliacion(edicion)),
    { exito: 'Afiliación actualizada.', recargar },
  );
  const completar = usarCambioConVentana(
    completarCerrado,
    (edicion) =>
      apiTrabajadores.completar(
        trabajadorId,
        datosParaCompletar(edicion, ficha.value?.trabajador.afiliadoIgss ?? false),
      ),
    { exito: 'Datos completados.', recargar },
  );
  return {
    afiliacion,
    completar,
    abrirAfiliacion: () => ficha.value && afiliacion.abrir(afiliacionAbierta(ficha.value.trabajador)),
    abrirCompletar: () => ficha.value && completar.abrir(completarAbierto(ficha.value.trabajador)),
  };
}

/** La ficha de una persona con sus relaciones y condiciones, y todas las ventanas que la cambian. */
export function usarFichaDeTrabajador(trabajadorId: string) {
  const referencias = usarReferenciasDeTrabajadores();
  const carga = usarCargaDeLaFicha(trabajadorId);
  const { ficha, vecindad, recargar } = carga;

  return {
    ficha,
    cargando: carga.cargando,
    fallo: carga.fallo,
    referencias,
    nombres: computed(() => referencias.nombres(vecindad.value)),
    vigente: computed(() => (ficha.value ? condicionVigente(ficha.value) : null)),
    relacionVigente: computed(() => (ficha.value ? relacionVigente(ficha.value) : null)),
    ...usarAccionesDeLaRelacion(ficha, recargar),
    ...usarVentanasDeDatos(trabajadorId, carga),
    contrato: usarContratoDeLaFicha(trabajadorId, recargar),
    certificado: usarCertificadoDeTrabajo(),
    condiciones: usarCondicionesDeLaFicha(ficha, referencias, recargar),
    reingreso: usarReingreso(ficha, referencias, recargar),
  };
}
