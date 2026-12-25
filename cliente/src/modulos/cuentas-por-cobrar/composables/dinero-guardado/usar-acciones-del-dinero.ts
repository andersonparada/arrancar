import type { AjusteDeConteo, ConteoDeDinero, SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { usarAjuste } from './usar-ajuste';
import { anulacionDeAjuste, anulacionDeSalida, usarAnulacion } from './usar-anulacion';
import { usarConteo } from './usar-conteo';
import type { usarDineroGuardado } from './usar-dinero-guardado';
import { usarSalida } from './usar-salida';

/** Lo que se hace en «Dinero guardado»; cada acción recarga las listas y deja a la vista la que cambió. */
export function usarAccionesDelDinero(pantalla: ReturnType<typeof usarDineroGuardado>) {
  const alMostrar = (pestana: 'salidas' | 'conteos') => () => {
    if (pantalla.pestanas.value.includes(pestana)) pantalla.pestana.value = pestana;
    return pantalla.alCambiarElDinero();
  };
  const anulacion = usarAnulacion(pantalla.alCambiarElDinero);
  return {
    salida: usarSalida(alMostrar('salidas')),
    conteo: usarConteo(alMostrar('conteos')),
    ajuste: usarAjuste(alMostrar('conteos')),
    anulacion,
    anularSalida: (salida: SalidaDeDinero) => anulacion.pedir(anulacionDeSalida(salida)),
    anularAjuste: (ajuste: AjusteDeConteo, conteo: ConteoDeDinero) =>
      anulacion.pedir(anulacionDeAjuste(ajuste, conteo)),
  };
}

export type AccionesDelDinero = ReturnType<typeof usarAccionesDelDinero>;
