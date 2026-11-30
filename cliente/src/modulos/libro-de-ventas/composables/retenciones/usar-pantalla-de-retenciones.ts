import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarClientesDeVentas } from '../comunes/usar-clientes-de-ventas';
import { cantidadDeFiltrosDeRetenciones } from './datos-de-retenciones';
import { usarAccionesDeRetencion } from './usar-acciones-de-retencion';
import { usarInformarRetencion } from './usar-informar-retencion';
import { usarListaDeRetenciones } from './usar-lista-de-retenciones';
import { usarRegistroDeConstancia } from './usar-registro-de-constancia';

/**
 * Todo lo que arma la pantalla de retenciones: la lista con su selección, los clientes para poner nombre y filtrar,
 * y las tres ventanas (ajustar o anular, informar, registrar constancia), que al terminar vuelven a pedir la lista.
 */
export function usarPantallaDeRetenciones() {
  const lista = usarListaDeRetenciones();
  const clientes = usarClientesDeVentas();
  return {
    lista,
    clientes: clientes.clientes,
    nombreDe: clientes.nombreDe,
    acciones: usarAccionesDeRetencion(lista.recargar),
    informar: usarInformarRetencion(lista.recargar),
    constancia: usarRegistroDeConstancia(lista.recargar),
    puedeMarcar: usarSesion().puede('libro-de-ventas.retenciones.constancias'),
    conFiltros: () => cantidadDeFiltrosDeRetenciones(lista.filtros) > 0,
  };
}
