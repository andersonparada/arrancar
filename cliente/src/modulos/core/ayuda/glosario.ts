/** Palabras que la ayuda explica una sola vez y todas las pantallas reutilizan. */
export const GLOSARIO = {
  empresa: {
    termino: 'Empresa',
    definicion:
      'Una empresa es un NIT. Varias fincas, tiendas o sucursales del mismo NIT no son empresas distintas: se registran como localidades.',
  },
  'empresa-activa': {
    termino: 'Empresa activa',
    definicion:
      'La empresa con la que está trabajando ahora. Todo lo que registre queda en ella. Se cambia en el menú lateral.',
  },
  desactivar: {
    termino: 'Desactivar',
    definicion:
      'Dejar de usar algo sin borrarlo. Ya no aparece para elegirlo, pero sus datos se conservan y se puede volver a activar.',
  },
  'carga-inicial': {
    termino: 'Carga inicial',
    definicion:
      'El periodo en que carga los saldos con los que empieza en Arrancar. Mientras está abierta puede cargar y corregir; al cerrarla, los saldos quedan firmes.',
  },
  'fecha-de-inicio': {
    termino: 'Fecha de inicio',
    definicion:
      'El día desde el que registra todo en Arrancar. Lo anterior entra como saldos iniciales al cierre del día anterior. No es la fecha en que se fundó la empresa.',
  },
  'balance-de-apertura': {
    termino: 'Balance de apertura',
    definicion:
      'En Arrancar, el balance con el que empieza a usar el sistema. No es un trámite nuevo ante la SAT ni ante el Registro Mercantil.',
  },
  rol: {
    termino: 'Rol',
    definicion:
      'Un puesto de trabajo (por ejemplo Contador, Cajero o Encargado) con lo que ese puesto puede ver y hacer. Se crea una vez y se asigna a varias personas.',
  },
  'permiso-directo': {
    termino: 'Permiso directo',
    definicion:
      'Un permiso que se da a una sola persona, sin pasar por un rol. Úselo solo para excepciones; lo normal es dar un rol.',
  },
  'acceso-total': {
    termino: 'Acceso total',
    definicion:
      'Un rol con todos los permisos que se pueden asignar en la cuenta, incluso los de módulos que se activen después. No incluye lo que solo hace soporte (activar módulos, ajustes del servicio). Debe existir al menos un rol así.',
  },
  'ver-todos': {
    termino: 'Ver todos',
    definicion:
      'Permiso para ver todos los registros de una lista (por ejemplo todas las localidades), no solo los que le asignaron.',
  },
  soporte: {
    termino: 'Soporte',
    definicion:
      'Quien atiende su servicio. Activa módulos, monedas y ajustes que usted no puede cambiar desde la aplicación.',
  },
} as const;

export type ClaveDeGlosario = keyof typeof GLOSARIO;

/** Término y definición de una palabra del glosario. */
export const entradaDeGlosario = (clave: ClaveDeGlosario): { termino: string; definicion: string } => GLOSARIO[clave];
