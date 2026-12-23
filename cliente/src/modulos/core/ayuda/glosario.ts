import type { RequisitoDeModulos } from '../acceso/requisito-de-modulos';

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
      'El día desde el que registra todo en Arrancar. Lo anterior entra como saldos iniciales al cierre del día anterior. No es la fecha en que se fundó la empresa. Elíjala antes de cargar saldos: después solo se mueve si nada deja de cuadrar, y con la carga cerrada hay que reabrirla.',
  },
  'balance-de-apertura': {
    termino: 'Balance de apertura',
    definicion:
      'En Arrancar, el balance con el que empieza a usar el sistema. No es un trámite nuevo ante la SAT ni ante el Registro Mercantil.',
  },
  nit: {
    termino: 'NIT',
    definicion:
      'El número con el que la SAT identifica a su empresa. Aparece en su constancia del RTU, que se descarga en Agencia Virtual SAT.',
  },
  'tipo-de-persona': {
    termino: 'Tipo de persona',
    definicion:
      'Persona individual es una persona con su propio NIT; persona jurídica es una sociedad, asociación u otra entidad con NIT propio. Es el mismo en todas las vigencias: otro tipo de persona sería otro NIT.',
  },
  'regimen-de-iva': {
    termino: 'Régimen de IVA',
    definicion:
      'La forma en que su empresa está inscrita en la SAT para el IVA. Define si descuenta el IVA de sus compras (crédito fiscal) y cómo declara. Si duda, mírelo en su constancia del RTU.',
  },
  'regimen-de-isr': {
    termino: 'Régimen de ISR',
    definicion:
      'La forma en que su empresa paga el impuesto sobre la renta: sobre las utilidades u opcional simplificado sobre ingresos. «Exento» no es un régimen, es una condición: la de quien la ley exime de ciertas rentas y tiene la exención reconocida por la SAT. Solo se elige con algunos regímenes de IVA. El cambio entre utilidades y opcional simplificado rige desde el 1 de enero siguiente. Si duda, consulte a su contador.',
  },
  'agente-de-retencion': {
    termino: 'Agente de retención',
    definicion:
      'Quien al pagar a un proveedor le retiene parte del impuesto y lo entrega a la SAT. En el IVA, ser agente lo decide la SAT (por ejemplo, el exportador que ella califica) o la ley (por ejemplo, los operadores de tarjetas): exportar no basta. En el ISR, quien lleva contabilidad completa retiene a los proveedores del régimen opcional simplificado. No suponga que su empresa lo es: si duda, consulte su constancia del RTU.',
  },
  'contabilidad-completa': {
    termino: 'Contabilidad completa',
    definicion:
      'La que se lleva por partida doble con libros contables. Toda sociedad la lleva; un comerciante individual debe llevarla si su activo pasa del límite que fija el Código de Comercio. Si es productor agropecuario individual, la lleva si está en el régimen sobre utilidades. Si duda, consulte a su contador.',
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

/** Una palabra del glosario; si solo sirve con un módulo, lo pide y las ayudas la omiten cuando está apagado. */
export interface EntradaDeGlosario extends RequisitoDeModulos {
  termino: string;
  definicion: string;
}

/** Término y definición de una palabra del glosario. */
export const entradaDeGlosario = (clave: ClaveDeGlosario): EntradaDeGlosario => GLOSARIO[clave];
