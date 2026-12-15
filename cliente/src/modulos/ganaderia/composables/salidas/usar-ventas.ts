import { apiVentas } from '../../servicios/ventas.api';
import { usarListaDeSalidas } from './usar-lista-de-salidas';

/** La lista de ventas de ganado; «solo sin documento» se puede pedir también desde Pendientes (`?sinDocumento=1`). */
export const usarVentas = (soloSinDocumento = false) =>
  usarListaDeSalidas({
    permisoVer: 'ganaderia.ventas.ver',
    extras: { sinDocumento: soloSinDocumento },
    listar: (consulta, extras) => apiVentas.listar({ ...consulta, sinDocumento: extras.sinDocumento || undefined }),
    siFalla: 'No se pudieron cargar las ventas de ganado.',
  });
