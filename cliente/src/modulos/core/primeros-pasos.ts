/**
 * Pasos de la guía «Primeros pasos» que aporta el core: roles, usuarios y el paso informativo «Sus módulos y ajustes».
 * Orden: ver `docs/modulos/diseno-ayuda.md` §4 (datos 100, fiscales 200, fecha 300, roles 400,
 * localidades 450 (entre roles y usuarios), usuarios 500, módulos 700).
 */
import type { PasoDeGuia } from './tipos';

export const PRIMEROS_PASOS_CORE: PasoDeGuia[] = [
  {
    clave: 'core.roles',
    clavesDelServidor: ['core.roles'],
    grupo: 'configurar-empresa',
    orden: 400,
    tipo: 'si-aplica',
    titulo: 'Roles: qué puede hacer cada puesto',
    porQue:
      'Un rol es un puesto de trabajo (por ejemplo Contador, Cajero, Encargado) con lo que ese puesto puede ver y hacer. Cree los roles una vez y asígnelos a las personas. Si trabaja solo, puede omitir este paso.',
    ruta: '/roles',
    destino: 'Roles',
    permisos: ['roles.ver', 'roles.crear'],
  },
  {
    clave: 'core.usuarios',
    clavesDelServidor: ['core.usuarios'],
    grupo: 'configurar-empresa',
    orden: 500,
    tipo: 'si-aplica',
    titulo: 'Usuarios: dé acceso a su equipo',
    porQue:
      'Cada persona entra con su propio usuario y contraseña, y hace lo que sus roles le permiten. Si trabaja solo, puede omitir este paso.',
    ruta: '/usuarios',
    destino: 'Usuarios',
    permisos: ['usuarios.ver', 'usuarios.crear'],
  },
  {
    clave: 'core.modulos-y-ajustes',
    grupo: 'configurar-empresa',
    orden: 700,
    tipo: 'informativo',
    titulo: 'Sus módulos y ajustes',
    porQue: '¿Necesita otro módulo o cambiar un ajuste (formato de fecha, tarifas, etc.)?',
    muestra: 'modulos-y-soporte',
  },
];
