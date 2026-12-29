import type { DefinicionPermiso, PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

export const PERMISOS_DE_FACTURACION_FEL: readonly DefinicionPermiso[] = [
  {
    clave: 'facturacion-fel.conexiones.ver',
    descripcion: 'Ver las conexiones con certificadores de facturas',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.conexiones.crear',
    descripcion: 'Crear conexiones con un certificador',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.conexiones.editar',
    descripcion: 'Cambiar el nombre o el contrato de una conexión',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.conexiones.cambiar-credenciales',
    descripcion: 'Escribir las credenciales del certificador (pide su contraseña)',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.conexiones.activar',
    descripcion: 'Activar, retirar y cerrar conexiones',
    enPreparacion: true,
  },
  {
    clave: 'facturacion-fel.conexiones.probar',
    descripcion: 'Probar la conexión con el certificador',
    enPreparacion: true,
  },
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
  // Soporte marca la práctica y prueba la conexión; las credenciales y lo que sale en las facturas son de la empresa.
  configura: { 'facturacion-fel.practica': ['marcar'], 'facturacion-fel.conexiones': ['probar'] },
  soloEmpresa: {
    'facturacion-fel.datos-del-emisor': ['editar'],
    'facturacion-fel.conexiones': ['crear', 'editar', 'cambiar-credenciales', 'activar'],
  },
};
