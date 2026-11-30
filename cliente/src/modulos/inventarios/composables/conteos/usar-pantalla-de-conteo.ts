import { watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarConteo } from './usar-conteo';
import { usarLecturaDeConteo } from './usar-lectura-de-conteo';

/**
 * La pantalla de conteo: el conteo con su cierre y anulación, y la lectura de códigos. Cuando se anota una cantidad
 * se limpia la búsqueda, para que la lista vuelva a mostrar todo lo que falta por contar.
 */
export function usarPantallaDeConteo(conteoId: string) {
  const base = usarConteo(conteoId);
  const lectura = usarLecturaDeConteo(base.conteo);
  watch(lectura.ultima, () => (base.busqueda.value = ''));

  return {
    ...base,
    puedeContar: usarSesion().puede('inventarios.conteos.contar'),
    lectura,
    /** Lo que lee la cámara. */
    alLeer: (codigo: string) => lectura.leer(codigo),
    /** Lo que se escribe (o lee un lector de mano) y se confirma con Enter. */
    alEscribir: (texto: string) => lectura.leer(texto, true),
  };
}
