import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { AbonoConAdvertencias, Descuento } from '../../servicios/descuentos.api';
import { abonoCerrado, abonoNuevo, type EdicionDeAbono } from './abono-de-descuento';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { usarAnulacionDeAbono } from './usar-anulacion-de-abono';
import { usarListaDeAbonos } from './usar-lista-de-abonos';
import { usarRegistroDeAbono } from './usar-registro-de-abono';

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

/** Después de un cambio: avisa, muestra lo que el servidor advierte y recarga la lista de descuentos y la ventana. */
function usarDespuesDeUnCambio(datos: { recargar: () => Promise<void>; cargar: () => Promise<void> }) {
  const avisos = usarAvisos();
  return async (respuesta: AbonoConAdvertencias | undefined, exito: string): Promise<void> => {
    avisos.exito(exito);
    mostrarAdvertencias(avisos, respuesta?.advertencias);
    await datos.recargar();
    await datos.cargar();
  };
}

/**
 * Los abonos de un descuento: ver los que hay, registrar uno en efectivo y anular uno con su motivo. El servidor decide
 * si procede; después se recarga la lista de descuentos para ver el saldo nuevo.
 */
export function usarAbonos({ nombreDe, recargar }: Contexto) {
  const edicion = ref<EdicionDeAbono>(abonoCerrado());
  const lista = usarListaDeAbonos(edicion);

  const despues = usarDespuesDeUnCambio({ recargar, cargar: lista.cargar });
  const anulacion = usarAnulacionDeAbono({
    edicion,
    alTerminar: (respuesta) => despues(respuesta, 'Abono anulado: el saldo del descuento volvió a subir.'),
  });
  const registro = usarRegistroDeAbono({ edicion, alTerminar: despues });

  async function abrir(descuento: Descuento): Promise<void> {
    registro.formulario.errores.value = {};
    anulacion.cancelar();
    lista.abonos.value = [];
    edicion.value = abonoNuevo(descuento, nombreDe(descuento.trabajadorId) || 'la persona');
    await lista.cargar();
  }

  return {
    ...{ edicion, abonos: lista.abonos, cargando: lista.cargando, registro: registro.formulario, abrir },
    ...{ anulacion: anulacion.formulario, anulando: anulacion.anulando, motivoDeAnulacion: anulacion.motivo },
    ...{ guardar: registro.guardar, anular: anulacion.anular, empezarAnulacion: anulacion.empezar },
    cancelarAnulacion: anulacion.cancelar,
    cerrar: () => (edicion.value = abonoCerrado()),
  };
}
