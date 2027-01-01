/* Los demás bloques de enlaces sugeridos, con las columnas de `enlaces-principales.ts`. */
export const ENLACES_DE_INVENTARIOS = `
inventario;Materia prima;1.1.05
inventario;Suministros;1.1.05
inventario;Repuestos;1.1.05
inventario;Empaques;1.1.05
inventario;Producto terminado;1.1.06
inventario;Mercadería;1.1.12
inventario;Producto en proceso;1.1.13
puente_compras_de_inventario;;1.1.09
mercaderia_recibida_por_facturar;;2.1.26
costo_de_ventas;;5.1.01
entradas_sin_compra;Existencia inicial;1.1.26
entradas_sin_compra;Donación recibida;4.2.01
entradas_sin_compra;Aporte;3.1.02
entradas_sin_compra;Producción propia;5.1.18
consumo_sin_concepto;;5.1.08
donaciones_y_muestras;;5.1.11
faltantes_de_inventario;Con soporte;5.1.09
faltantes_de_inventario;Sin soporte;5.1.05
merma_normal;;5.1.24
deterioro_de_inventarios;;5.1.10
estimacion_de_deterioro_de_inventarios;;1.1.14
`;

export const ENLACES_DE_CULTIVOS = `
cultivos_en_proceso;;1.1.07
plantaciones_en_formacion;;1.2.08
costos_agricolas_por_distribuir;;1.1.15
perdidas_agricolas;Pérdida con acta (notarial, de la SAT o denuncia);5.2.01
perdidas_agricolas;Pérdida sin acta (informe técnico o sin soporte);5.2.02
variacion_de_produccion_agricola;;5.2.03
costos_agricolas_no_absorbidos;;5.2.04
deterioro_de_produccion_agricola;;5.2.05
jornales_por_pagar;;2.1.22
prestaciones_por_pagar;;2.1.23
cuotas_patronales_por_pagar;;2.1.24
renta_en_especie_por_pagar;;2.1.25
otros_ingresos_de_subproductos;;4.2.04
ingresos_por_produccion_en_formacion;;4.2.04
`;

/** Caja chica, Activos fijos y Multimoneda: se dejan solo las filas de los módulos que la empresa use. */
export const ENLACES_DE_OTROS_MODULOS = `
caja_chica;;1.1.20
activo_fijo;;1.2.03
depreciacion_acumulada;;1.2.07
gasto_de_depreciacion;;5.1.12
construcciones_en_curso;;1.2.09
resultado_en_venta_de_activos;;4.2.05
perdida_en_baja_de_activos;;5.1.13
cuentas_por_cobrar_otras;;1.1.16
diferencial_realizado_ganancia;;4.2.06
diferencial_realizado_perdida;;5.3.01
diferencial_no_realizado_ganancia;;4.2.07
diferencial_no_realizado_perdida;;5.3.02
`;

export const ENLACES_DE_PRODUCCION = `
costos_pasados_a_produccion;Mano de obra;5.1.21
costos_pasados_a_produccion;Gastos indirectos;5.1.22
variacion_de_produccion;;5.1.23
`;
