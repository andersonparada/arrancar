/*
 * Las cuentas de resultados de la nomenclatura sugerida, con las columnas de `nomenclatura-de-balance.ts`. 5.1.18 es
 * deudora aunque reciba abonos: acreedora, el sistema la tomaría como ingreso y no admitiría la producción propia; lo
 * mismo 5.4.05. Las de ganado y las de renta de tierra (4.2.08 y 5.2.06) no traen enlace: se hacen a mano.
 */
export const CUENTAS_DE_INGRESOS = `
4;Ingresos;No;Acreedora;Resultados;;No;;No;No aplica
4.1;Ventas;No;Acreedora;Resultados;;No;;No;No aplica
4.1.01;Ventas;Sí;Acreedora;Resultados;Ingresos ordinarios;No;;No;No aplica
4.1.02;Ventas de ganado;Sí;Acreedora;Resultados;Ingresos ordinarios;No;;No;No aplica
4.2;Otros ingresos;No;Acreedora;Resultados;;No;;No;No aplica
4.2.01;Otros ingresos;Sí;Acreedora;Resultados;Otros ingresos;No;;No;No aplica
4.2.02;Intereses ganados;Sí;Acreedora;Resultados;Ingresos financieros;No;;No;Renta de capital
4.2.03;Sobrantes de caja;Sí;Acreedora;Resultados;Otros ingresos;No;;No;No aplica
4.2.04;Subproductos y cosecha de plantaciones en formación;Sí;Acreedora;Resultados;Otros ingresos;No;;No;No aplica
4.2.05;Resultado en venta de activos;Sí;Acreedora;Resultados;Otros ingresos;No;;No;No aplica
4.2.06;Ganancia cambiaria realizada;Sí;Acreedora;Resultados;Diferencial cambiario;No;;No;No aplica
4.2.07;Ganancia cambiaria no realizada;Sí;Acreedora;Resultados;Diferencial cambiario;No;;No;No aplica
4.2.08;Renta de tierra cobrada;Sí;Acreedora;Resultados;Otros ingresos;No;;No;No aplica
`;

export const CUENTAS_DE_COSTOS_Y_GASTOS = `
5;Costos y gastos;No;Deudora;Resultados;;No;;No;No aplica
5.1;Costos y gastos de operación;No;Deudora;Resultados;;No;;No;No aplica
5.1.01;Costo de ventas;Sí;Deudora;Resultados;Costo de ventas;No;;No;Deducible
5.1.02;Gastos generales;Sí;Deudora;Resultados;Gastos de administración;No;;No;Deducible
5.1.03;Sueldos y cargas de administración;Sí;Deudora;Resultados;Gastos de administración;No;;No;Deducible
5.1.04;Faltantes de caja;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.1.05;Pérdidas y gastos no deducibles;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.1.06;Mano de obra de producción;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.1.07;Sueldos y cargas de ventas;Sí;Deudora;Resultados;Gastos de venta;No;;No;Deducible
5.1.08;Consumo de insumos y materiales;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.1.09;Faltantes de inventario con soporte;Sí;Deudora;Resultados;Otros gastos;No;;No;Deducible
5.1.10;Deterioro de inventarios;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.1.11;Donaciones y muestras;Sí;Deudora;Resultados;Gastos de venta;No;;No;No deducible
5.1.12;Depreciaciones;Sí;Deudora;Resultados;Gastos de administración;No;;No;Deducible
5.1.13;Pérdida en baja de activos;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.1.14;Gastos de planilla no deducibles;Sí;Deudora;Resultados;Gastos de administración;No;;No;No deducible
5.1.15;Comisiones y cargos del banco;Sí;Deudora;Resultados;Gastos financieros;No;;No;Deducible
5.1.16;Intereses de préstamos;Sí;Deudora;Resultados;Gastos financieros;No;;No;Deducible
5.1.17;Impuesto mensual sobre ventas;Sí;Deudora;Resultados;Gastos de administración;No;;No;No aplica
5.1.18;Producción propia trasladada a bodega;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.1.19;Productos entregados al personal (contrapartida);Sí;Acreedora;Resultados;Gastos de administración;No;;No;Deducible
5.1.20;Ajustes del neto de planilla;Sí;Deudora;Resultados;Gastos de administración;No;;No;No deducible
5.1.21;Mano de obra pasada a producción;Sí;Acreedora;Resultados;Costo de producción;No;;No;Deducible
5.1.22;Gastos indirectos pasados a producción;Sí;Acreedora;Resultados;Costo de producción;No;;No;Deducible
5.1.23;Variación de producción;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.1.24;Merma normal de inventario;Sí;Deudora;Resultados;Costo de ventas;No;;No;Deducible
5.2;Costos y pérdidas de cultivos;No;Deudora;Resultados;;No;;No;No aplica
5.2.01;Pérdidas agrícolas con acta;Sí;Deudora;Resultados;Otros gastos;No;;No;Deducible
5.2.02;Pérdidas agrícolas sin acta;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.2.03;Variación de la producción agrícola;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.2.04;Costo de tierra sin sembrar;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.2.05;Deterioro de la cosecha guardada;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.2.06;Renta de tierra sin factura;Sí;Deudora;Resultados;Costo de producción;No;;No;No deducible
5.3;Pérdidas cambiarias;No;Deudora;Resultados;;No;;No;No aplica
5.3.01;Pérdida cambiaria realizada;Sí;Deudora;Resultados;Diferencial cambiario;No;;No;Deducible
5.3.02;Pérdida cambiaria no realizada;Sí;Deudora;Resultados;Diferencial cambiario;No;;No;No deducible
5.4;Costos y pérdidas de ganado;No;Deudora;Resultados;;No;;No;No aplica
5.4.01;Costo del ganado vendido;Sí;Deudora;Resultados;Costo de ventas;No;;No;Deducible
5.4.02;Alimento, medicina y crianza;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
5.4.03;Pérdida de ganado con soporte;Sí;Deudora;Resultados;Otros gastos;No;;No;Deducible
5.4.04;Pérdida de ganado sin soporte;Sí;Deudora;Resultados;Otros gastos;No;;No;No deducible
5.4.05;Nacimientos y ajuste de valor del hato;Sí;Deudora;Resultados;Costo de producción;No;;No;Deducible
6;Impuesto sobre la renta;No;Deudora;Resultados;;No;;No;No aplica
6.1;Impuesto del ejercicio;No;Deudora;Resultados;;No;;No;No aplica
6.1.01;ISR del ejercicio;Sí;Deudora;Resultados;Impuesto sobre la renta;No;;No;No deducible
6.1.02;ISR sobre intereses;Sí;Deudora;Resultados;Impuesto sobre la renta;No;;No;Renta de capital
`;
