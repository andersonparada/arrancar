import type { DefinicionPermiso, PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

export const PERMISOS_DE_FACTURACION_FEL: readonly DefinicionPermiso[] = [
  {
    clave: 'facturacion-fel.datos-del-emisor.ver',
    descripcion: 'Ver los datos del emisor y las resoluciones de la SAT',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.datos-del-emisor.editar',
    descripcion: 'Cambiar el correo de copia y registrar o cerrar resoluciones de la SAT',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.practica.marcar',
    descripcion: 'Marcar una empresa como de práctica',
    soloSuperacceso: true,
    enPreparacion: true,
  },
];

/** Qué puede escribir soporte en este módulo; lo demás le toca a la empresa. */
export const PERMISOS_DE_SOPORTE_DE_FACTURACION_FEL: PermisosDeSoporte = {
  // La marca de práctica es solo de soporte; lo que sale en las facturas lo escribe la empresa.
  configura: { 'facturacion-fel.practica': ['marcar'] },
  soloEmpresa: { 'facturacion-fel.datos-del-emisor': ['editar'] },
};
