import { watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarLecturaDeInventario } from './usar-lectura-de-inventario';
import { usarInventario } from './usar-inventario';
import { usarLocalidadesDeInventario } from './usar-localidades-de-inventario';
import { usarPropuestasDeInventario } from './usar-propuestas-de-inventario';

/**
 * La pantalla de un inventario: el inventario con su cierre y anulación, la lectura de códigos y lo que propone al
 * cerrarse. Cuando se anota algo se limpia la búsqueda, para que la lista vuelva a mostrar lo que falta por contar.
 */
export function usarPantallaDeInventario(inventarioId: string) {
  const base = usarInventario(inventarioId);
  const lectura = usarLecturaDeInventario(base.inventario);
  watch(lectura.ultima, () => (base.busqueda.value = ''));

  return {
    ...base,
    lectura,
    propuestas: usarPropuestasDeInventario(base.inventario, base.recargar),
    localidades: usarLocalidadesDeInventario(),
    puedeContar: usarSesion().puede('activos-fijos.inventarios.contar'),
    /** Lo que lee la cámara. */
    alLeer: (codigo: string) => lectura.leer(codigo),
    /** Lo que se escribe (o lee un lector de mano) y se confirma con Enter. */
    alEscribir: (texto: string) => lectura.leer(texto, true),
  };
}
