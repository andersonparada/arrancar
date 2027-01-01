import type { AvisoDelReporte, MotivoSinComparar } from '../../servicios/contra-real.api';
import type { MedidaDeRubro } from '../../servicios/rubros.api';

/** Las palabras de cada sección: lo hecho, lo que falta para llegar al presupuesto y lo que lo rebasa. */
export interface Palabras {
  hecho: string;
  queda: string;
  pasado: string;
  /** En los ingresos, pasarse es bueno y quedarse corto todavía no es nada. */
  pasarseEsBueno: boolean;
}

const GASTAR: Palabras = { hecho: 'Gastado', queda: 'Le quedan', pasado: 'Se pasó por', pasarseEsBueno: false };

export const PALABRAS: Record<MedidaDeRubro, Palabras> = {
  gasto: GASTAR,
  compra: { ...GASTAR, hecho: 'Comprado' },
  inversion: { ...GASTAR, hecho: 'Invertido' },
  ingreso: { hecho: 'Ingresado', queda: 'Faltan', pasado: 'Entraron de más', pasarseEsBueno: true },
  solo_dinero: GASTAR,
};

export const TEXTOS_DE_MOTIVO: Record<MotivoSinComparar, string> = {
  solo_dinero: 'Es solo dinero (préstamos, retiros): no se compara.',
  sin_contabilidad: 'No hay de dónde tomar lo que entró.',
  sin_cuenta: 'Falta decir en qué cuenta se anota: hágalo en Rubros.',
  sin_concepto: 'Falta decir qué conceptos de compra son de este rubro: hágalo en Rubros.',
  sin_fuente: 'No hay de dónde tomar lo real.',
};

export const TEXTOS_DE_AVISO: Record<AvisoDelReporte, string> = {
  sin_contabilidad: 'Lo gastado sale de las compras que usted anotó. Los ingresos no se comparan.',
  gasto_del_libro_por_aprobacion: 'Lo gastado sale de las compras anotadas, como cuando se aprobó este presupuesto.',
  compras_sin_documento: 'Si compró sin factura y no lo anotó como Recibo, aquí no aparece.',
  incluye_compras_de_siembras: 'Incluye compras asignadas a siembras.',
  jornales_de_siembra_aparte: 'Los insumos y jornales de las siembras no están en Gastos: se ven en «Siembras».',
  pedido_con_provision:
    'Si anotó a mano una provisión de un servicio que tiene orden de compra, sale dos veces hasta que la revierta.',
  pedido_sin_precio: 'Hay cosas pedidas sin precio ni estimado: no se pudieron sumar a lo pedido.',
  entregas_sin_precio: 'Hay entregas anotadas sin precio: no se pudieron sumar.',
  posible_repetido:
    'Hay facturas sin ligar de proveedores con algo pendiente: podrían contarse dos veces. Líguelas a su orden o entrega.',
};
