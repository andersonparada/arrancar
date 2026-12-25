import { apiTrabajadores } from '../../servicios/trabajadores.api';
import {
  antiguedadAbierta,
  antiguedadCerrada,
  datosDeAntiguedad,
  datosDePapeles,
  papelCerrado,
  papelDeLaCondicion,
  papelDeLaRelacion,
  type EdicionDePapel,
} from './edicion-de-contrato';
import { usarCambioConVentana } from './usar-cambio-con-ventana';
import { usarCorreccionDeInicio } from './usar-correccion-de-inicio';

/** Anota el papel según su clase: el de una condición va a la condición; los demás, a la relación. */
function guardarPapel(trabajadorId: string, edicion: EdicionDePapel): Promise<unknown> {
  if (edicion.clase === 'condicion') {
    return apiTrabajadores.registrarEnvioDeCondicion(edicion.id, datosDePapeles(edicion).fechaDeEnvioADgt);
  }
  return apiTrabajadores.registrarPapeles(trabajadorId, edicion.id, datosDePapeles(edicion));
}

/**
 * El contrato en la ficha: corregir la antigüedad (con motivo), anotar el envío a la DGT o la constancia verbal de la
 * relación y el envío de la modificación de una condición. El servidor valida; aquí solo se arman las ventanas.
 */
export function usarContratoDeLaFicha(trabajadorId: string, recargar: () => Promise<void>) {
  const antiguedad = usarCambioConVentana(
    antiguedadCerrada,
    (edicion) => apiTrabajadores.corregirAntiguedad(trabajadorId, edicion.relacionId, datosDeAntiguedad(edicion)),
    { exito: 'Antigüedad corregida.', recargar },
  );
  const papel = usarCambioConVentana(papelCerrado, (edicion) => guardarPapel(trabajadorId, edicion), {
    exito: 'Papel del contrato anotado.',
    recargar,
  });
  const inicio = usarCorreccionDeInicio(trabajadorId, recargar);
  return {
    antiguedad,
    inicio,
    papel,
    abrirAntiguedad: (relacion: Parameters<typeof antiguedadAbierta>[0]) =>
      antiguedad.abrir(antiguedadAbierta(relacion)),
    abrirPapelDeRelacion: (relacion: Parameters<typeof papelDeLaRelacion>[0]) =>
      papel.abrir(papelDeLaRelacion(relacion)),
    abrirPapelDeCondicion: (condicion: Parameters<typeof papelDeLaCondicion>[0]) =>
      papel.abrir(papelDeLaCondicion(condicion)),
  };
}
