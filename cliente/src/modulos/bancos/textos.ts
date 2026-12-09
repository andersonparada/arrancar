/** Nombres de las ventanas y del menú del módulo Bancos. */

import { TEXTOS_DE_APROBACIONES } from './textos-de-aprobaciones';

export const NOMBRE_BANCOS = 'Bancos';

export const VENTANAS_BANCOS = {
  bancos: {
    titulo: 'Bancos',
    descripcion: 'Los bancos de la empresa.',
    nuevo: 'Nuevo banco',
    editar: 'Editar banco',
  },
  cuentasBancarias: {
    titulo: 'Cuentas bancarias',
    descripcion: 'Las cuentas bancarias de la empresa.',
    nuevo: 'Nueva cuenta bancaria',
    editar: 'Editar cuenta bancaria',
  },
  notas: {
    titulo: 'Notas',
    descripcion: 'Notas de crédito y de débito de la empresa.',
    nuevo: 'Nueva nota',
    editar: 'Editar nota',
  },
  solicitudes: {
    titulo: 'Solicitudes',
    descripcion: TEXTOS_DE_APROBACIONES.descripcion,
  },
  reporteDeSolicitudes: {
    titulo: 'Solicitudes de pago',
    descripcion:
      'Cada solicitud de aprobación con quién la pidió, quién la aprobó o rechazó, y cuánto tardó, por estado y en total.',
  },
  transferencias: {
    titulo: 'Transferencias',
    descripcion: 'Transferencias entre cuentas propias de la empresa.',
    nuevo: 'Nueva transferencia',
    editar: 'Editar transferencia',
  },
  movimientos: {
    titulo: 'Movimientos',
    descripcion: 'Reporte de movimientos de la empresa: notas, transferencias, cheques y saldos iniciales.',
    nuevo: 'Nuevo movimiento',
    editar: 'Editar movimiento',
  },
  chequeras: {
    titulo: 'Chequeras',
    descripcion: 'Las chequeras de las cuentas bancarias de la empresa.',
    nuevo: 'Nueva chequera',
    editar: 'Editar chequera',
  },
  cheques: {
    titulo: 'Cheques',
    descripcion: 'Los cheques emitidos y anulados de la empresa.',
    nuevo: 'Emitir cheque',
    editar: 'Editar cheque',
  },
  conciliaciones: {
    titulo: 'Conciliaciones',
    descripcion: 'Conciliación mensual de cada cuenta con su estado de cuenta.',
    nuevo: 'Nueva conciliación',
    editar: 'Conciliar',
  },
  correlativos: {
    titulo: 'Correlativos',
    descripcion:
      'Numeración de notas y transferencias: último número, emitidos y los huecos explicados con la auditoría.',
  },
  chequesCaducos: {
    titulo: 'Cheques caducos',
    descripcion: 'Cheques emitidos que el banco no ha cobrado y ya pasaron el plazo de vencimiento.',
  },
  conceptos: {
    titulo: 'Conceptos',
    descripcion: 'Los conceptos que clasifican las notas y los cheques: por qué se mueve el dinero del banco.',
    nuevo: 'Nuevo concepto',
    editar: 'Editar concepto',
  },
  sinClasificar: {
    titulo: 'Sin clasificar',
    descripcion:
      'Notas y cheques que todavía no tienen concepto: márquelos y clasifíquelos de una vez. Solo cambia el concepto, no el dinero.',
  },
  intereses: {
    titulo: 'Intereses y retenciones',
    descripcion:
      'El interés bruto, el ISR que retuvo el banco y el neto acreditado de las notas de intereses, por cuenta y en total: para la declaración.',
  },
  flujoDeEfectivo: {
    titulo: 'Flujo de efectivo',
    descripcion:
      'Método directo: lo que entró y salió de las cuentas por actividad (operación, inversión y financiamiento), con su control de cuadre.',
  },
  movimientosPorConcepto: {
    titulo: 'Movimientos por concepto',
    descripcion:
      'Total de entradas, salidas y cantidad por concepto en un rango de fechas, con el detalle de cada uno.',
  },
  saldosIniciales: {
    titulo: 'Saldos iniciales',
    descripcion:
      'El saldo de cada cuenta bancaria a la fecha de corte: el del estado de cuenta y las partidas que el banco aún no ve (cheques en circulación, depósitos en tránsito).',
  },
  formatosDeCheque: {
    titulo: 'Formatos de cheque',
    descripcion:
      'Cómo se imprime el cheque en cada formulario: dónde cae cada campo, en milímetros, y la prueba de alineación.',
    nuevo: 'Nuevo formato',
    editar: 'Editar formato',
    prueba: 'Prueba de alineación',
  },
  plantillasDeCheque: {
    titulo: 'Plantillas de cheque',
    descripcion:
      'Soporte: las bases de cheque de toda la instalación. Cada cambio es una versión nueva; las cuentas la adoptan cuando quieren y vuelven a probar su alineación.',
    nuevo: 'Nueva base',
  },
  correlativosDeCheques: {
    titulo: 'Correlativos de cheques',
    descripcion:
      'Todos los números de cada chequera: emitidos, anulados, inutilizados y disponibles, con el conteo físico del papel en blanco.',
  },
  saldosPorCuenta: {
    titulo: 'Saldos por cuenta',
    descripcion:
      'El saldo de cada cuenta a una fecha: en libros, cheques posfechados, disponible y lo que el banco aún no ha visto.',
  },
  estadoDeCuenta: {
    titulo: 'Estado de cuenta',
    descripcion:
      'Los movimientos de una cuenta en un rango de fechas, con su saldo y el mes en que se concilió cada uno.',
  },
  // generador: ventanas
} as const;
