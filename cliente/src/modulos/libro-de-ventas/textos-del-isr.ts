export const VENTANA_DEL_ISR = {
  titulo: 'Datos para el ISR mensual',
  descripcion: 'Lo facturado del mes y el ISR que usted paga directo, para el opcional simplificado sobre ingresos.',
  volver: 'Libro de ventas',
  noAplica: 'El ISR mensual no aplica a la empresa en este mes',
  noAplicaAyuda:
    'Estos datos son solo para empresas en el régimen opcional simplificado sobre ingresos. Si cree que debería aplicar, revise el régimen de ISR de la empresa en su ficha fiscal, o escoja otro mes.',
  sinFacturas: 'No hay facturas en este mes',
  sinFacturasAyuda: 'Registre las ventas del mes en Documentos de venta, o escoja otro período.',
} as const;

export const CIFRAS_DEL_ISR = {
  rentasTotales: 'Rentas totales',
  rentasTotalesAyuda: 'Todo lo facturado del mes sin IVA, con las notas de crédito restando.',
  conRetencion: 'Con retención',
  conRetencionAyuda: 'Facturas de clientes que retienen el ISR: ellos lo pagan por usted.',
  pagoDirecto: 'Pago directo',
  pagoDirectoAyuda: 'Lo que usted declara y paga en el mes.',
  impuesto: 'ISR por pagar',
  impuestoAyuda: 'Se calcula sobre el total del mes de pago directo: 5 % hasta el tramo y 7 % del excedente.',
  exentas: 'Ventas exentas de IVA',
  exentasAyuda: 'Solo informativo: una venta exenta de IVA no siempre está exenta de ISR, y aquí no resta de la base.',
  vencimiento: 'Vence el',
  vencimientoAyuda: 'Décimo día hábil del mes siguiente.',
  nadaQuePagar:
    'No hay ISR por pagar directo este mes, pero la declaración se presenta igual (con las rentas con retención) antes del vencimiento.',
} as const;

export const ESTADO_DEL_PAGO = {
  titulo: 'Pago del mes',
  pendiente: 'Todavía no está marcado como pagado.',
  pendienteAyuda:
    'Al marcarlo, Arrancar guarda cómo quedó clasificada cada factura y puede avisarle si después llega una retención sobre algo que ya pagó.',
  marcar: 'Marcar como pagado',
  quitar: 'Quitar la marca',
  formulario: 'Formulario',
} as const;

export const VENTANA_DE_MARCA = {
  titulo: 'Marcar el mes como pagado',
  fecha: 'Fecha de pago',
  fechaAyuda: 'El día en que pagó en la SAT.',
  formulario: 'Número de formulario',
  formularioAyuda: 'Opcional. El número del formulario con que pagó, para encontrarlo después.',
  confirmar: 'Marcar como pagado',
  cancelar: 'Cancelar',
  nota: 'Se guarda cómo quedó clasificada cada factura de este mes. Si después una de las de pago directo recibe una retención, Arrancar le avisará del posible pago doble. Puede quitar la marca si se equivocó.',
} as const;

export const VENTANA_DE_QUITAR_MARCA = {
  titulo: 'Quitar la marca de pagado',
  explicacion:
    'El mes volverá a quedar pendiente y se perderá la clasificación guardada al marcarlo. Quedará en la auditoría con el motivo.',
  motivo: 'Motivo',
  confirmar: 'Quitar la marca',
} as const;

export const PESTANAS_DE_FACTURAS = {
  todas: 'Todas',
  sujeta_a_retencion: 'Sujetas a retención',
  pago_directo: 'Pago directo',
} as const;
