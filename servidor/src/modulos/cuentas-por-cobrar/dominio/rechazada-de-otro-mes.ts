/**
 * La factura que la SAT rechazó y se resuelve en un mes posterior al de la entrega: el IVA se queda en el mes de la
 * entrega (FEL-C18A).
 */

const mes = (fecha: string) => `${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

export const esDeOtroMes = (fechaDeEntrega: string, fechaDeEmision: string): boolean =>
  fechaDeEntrega.slice(0, 7) !== fechaDeEmision.slice(0, 7);

export const avisoDelMesDelIva = (fechaDeEntrega: string): string =>
  `El IVA es de ${mes(fechaDeEntrega)}: revise si lo declaró o rectifique.`;

export const AVISO_DE_ENTREGAR_LA_NUEVA = 'Entregue la nueva al cliente: la anterior no le sirve para crédito fiscal.';

export const AVISO_DEL_CIERRE = 'Cerrar aquí no quita la obligación de facturar.';

export const avisosDeLaSustituta = (fechaDeEntrega: string, fechaDeEmision: string): string[] => [
  ...(esDeOtroMes(fechaDeEntrega, fechaDeEmision) ? [avisoDelMesDelIva(fechaDeEntrega)] : []),
  AVISO_DE_ENTREGAR_LA_NUEVA,
];
