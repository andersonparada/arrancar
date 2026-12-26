/**
 * Textos de ayuda de las pantallas del core (el botón «¿Cómo se usa?», los estados vacíos y los campos difíciles).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from './ayuda/vacio-de-lista';
import type { AyudaDePantalla } from './tipos';

export const AYUDA_CORE = {
  elegirEmpresa: {
    para: 'Todo lo que registre queda en la empresa activa, la que eligió aquí. Si administra varias, cambie de empresa en el menú lateral antes de registrar.',
    pasos: [
      'Pulse la empresa con la que va a trabajar.',
      'Para cambiar de empresa más tarde, use el selector del menú lateral.',
    ],
    terminos: ['empresa', 'empresa-activa'],
  },
  contrasenaObligatoria: {
    para: 'Otra persona conoce la contraseña que le dieron. Hasta que ponga una que solo usted sepa, no puede usar la aplicación.',
    pasos: [
      'Escriba la contraseña que le dieron y, después, una nueva y distinta.',
      'Pulse «Cambiar» y vuelva a iniciar sesión con la nueva.',
      'Si le abrieron una cuenta nueva y ya usaba la aplicación, escriba su contraseña actual, o siga en otra de sus empresas.',
    ],
    preguntas: [
      {
        pregunta: '¿Y si no me pide cambiarla?',
        respuesta:
          'La primera vez, y después de que soporte o quien administra los usuarios le restableció la contraseña, la aplicación siempre pide cambiarla. Si no lo pide, alguien ya entró con ella: cámbiela y avise.',
      },
    ],
  },
  usuarios: {
    para: 'Las personas que entran a su cuenta. Para cada una decide a qué empresas entra y, con sus roles, qué puede hacer.',
    antes: [{ texto: 'Cree primero los roles.', ruta: '/roles', destino: 'Roles', permiso: 'roles.ver' }],
    pasos: [
      'Pulse «Nuevo usuario», escriba nombres y apellidos; el usuario para iniciar sesión se sugiere solo.',
      'Ponga una contraseña inicial y entréguesela en persona o por un mensaje privado. Es temporal: al entrar tendrá que cambiarla. Mientras no lo haga, no puede usar la aplicación ni autorizar.',
      'Marque las empresas a las que entra y asígnele un rol.',
    ],
    preguntas: [
      {
        pregunta: 'Le di acceso y no ve las localidades. ¿Qué hago?',
        respuesta:
          'Algunos registros se asignan uno por uno: asígneselos desde Localidades, con el botón «Accesos», o dele el permiso de ver todas.',
      },
      {
        pregunta: 'Soporte me dio una contraseña y al entrar no me pidió cambiarla. ¿Es normal?',
        respuesta:
          'No. La primera vez, y después de que soporte o quien administra los usuarios le restableció la contraseña, siempre se pide cambiarla. Alguien ya entró con ella: cámbiela y avise.',
      },
      {
        pregunta: '¿Por qué un usuario nuevo no ve nada?',
        respuesta:
          'Porque todavía no tiene un rol ni permisos. Asígnele un rol al crearlo o después con el botón del escudo en su tarjeta de Usuarios.',
      },
    ],
    terminos: ['rol', 'permiso-directo', 'ver-todos'],
  },
  roles: {
    para: 'Un rol es un puesto de trabajo (por ejemplo Contador, Cajero, Encargado) con lo que ese puesto puede ver y hacer. Cree los roles una vez y asígnelos a las personas.',
    pasos: [
      'Pulse «Nuevo rol» y póngale el nombre del puesto.',
      'Marque lo que puede ver y hacer.',
      'Asigne el rol en Usuarios.',
    ],
    preguntas: [
      {
        pregunta: '¿Rol o permiso directo?',
        respuesta: 'El rol sirve para varias personas; el permiso directo es una excepción para una sola persona.',
      },
      {
        pregunta: '¿Por qué no puedo eliminar un rol?',
        respuesta: 'Porque alguien lo tiene asignado: quíteselo primero.',
      },
      {
        pregunta: '¿Qué es el acceso total?',
        respuesta:
          'Un rol con todos los permisos que se pueden asignar en la cuenta, incluso los de módulos que se activen después. No incluye lo que solo hace soporte (activar módulos, ajustes del servicio). Debe existir al menos un rol así.',
      },
    ],
    terminos: ['rol', 'permiso-directo', 'acceso-total'],
  },
  permisosDeUsuario: {
    para: 'Lo que la persona puede hacer es la suma de sus roles y sus permisos directos. Use permisos directos solo para excepciones.',
    pasos: [
      'Marque los roles de la persona.',
      'Si necesita una excepción, marque el permiso directo.',
      'Pulse «Guardar»; los cambios no se aplican hasta entonces.',
    ],
    preguntas: [
      {
        pregunta: '¿Por qué no puedo cambiar mis propios permisos?',
        respuesta:
          'Por seguridad, nadie cambia sus propios roles ni permisos. Pídaselo a otra persona con este permiso.',
      },
    ],
    terminos: ['rol', 'permiso-directo', 'acceso-total'],
  },
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_CORE = {
  usuarios: {
    titulo: 'Todavía no hay usuarios',
    descripcion: 'Cree el primero para que otra persona pueda entrar. Antes conviene crear sus roles.',
    accion: 'Crear el primero',
  },
  roles: {
    titulo: 'Todavía no hay roles',
    descripcion: 'Un rol agrupa lo que puede hacer un puesto de trabajo. Cree el primero y asígnelo en Usuarios.',
    accion: 'Crear el primero',
  },
  empresasDelUsuario: {
    titulo: 'Todavía no tiene acceso a ninguna empresa',
    descripcion: 'Sin una empresa no puede registrar nada.',
    accion: '',
  },
} satisfies Record<string, VacioDeLista>;

/** Ayuda breve y ampliada de los campos difíciles. */
export const CAMPOS_CORE = {
  contrasenaInicial:
    'Mínimo 10 caracteres. Entréguesela en persona o por un mensaje privado. Es temporal: al entrar tendrá que cambiarla. Mientras no lo haga, no puede usar la aplicación ni autorizar.',
  entregaDeContrasenaAjena:
    'Entréguesela en persona o por un mensaje privado. Es temporal: al entrar tendrá que cambiarla. Mientras no lo haga, no puede usar la aplicación ni autorizar.',
  empresasDelUsuario: {
    texto:
      'Marque cada empresa a la que la persona puede entrar. Lo que puede hacer en ellas lo dicen sus roles y permisos, que valen en todas.',
  },
  accesoTotal: {
    texto:
      'Un rol con todos los permisos que se pueden asignar en la cuenta, incluso los de módulos que se activen después. No incluye lo que solo hace soporte (activar módulos, ajustes del servicio). Debe existir al menos un rol así.',
  },
} as const;
