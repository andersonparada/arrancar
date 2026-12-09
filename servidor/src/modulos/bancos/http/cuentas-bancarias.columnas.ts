import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Lo que solo lleva una tarjeta de crédito; en las demás cuentas se deja vacío. */
const columnasDeTarjeta: Columna[] = [
  { clave: 'ultimos4', titulo: 'Últimos 4 dígitos (tarjeta)', requerido: false, tipo: 'texto' },
  { clave: 'limiteDeCredito', titulo: 'Límite de crédito (tarjeta)', requerido: false, tipo: 'decimal' },
  { clave: 'diaDeCorte', titulo: 'Día de corte (tarjeta)', requerido: false, tipo: 'entero' },
  { clave: 'diasParaPagar', titulo: 'Días para pagar (tarjeta)', requerido: false, tipo: 'entero' },
];

/** El código ISO de la moneda; vacío son quetzales y otra solo se acepta con el módulo Multimoneda activo. */
const columnaDeMoneda: Columna = { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' };

/**
 * Las columnas del Excel de las cuentas bancarias: los mismos datos del formulario, en el mismo orden. La tarjeta
 * principal de una tarjeta bimonetaria no se importa: se elige en el formulario (revisar con el primer cliente). La
 * moneda es el código ISO («USD»); vacía son quetzales, y otra solo se acepta con el módulo Multimoneda activo.
 */
export const columnasDeCuentasBancarias = (
  opciones: Record<'bancoId', () => Promise<OpcionDeReferencia[]>>,
): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre corto', requerido: true, tipo: 'texto' },
  {
    clave: 'bancoId',
    titulo: 'Banco',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'bancoNombre',
    opciones: opciones.bancoId,
  },
  { clave: 'numero', titulo: 'Número de cuenta', requerido: true, tipo: 'texto' },
  {
    clave: 'tipo',
    titulo: 'Tipo',
    requerido: true,
    tipo: 'lista',
    opciones: { monetaria: 'Monetaria', ahorro: 'De ahorro', tarjeta_de_credito: 'Tarjeta de crédito' },
  },
  columnaDeMoneda,
  ...columnasDeTarjeta,
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
