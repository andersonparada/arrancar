import type { ClaseDeImpuesto } from '../../servicios/dinero.api';

export const NOMBRES_DE_IMPUESTO: Record<ClaseDeImpuesto, string> = {
  iva: 'IVA por pagar',
  isr: 'ISR por pagar',
  ict: 'ICT por pagar',
};

export const TEXTOS_DE_AVISO: Record<string, string> = {
  sin_presupuesto_principal:
    'No hay un presupuesto principal en estos meses: no se resta ni se suma nada previsto. Haga uno en Presupuestos.',
  sin_regimen: 'No se calculan impuestos porque falta el régimen de la empresa. Anótelos en un rubro «Solo dinero».',
  sin_regla: 'El impuesto de su régimen no se calcula. Anótelo en un rubro «Solo dinero».',
  isr_sobre_utilidades: 'El ISR sobre utilidades no se calcula: anótelo en un rubro «Solo dinero».',
  meses_sin_declarar:
    'Hay meses sin declaración anotada: su impuesto se cuenta en este mes. Si ya lo pagó, cambie el monto.',
  impuestos_a_mano: 'Los impuestos no se calculan: anótelos en un rubro «Solo dinero».',
  impuesto_anotado_a_mano:
    'Tiene un impuesto anotado en un rubro y otro calculado. Revise que no se esté contando dos veces.',
  pedido_sin_precio: 'Hay cosas pedidas sin precio ni estimado: no se sumaron.',
  entregas_sin_precio: 'Hay entregas anotadas sin precio: no se sumaron.',
  posible_repetido:
    'Hay facturas sin ligar de proveedores con algo pendiente: podrían contarse dos veces. Líguelas a su orden o entrega.',
};

export const textoDeAviso = (aviso: string): string => TEXTOS_DE_AVISO[aviso] ?? aviso;
