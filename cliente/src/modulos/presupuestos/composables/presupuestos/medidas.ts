import type { MedidaDeRubro } from '../../servicios/rubros.api';

/** En qué orden se muestran las secciones. Lo que mide cosas distintas nunca se suma entre sí. */
export const MEDIDAS: readonly MedidaDeRubro[] = ['gasto', 'compra', 'inversion', 'ingreso', 'solo_dinero'];

export const TITULOS_DE_MEDIDA: Record<MedidaDeRubro, string> = {
  gasto: 'Gastos',
  compra: 'Compras para bodega',
  inversion: 'Inversiones',
  ingreso: 'Ingresos esperados',
  solo_dinero: 'Solo dinero',
};

export const OPCIONES_DE_MIDE: Record<MedidaDeRubro, string> = {
  gasto: 'Gasto (se paga y se consume)',
  compra: 'Compra para guardar en bodega',
  inversion: 'Inversión (equipo, construcciones)',
  ingreso: 'Ingreso (lo que espera cobrar)',
  solo_dinero: 'Solo dinero (préstamos, retiros)',
};
