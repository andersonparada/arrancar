/**
 * Nombres de las ventanas, menús y títulos del núcleo. Las rutas, el menú y las
 * páginas los toman de aquí: un cambio de nombre se hace en un solo lugar.
 */

export const SECCIONES_DEL_MENU = {
  operacion: 'Operación',
  administracion: 'Administración',
  reportes: 'Reportes',
} as const;

export const GRUPOS_CORE = {
  cuenta: 'Cuenta',
  soporte: 'Soporte',
} as const;

/** Cómo se llaman en la pantalla de Configuración las variables que no son de un módulo (core, correo). */
export const NOMBRE_CONFIGURACION_GENERAL = 'General';

/** Subtítulos de los grupos de variables (`<modulo>.<grupo>.<nombre>`); el que falta se muestra con la clave formateada. */
export const GRUPOS_DE_CONFIGURACION: Record<string, string> = {
  apariencia: 'Apariencia',
  interfaz: 'Nombre de la aplicación',
  regional: 'Formato regional',
  cuentas: 'Cuentas',
  renta_en_especie: 'Renta en especie',
  tipos_de_cambio: 'Tipos de cambio',
  saldos_iniciales: 'Saldos iniciales',
  carga_inicial: 'Carga inicial',
  recibos_pdf: 'Recibos en PDF',
  sin_dpi: 'Sin DPI',
  septimo: 'Séptimo día',
  vales_de_gasto: 'Vales de gasto',
  vales_provisionales: 'Vales provisionales',
  gastos_sin_documento: 'Gastos sin documento',
};

export const TEXTOS_CONFIGURACION = {
  buscar: 'Buscar una variable',
  ayudaBuscar: 'Por descripción o por clave, por ejemplo «cheques» o «bancos.cheques».',
  modulos: 'Módulos',
  todos: 'Todos los módulos',
  sinResultados: 'Ninguna variable coincide con la búsqueda',
  sinResultadosAyuda: 'Revise la escritura o busque en todos los módulos.',
  verTodos: 'Ver todos los módulos',
  soloLectura: 'Esta variable todavía no se puede cambiar desde esta pantalla.',
} as const;

export const VENTANAS_CORE = {
  inicio: { titulo: 'Inicio' },
  iniciarSesion: { titulo: 'Iniciar sesión' },
  elegirEmpresa: { titulo: 'Elegir empresa' },
  sinPermiso: { titulo: 'Sin acceso' },
  cambiarContrasena: {
    titulo: 'Cambie su contraseña',
    descripcion:
      'Le pusieron una contraseña temporal. Antes de continuar, elija una que solo usted conozca. Al cambiarla, entre otra vez con su mismo usuario y la contraseña nueva.',
    descripcionDeCuentaNueva:
      'Le abrieron una cuenta nueva. Antes de trabajar en ella, cambie su contraseña. Al cambiarla, entre otra vez con su mismo usuario y la contraseña nueva.',
  },
  usuarios: {
    titulo: 'Usuarios',
    descripcion: 'Personas de esta cuenta: a qué empresas entran y, con sus roles y permisos, qué pueden hacer.',
  },
  permisosDeUsuario: { titulo: 'Roles y permisos' },
  roles: {
    titulo: 'Roles y permisos',
    descripcion:
      'Cada rol agrupa permisos de pantallas y de acciones. Un usuario puede tener varios roles y sus permisos valen en todas las empresas a las que entra.',
  },
  configuracion: {
    titulo: 'Configuración',
    descripcion: (empresa: string) =>
      `Ajustes de la cuenta y de ${empresa}. El valor de la empresa tiene prioridad sobre el de la cuenta, y este sobre el del servidor.`,
  },
  correos: {
    titulo: 'Correos enviados',
    descripcion: 'Lo que esta empresa ha mandado por correo: a quién, cómo salió y el texto enviado durante 30 días.',
  },
  cuentas: {
    titulo: 'Cuentas suscriptoras',
    menu: 'Cuentas',
    descripcion: 'Soporte: alta de clientes del SaaS y módulos que tiene contratados cada uno.',
  },
  apariencia: {
    titulo: 'Apariencia',
    descripcion:
      'Nombre, logo y colores de esta instalación. Se aplican a todas las cuentas del servidor: menú, encabezados e inicio de sesión.',
  },
  correo: {
    titulo: 'Correo',
    descripcion:
      'El servidor de correo de esta instalación, una prueba de envío y el estado de la bandeja de todas las empresas.',
  },
  monedas: {
    titulo: 'Monedas',
    descripcion:
      'Soporte: qué monedas están activas y con qué moneda del Banguat se une cada una para cargar su tipo de cambio cada día.',
  },
  tiposDeCambio: {
    titulo: 'Tipos de cambio',
    descripcion:
      'Soporte: el tipo de cambio de cada día, qué falta y cómo ingresar o corregir un valor. Fuente: Banco de Guatemala.',
  },
  plantillasDeCheque: { titulo: 'Plantillas de cheque' },
  parametrosLegales: { titulo: 'Parámetros legales' },
  bitacora: {
    titulo: 'Bitácora de soporte',
    menu: 'Bitácora',
    descripcion: 'Lo que hace soporte: a qué empresas entra, qué cambia, qué se le niega y lo demás que queda anotado.',
  },
} as const;
