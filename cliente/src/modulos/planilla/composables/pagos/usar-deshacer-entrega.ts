import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { mostrarAdvertencias } from '../descuentos/avisos-de-descuentos';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { deshacerCerrado, problemasDeDeshacer, type EntregaMarcada } from './deshacer-entrega';

/** Deshacer una entrega marcada por error: pide el motivo, muestra los avisos y refresca la pantalla. */
export function usarDeshacerEntrega(opciones: {
  enviar: (clave: string, motivo: string) => Promise<{ advertencias?: AvisoDePago[] }>;
  alTerminar: () => Promise<void>;
}) {
  const avisos = usarAvisos();
  const accion = usarAccionConVentana({
    cerrada: deshacerCerrado,
    validar: problemasDeDeshacer,
    enviar: ({ clave, motivo }) => opciones.enviar(clave, motivo.trim()),
    exito: () => 'Entrega deshecha: el dinero quedó pendiente de entregar.',
    alTerminar: async ({ advertencias }) => {
      mostrarAdvertencias(avisos, advertencias);
      await opciones.alTerminar();
    },
  });
  return {
    ...accion,
    abrir: (entrega: EntregaMarcada) => accion.abrir({ ...deshacerCerrado(), ...entrega, abierta: true }),
  };
}
