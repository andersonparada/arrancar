/*
 * Los enlaces sugeridos de Contabilidad, Compras, Ventas y cobros, Bancos, Cuentas por pagar y Planilla (dictamen de
 * `contador-guatemala`, 2026-12-25): rol;llave;código de la cuenta. «Anticipos por liquidar» va aquí y no con su módulo
 * porque Cuentas por pagar y Planilla ya lo piden.
 */
export const ENLACES_PRINCIPALES = `
puente_de_apertura;;3.1.06
resultado_del_ejercicio;;3.1.05
capital_del_propietario;;3.1.01
resultados_acumulados;;3.1.03
ajustes_de_ejercicios_anteriores;;3.1.07
isr_gasto_corriente;;6.1.01
isr_por_pagar;;2.1.17
proveedores;;2.1.01
gasto_por_concepto;;5.1.02
iva_credito_fiscal;;1.1.23
iva_por_rectificar;;2.1.14
retencion_por_pagar;;2.1.11
retenciones_de_apertura;;2.1.12
documentos_por_asignar;;2.1.19
efectivo_de_compras_pagadas;;1.1.01
banco_de_compras_pagadas;;1.1.02
compras_pagadas_por_aclarar;;2.1.31
puente_compras_de_activos;;1.2.10
pagos_por_aplicar;;1.1.19
saldos_por_regularizar;;1.1.25
apertura_por_regularizar;;1.1.26
efectivo_para_pagos;;1.1.10
anticipos_por_liquidar;;1.1.18
perdidas_no_deducibles;;5.1.05
otros_ingresos;;4.2.01
cuenta_bancaria;;1.1.02
concepto_bancario;;1.1.24
concepto_bancario;Aporte de socios;3.1.02
concepto_bancario;Retiro de socios;3.1.04
concepto_bancario;Préstamo recibido;2.1.20
concepto_bancario;Pago de préstamo;2.1.20
concepto_bancario;Comisiones bancarias;5.1.15
concepto_bancario;Intereses ganados;4.2.02
concepto_bancario;Anticipo a proveedores;1.1.19
concepto_bancario;Pago a proveedores;1.1.19
isr_sobre_intereses;;6.1.02
fondos_en_transito;;1.1.21
clientes;;1.1.03
anticipos_de_clientes;;2.1.18
ingresos_por_ventas;;4.1.01
iva_debito_fiscal;;2.1.13
iva_pendiente_de_documentar;;2.1.30
valores_por_depositar;;1.1.01
caja_de_ventas;;1.1.11
banco_sin_modulo;;1.1.28
iva_retenido_por_acreditar;;1.1.04
isr_retenido_por_acreditar;;1.1.22
faltantes_de_caja;;5.1.04
sobrantes_de_caja;;4.2.03
efectivo_en_transito_a_caja;;1.1.21
salidas_por_clasificar;;1.1.27
gastos_del_dinero_guardado;;5.1.02
retiros_del_propietario;;3.1.04
aportes_del_propietario;;3.1.02
planilla_administracion;;5.1.03
planilla_ventas;;5.1.07
mano_de_obra_de_produccion;;5.1.06
mano_de_obra_por_asignar;;1.1.08
sueldos_por_pagar;;2.1.03
cuotas_de_seguridad_social_por_pagar;;2.1.04
isr_de_asalariados_por_pagar;;2.1.09
retenciones_a_terceros_por_pagar;;2.1.10
provision_aguinaldo;;2.1.05
provision_bono_14;;2.1.06
provision_vacaciones;;2.1.07
provision_indemnizacion;;2.1.08
provision_cuotas_omitidas;;2.1.21
gasto_no_deducible_de_planilla;;5.1.14
cuota_laboral_asumida_por_el_patrono;;5.1.14
efectivo_para_planilla;;1.1.10
caja_general_de_planilla;;1.1.01
especie_entregada_al_personal;;5.1.19
ajustes_de_neto_de_planilla;;5.1.20
cuentas_por_cobrar_a_empleados;;1.1.17
prestamos_y_deudas_de_empleados;;1.1.17
recuperacion_de_danos;;4.2.01
`;

const DE_UNA_PERSONA =
  'Es para una empresa de una persona: si es sociedad, no la acepte y elija la cuenta con su contador.';

/** Lo que conviene saber antes de aceptar el enlace propuesto de un concepto de Bancos (por su nombre). */
export const ADVERTENCIAS_DE_CONCEPTOS: Readonly<Record<string, string>> = {
  'Aporte de socios': DE_UNA_PERSONA,
  'Retiro de socios': DE_UNA_PERSONA,
  'Préstamo recibido': 'Si el préstamo es a largo plazo, su contador lo pasa a la cuenta que corresponde.',
  'Pago de préstamo': 'Los intereses y el préstamo a largo plazo los separa su contador con una partida.',
  'Pago a proveedores':
    'Si ya hay pagos a proveedores anotados en el banco y sin ligar a su compra, su contador debe pasar antes ese saldo de la cuenta anterior a esta.',
};
