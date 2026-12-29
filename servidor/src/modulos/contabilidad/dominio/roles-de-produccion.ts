import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type DefinicionDeRol } from './definicion-de-rol.js';

const PRODUCCION = ['produccion'];

/** Los roles de Producción (`PRODUCCION.md` §10.1); la variación lleva lo que cambia de costo en lo ya consumido. */
export const ROLES_DE_PRODUCCION = {
  // La llave es obligatoria para que la mano de obra y los demás gastos no terminen juntos sin que nadie lo decida.
  costos_pasados_a_produccion: rol('Costos pasados a producción', PRODUCCION, {
    llave: 'Clase de costo',
    llaveObligatoria: true,
    sinIngresos: true,
    ingresosPorRubro: true,
    soloRubros: ['costo_de_produccion', 'gastos_de_administracion', 'gastos_de_venta'],
  }),
  variacion_de_produccion: rol('Variación de producción', PRODUCCION, {
    sinIngresos: true,
    soloRubros: ['costo_de_produccion', 'costo_de_ventas'],
  }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;
