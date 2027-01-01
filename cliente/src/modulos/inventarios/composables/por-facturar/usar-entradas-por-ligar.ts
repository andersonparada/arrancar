import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPorFacturar } from '../../servicios/por-facturar.api';

/** Los proveedores que tienen algo anotado sin factura; sin permiso de ligar no se pregunta nada. */
export function usarProveedoresPorLigar() {
  const sesion = usarSesion();
  const puede = ['entradas-por-facturar.ligar', 'entradas-por-facturar.ver', 'costos.ver'].every((permiso) =>
    sesion.puede(`inventarios.${permiso}`),
  );
  const { datos } = usarCarga<string[]>(
    async () => (puede ? apiPorFacturar.proveedoresPorLigar() : []),
    [],
    'No se pudo revisar lo anotado sin factura.',
  );
  return datos;
}
