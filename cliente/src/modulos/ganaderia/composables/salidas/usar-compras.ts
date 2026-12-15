import { apiCompras } from '../../servicios/compras.api';
import { usarListaDeSalidas } from './usar-lista-de-salidas';

/** La lista de compras de ganado, con sus filtros. */
export const usarCompras = () =>
  usarListaDeSalidas({
    permisoVer: 'ganaderia.compras.ver',
    extras: {},
    listar: (consulta) => apiCompras.listar(consulta),
    siFalla: 'No se pudieron cargar las compras de ganado.',
  });
