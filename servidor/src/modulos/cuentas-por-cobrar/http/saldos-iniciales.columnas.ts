import type { z } from 'zod';
import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import type { TipoDeSaldoInicial } from '../dominio/saldos-iniciales/saldo-inicial.js';
import { esquemaSaldoInicial } from './saldos-iniciales.esquemas-http.js';

const NOMBRES_DE_TIPOS: Record<TipoDeSaldoInicial, string> = {
  factura: 'Factura',
  factura_cambiaria: 'Factura cambiaria',
  nota_de_debito: 'Nota de débito',
  otro_cargo: 'Otro cargo (sin factura)',
  nota_de_credito: 'Nota de crédito',
  nota_de_abono: 'Nota de abono',
  saldo_a_favor: 'Saldo a favor (anticipo o pago de más)',
};

const texto = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'texto' });
const fecha = (clave: string, titulo: string, requerido = false): Columna => ({
  clave,
  titulo,
  requerido,
  tipo: 'fecha',
});

const columnaDelCliente = (clientes: () => Promise<OpcionDeReferencia[]>): Columna => ({
  clave: 'clienteId',
  titulo: 'Cliente',
  requerido: true,
  tipo: 'referencia',
  campoDeNombre: 'clienteNombre',
  tambienPorCodigo: true,
  opciones: clientes,
});

const COLUMNAS_DEL_SALDO: Columna[] = [
  {
    clave: 'tipo',
    titulo: 'Tipo',
    requerido: true,
    tipo: 'lista',
    opciones: NOMBRES_DE_TIPOS,
    sinonimos: { 'Otro cargo': 'otro_cargo' },
  },
  texto('serie', 'Serie'),
  texto('numero', 'Número'),
  texto('referencia', 'Referencia del sistema anterior'),
  fecha('fechaEmision', 'Fecha de emisión', true),
  fecha('vencimiento', 'Vencimiento'),
  { clave: 'total', titulo: 'Total', requerido: false, tipo: 'decimal' },
  { clave: 'saldoPendiente', titulo: 'Saldo pendiente', requerido: true, tipo: 'decimal' },
  texto('contrasenaDelCliente', 'Contraseña del cliente'),
  fecha('fechaDeContrasena', 'Fecha de la contraseña'),
  fecha('fechaProbableDePago', 'Fecha probable de pago'),
  {
    clave: 'claseDelSaldoAFavor',
    titulo: 'Documento que entregará por la venta',
    requerido: false,
    tipo: 'lista',
    opciones: { cobro: 'Factura (recibo de cobro)', pago_de_control: 'Comprobante de control (recibo de pago)' },
  },
];

/** Las columnas del Excel de los saldos iniciales: los mismos datos del formulario. */
export const columnasDeSaldosIniciales = (clientes: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  columnaDelCliente(clientes),
  ...COLUMNAS_DEL_SALDO,
];

export const esquemaDeSaldoInicialEnExcel: z.ZodType<z.output<typeof esquemaSaldoInicial>> = esquemaSaldoInicial;

export const NOTAS_DE_SALDOS_INICIALES = [
  'Cargue solo lo que los clientes seguían debiendo (o tenían a favor) al cierre del día anterior a la fecha de inicio. Lo emitido antes de esa fecha también se carga aquí, aunque no estuviera en el sistema anterior: el Libro de ventas no recibe documentos anteriores a la fecha de inicio. Si esa factura no se declaró, vea con su contador la rectificación de ese mes.',
  'Cliente: escríbalo como está en Clientes o con su NIT.',
  'Fechas: día/mes/año con el año de cuatro cifras. Si deja vacío el vencimiento de un cargo, se usa el plazo del cliente.',
  'Total: el del documento. Saldo pendiente: lo que faltaba cobrar de él.',
  'Otro cargo (sin factura): lo que el cliente debe y no tiene factura, como una venta fiada del cuaderno. Si hay factura, elija Factura.',
  'Si ya acordó con el cliente descontar una nota de una deuda sin factura antes de la fecha de inicio, cargue las dos ya rebajadas.',
  'No reste la retención que el cliente todavía no le ha descontado: se registra al cobrar.',
  'Saldo a favor (anticipo o pago de más): solo cliente, fecha en que se recibió, saldo pendiente, «Documento que entregará por la venta» (obligatorio: dice a qué ventas se podrá aplicar ese dinero; no se imprime recibo) y, si quiere, la referencia.',
];
