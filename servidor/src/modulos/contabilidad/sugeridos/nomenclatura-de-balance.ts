/*
 * Las cuentas de balance de la nomenclatura sugerida (dictamen de `contador-guatemala`, 2026-12-25; es una propuesta que
 * firma el contador de cada empresa). Código;Nombre;Es de detalle;Naturaleza;Tipo;Rubro;Corriente;Clase de
 * flujo;Pide tercero;Tratamiento fiscal. La cuenta superior sale del código.
 */
export const CUENTAS_DE_ACTIVO = `
1;Activo;No;Deudora;Balance;;No;;No;No aplica
1.1;Activo corriente;No;Deudora;Balance;;No;;No;No aplica
1.1.01;Caja (dinero guardado);Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.02;Bancos;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.03;Clientes;Sí;Deudora;Balance;Cuentas por cobrar;Sí;Operación;Sí;No aplica
1.1.04;Retenciones de IVA por acreditar;Sí;Deudora;Balance;Impuestos por recuperar;Sí;Operación;No;No aplica
1.1.05;Inventario de insumos y materiales;Sí;Deudora;Balance;Inventarios;Sí;Operación;No;No aplica
1.1.06;Inventario de cosecha y productos terminados;Sí;Deudora;Balance;Inventarios;Sí;Operación;No;No aplica
1.1.07;Cultivos en proceso;Sí;Deudora;Balance;Activos biológicos;Sí;Operación;No;No aplica
1.1.08;Mano de obra por asignar;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.09;Compras por recibir;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.10;Efectivo retirado para pagos;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.11;Caja de los turnos de venta;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.12;Inventario de mercadería para vender;Sí;Deudora;Balance;Inventarios;Sí;Operación;No;No aplica
1.1.13;Inventario de producto en proceso;Sí;Deudora;Balance;Inventarios;Sí;Operación;No;No aplica
1.1.14;Estimación por deterioro de inventarios;Sí;Acreedora;Balance;Inventarios;Sí;Operación;No;No aplica
1.1.15;Costos agrícolas por distribuir;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.16;Otras cuentas por cobrar;Sí;Deudora;Balance;Cuentas por cobrar;Sí;Operación;No;No aplica
1.1.17;Anticipos y préstamos a empleados;Sí;Deudora;Balance;Cuentas por cobrar;Sí;Operación;No;No aplica
1.1.18;Anticipos por liquidar;Sí;Deudora;Balance;Cuentas por cobrar;Sí;Operación;No;No aplica
1.1.19;Anticipos a proveedores y pagos por aplicar;Sí;Deudora;Balance;Anticipos a proveedores;Sí;Operación;No;No aplica
1.1.20;Caja chica;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.21;Efectivo en tránsito;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.22;Retenciones de ISR por acreditar;Sí;Deudora;Balance;Impuestos por recuperar;Sí;Operación;No;No aplica
1.1.23;IVA crédito fiscal;Sí;Deudora;Balance;Impuestos por recuperar;Sí;Operación;No;No aplica
1.1.24;Movimientos de banco por clasificar;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.25;Saldos por regularizar;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.26;Apertura por regularizar;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.27;Salidas de dinero por clasificar;Sí;Deudora;Balance;Otros activos;Sí;Operación;No;No aplica
1.1.28;Depósitos en banco por identificar;Sí;Deudora;Balance;Efectivo;Sí;Efectivo;No;No aplica
1.1.29;Ganado de engorde y crías;Sí;Deudora;Balance;Activos biológicos;Sí;Operación;No;No aplica
1.2;Activo no corriente;No;Deudora;Balance;;No;;No;No aplica
1.2.01;Terrenos;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.02;Construcciones e instalaciones;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.03;Maquinaria y equipo;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.04;Vehículos;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.05;Mobiliario y equipo de cómputo;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.06;Plantaciones en producción;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.07;Depreciación acumulada;Sí;Acreedora;Balance;Propiedad, planta y equipo;No;Operación;No;No aplica
1.2.08;Plantaciones en formación;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.09;Construcciones en curso;Sí;Deudora;Balance;Propiedad, planta y equipo;No;Inversión;No;No aplica
1.2.10;Compras de activos por capitalizar;Sí;Deudora;Balance;Otros activos;No;Inversión;No;No aplica
1.2.11;Ganado reproductor;Sí;Deudora;Balance;Activos biológicos;No;Inversión;No;No aplica
`;

export const CUENTAS_DE_PASIVO_Y_PATRIMONIO = `
2;Pasivo;No;Acreedora;Balance;;No;;No;No aplica
2.1;Pasivo corriente;No;Acreedora;Balance;;No;;No;No aplica
2.1.01;Proveedores;Sí;Acreedora;Balance;Proveedores;Sí;Operación;Sí;No aplica
2.1.02;Tarjetas de crédito por pagar;Sí;Acreedora;Balance;Otras cuentas por pagar;Sí;Operación;No;No aplica
2.1.03;Sueldos por pagar;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.04;Cuotas del IGSS, IRTRA e INTECAP por pagar;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.05;Provisión de aguinaldo;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.06;Provisión de Bono 14;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.07;Provisión de vacaciones;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.08;Provisión de indemnización;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.09;ISR retenido a trabajadores por pagar;Sí;Acreedora;Balance;Retenciones por pagar;Sí;Operación;No;No aplica
2.1.10;Descuentos a trabajadores por entregar a terceros;Sí;Acreedora;Balance;Retenciones por pagar;Sí;Operación;No;No aplica
2.1.11;Retenciones a proveedores por pagar;Sí;Acreedora;Balance;Retenciones por pagar;Sí;Operación;No;No aplica
2.1.12;Retenciones anteriores al inicio por enterar;Sí;Acreedora;Balance;Retenciones por pagar;Sí;Operación;No;No aplica
2.1.13;IVA débito fiscal;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.14;IVA por rectificar;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.15;IVA por pagar;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.16;Impuesto mensual sobre ventas por pagar;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.17;ISR por pagar;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.18;Anticipos de clientes;Sí;Acreedora;Balance;Ingresos diferidos;Sí;Operación;Sí;No aplica
2.1.19;Documentos por asignar;Sí;Acreedora;Balance;Otras cuentas por pagar;Sí;Operación;No;No aplica
2.1.20;Préstamos a corto plazo;Sí;Acreedora;Balance;Préstamos a corto plazo;Sí;Financiamiento;No;No aplica
2.1.21;Provisión de cuotas del IGSS no declaradas;Sí;Acreedora;Balance;Provisiones;Sí;Operación;No;No aplica
2.1.22;Jornales por pagar;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.23;Prestaciones de jornales por pagar;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.24;Cuotas patronales de jornales por pagar;Sí;Acreedora;Balance;Beneficios a empleados;Sí;Operación;No;No aplica
2.1.25;Renta de tierra en especie por pagar;Sí;Acreedora;Balance;Otras cuentas por pagar;Sí;Operación;No;No aplica
2.1.26;Mercadería recibida por facturar;Sí;Acreedora;Balance;Proveedores;Sí;Operación;Sí;No aplica
2.1.29;Gastos acumulados por pagar;Sí;Acreedora;Balance;Otras cuentas por pagar;Sí;Operación;No;No aplica
2.1.30;IVA pendiente de documentar;Sí;Acreedora;Balance;Impuestos por pagar;Sí;Operación;No;No aplica
2.1.31;Compras pagadas por aclarar;Sí;Acreedora;Balance;Otras cuentas por pagar;Sí;Operación;No;No aplica
2.2;Pasivo no corriente;No;Acreedora;Balance;;No;;No;No aplica
2.2.01;Préstamos a largo plazo;Sí;Acreedora;Balance;Préstamos a largo plazo;No;Financiamiento;No;No aplica
3;Patrimonio;No;Acreedora;Balance;;No;;No;No aplica
3.1;Patrimonio del propietario;No;Acreedora;Balance;;No;;No;No aplica
3.1.01;Capital del propietario;Sí;Acreedora;Balance;Capital;No;Financiamiento;No;No aplica
3.1.02;Aportes del propietario;Sí;Acreedora;Balance;Capital;No;Financiamiento;No;No aplica
3.1.03;Resultados acumulados;Sí;Acreedora;Balance;Resultados acumulados;No;Operación;No;No aplica
3.1.04;Retiros del propietario;Sí;Deudora;Balance;Capital;No;Financiamiento;No;No aplica
3.1.05;Resultado del ejercicio;Sí;Acreedora;Balance;Resultado del ejercicio;No;Operación;No;No aplica
3.1.06;Puente de apertura;Sí;Acreedora;Balance;Capital;No;Financiamiento;No;No aplica
3.1.07;Ajustes de años anteriores;Sí;Acreedora;Balance;Resultados acumulados;No;Operación;No;No aplica
`;
