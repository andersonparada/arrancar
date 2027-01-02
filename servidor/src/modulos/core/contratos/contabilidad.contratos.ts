import { ROLES_DE_CERTIFICACION } from './cuentas-por-cobrar-certificacion.contratos.js';
import { ROLES_DE_INVENTARIO } from './inventarios-roles.contratos.js';
import { ROLES_DE_PRODUCCION } from './produccion-contabilidad.contratos.js';
import { ROLES_DE_SOCIOS } from './socios-contabilidad.contratos.js';
import type { AvisoDeCierreDeModulo } from './aviso-de-cierre.contratos.js';
export type { AvisoDeCierreDeModulo };
export type { PendienteDelEjercicio } from './cierre-de-ejercicio.contratos.js';
/**
 * Contrato de Contabilidad con los demás módulos (ver `mediador.contratos.ts`; diseño en
 * `docs/modulos/diseno-contabilidad.md` §3.9 y §8). Contabilidad hace las preguntas y responde cada módulo activo
 * que tenga algo que decir; sin Contabilidad, nadie las hace. El dinero viaja en centavos enteros y las fechas como
 * `AAAA-MM-DD`.
 */

/** Roles de sistema que una cuenta contable puede cumplir (§3.9). Los módulos los usan sin conocer el plan de cuentas. */
export const ROLES_DE_CUENTA = [
  'proveedores',
  'iva_credito_fiscal',
  'iva_no_acreditable',
  'retencion_por_pagar',
  'gasto_por_concepto',
  'documentos_por_asignar',
  'puente_compras_de_activos',
  'costos_manuales_de_activos',
  'pagos_por_aplicar',
  'saldos_por_regularizar',
  'efectivo_para_pagos',
  'cuenta_bancaria',
  'concepto_bancario',
  'isr_sobre_intereses',
  'fondos_en_transito',
  'apertura_por_regularizar',
  'retenciones_de_apertura',
  'iva_por_rectificar',
  'caja_chica',
  'anticipos_por_liquidar',
  'cuentas_por_cobrar_a_empleados',
  'perdidas_no_deducibles',
  'otros_ingresos',
  'puente_de_apertura',
  'activo_fijo',
  'depreciacion_acumulada',
  'gasto_de_depreciacion',
  'construcciones_en_curso',
  'resultado_en_venta_de_activos',
  'perdida_en_baja_de_activos',
  'iva_debito_fiscal',
  'cuentas_por_cobrar_otras',
  'diferencial_realizado_ganancia',
  'diferencial_realizado_perdida',
  'diferencial_no_realizado_ganancia',
  'diferencial_no_realizado_perdida',
  'isr_gasto_corriente',
  'isr_por_pagar',
  'isr_diferido_resultado',
  'isr_diferido_activo',
  'isr_diferido_pasivo',
  'resultado_del_ejercicio',
  'resultados_acumulados',
  'ajustes_de_ejercicios_anteriores',
  'reserva_legal',
  // Cultivos (`docs/modulos/diseno-cultivos.md` §4.3)
  'cultivos_en_proceso',
  'plantaciones_en_formacion',
  'jornales_por_pagar',
  'costos_agricolas_por_distribuir',
  'perdidas_agricolas',
  'variacion_de_produccion_agricola',
  'costos_agricolas_no_absorbidos',
  'prestaciones_por_pagar',
  'cuotas_patronales_por_pagar',
  'otros_ingresos_de_subproductos',
  'deterioro_de_produccion_agricola',
  'ingresos_por_produccion_en_formacion',
  'renta_en_especie_por_pagar',
  // Planilla (`docs/modulos/diseno-planilla.md` §9.3)
  'planilla_administracion',
  'planilla_ventas',
  'mano_de_obra_de_produccion',
  'mano_de_obra_por_asignar',
  'sueldos_por_pagar',
  'cuotas_de_seguridad_social_por_pagar',
  'isr_de_asalariados_por_pagar',
  'retenciones_a_terceros_por_pagar',
  'provision_aguinaldo',
  'provision_bono_14',
  'provision_vacaciones',
  'provision_indemnizacion',
  'provision_cuotas_omitidas',
  'gasto_no_deducible_de_planilla',
  'efectivo_para_planilla',
  'caja_general_de_planilla',
  'especie_entregada_al_personal',
  'ajustes_de_neto_de_planilla',
  'recuperacion_de_provisiones_laborales',
  'prestamos_y_deudas_de_empleados',
  'cuota_laboral_asumida_por_el_patrono',
  'recuperacion_de_danos',
  ...ROLES_DE_INVENTARIO,
  'clientes',
  'anticipos_de_clientes',
  'ingresos_por_ventas',
  'valores_por_depositar',
  'caja_de_ventas',
  'banco_sin_modulo',
  'iva_retenido_por_acreditar',
  'isr_retenido_por_acreditar',
  'faltantes_de_caja',
  'sobrantes_de_caja',
  'efectivo_en_transito_a_caja',
  'salidas_por_clasificar',
  'gastos_del_dinero_guardado',
  ...ROLES_DE_SOCIOS,
  ...ROLES_DE_CERTIFICACION,
  'capital_del_propietario', // Cierre anual: a dónde va la ganancia de una empresa individual.
  ...ROLES_DE_PRODUCCION,
  // «Compras ya pagadas» (LC-DP).
  'efectivo_de_compras_pagadas',
  'banco_de_compras_pagadas',
  'compras_pagadas_por_aclarar',
] as const;

export type RolDeCuenta = (typeof ROLES_DE_CUENTA)[number];

/**
 * Los permisos que abren una lectura reservada de las líneas contables (P-14): una línea que un módulo marca con uno de
 * ellos muestra su tercero solo a quien lo tiene; los demás ven una referencia fija y los totales. La unidad de trabajo
 * se los pasa a PostgreSQL (`app.lecturas_reservadas`) y cada módulo que declare una nueva lectura reservada lo suma aquí.
 */
export const PERMISOS_DE_LECTURA_RESERVADA: readonly string[] = ['planilla.embargos.ver'];

/** Lo que un módulo marca en una línea de su evento para que Contabilidad la proteja. */
export interface ReservaDeLecturaEnLinea {
  /** El permiso que levanta la reserva (uno de `PERMISOS_DE_LECTURA_RESERVADA`). */
  permiso: string;
  /** Una referencia opaca y fija por documento (por ejemplo `EMB-3F2A9C10`), que no revela nada de su origen. */
  referencia: string;
}

/** Para qué se piden los saldos de los auxiliares. */
export type PropositoDeSaldos = 'apertura' | 'cuadratura';

/** El saldo de un auxiliar para un rol (y su llave, si el rol la lleva). */
export interface LineaDeSaldoDeAuxiliar {
  rol: RolDeCuenta;
  /** La llave del rol (cuenta bancaria, categoría, clase…); `null` si el rol no lleva. */
  llave: string | null;
  terceroId: string | null;
  /** Positivo = deudor, negativo = acreedor. */
  montoCentavos: number;
  etiqueta: string;
  /**
   * De `montoCentavos`, lo que vino de la carga inicial (mismo signo); el resto son movimientos posteriores. Solo en la
   * apertura y solo si el módulo lo separa: es para mostrar, nunca cambia la partida.
   */
  cargaInicialCentavos?: number;
}

export interface SaldosDeAuxiliares {
  nombreDelModulo: string;
  lineas: LineaDeSaldoDeAuxiliar[];
  /** Lo que el módulo no pudo calcular o dejó sin resolver, dicho para el usuario. */
  pendientes: string[];
  /**
   * El módulo reserva sus montos a quien tiene un permiso propio que el operador de la pregunta no trae (p. ej. Planilla,
   * `planilla.montos.ver`): las revisiones que muestran el desglose por módulo no lo incluyen. Las líneas y los totales
   * contables no cambian: quien arma la apertura los ve igual.
   */
  montosReservados?: boolean;
  /**
   * Quien pregunta no ve todos los registros del módulo (alcance por registro) y la respuesta sale incompleta. Trae el
   * mensaje para el usuario, que dice quién puede hacerlo sin nombrar nada de lo que no ve: con él la apertura no se arma.
   */
  alcanceIncompleto?: string;
  /**
   * El módulo dejó de registrar esos roles en la contabilidad (Planilla con `registrar_provisiones = no`) y sus líneas ya no
   * los incluyen: si el mayor de sus cuentas todavía tiene saldo, la revisión del cierre avisa con este mensaje que el
   * contador debe revertirlo.
   */
  saldosPorRevertir?: { roles: RolDeCuenta[]; mensaje: string };
}

/** Una llave que un módulo ofrece para enlazar un rol con una cuenta contable. */
export interface LlaveDeEnlace {
  llave: string;
  nombre: string;
  activo: boolean;
}

/** Base contable y base fiscal de un activo a una fecha (impuesto diferido, fase 2). */
export interface BaseDeActivo {
  activoId: string;
  nombre: string;
  baseContableCentavos: number;
  baseFiscalCentavos: number;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * Si la fecha cae en un período contable abierto. Contabilidad responde; sin Contabilidad (o sin respuesta) la
     * fecha se considera abierta. Bancos y Libro de compras la hacen antes de anular o eliminar.
     */
    'contabilidad.estado_de_la_fecha': {
      datos: { fecha: string };
      respuesta: { abierta: boolean; primerDiaAbierto: string | null; definitiva: boolean } | null;
    };
    /**
     * Lo que la empresa decidió sobre la parte ya salida de un flete o rebaja: Inventarios lo congela en su evento. Sin
     * Contabilidad no hay respuesta.
     */
    'contabilidad.politica_de_inventarios': {
      datos: Record<string, never>;
      respuesta: {
        ajusteDeLoSalido: 'segun_destino' | 'costo_de_ventas';
        ajusteDeLoProducido: 'variacion' | 'cuenta_del_destino';
      } | null;
    };
    /**
     * De esos conceptos de ingreso, cuáles tienen una cuenta distinta de la general donde ya se anotó el ingreso de la
     * venta: Ventas lo avisa al pedir el concepto para su factura (VISTA-96-C). Sin Contabilidad no hay respuesta.
     */
    'contabilidad.conceptos_con_otra_cuenta': {
      datos: { ventaId: string; conceptoIds: string[] };
      respuesta: { conceptoIds: string[] } | null;
    };
    /** Los saldos de cada módulo por rol y llave, a una fecha, para la apertura y las cuadraturas. */
    'contabilidad.saldos_de_auxiliares': {
      /** `diasDeAvisoDelPuente`: desde cuántos días sin recibir una compra es un pendiente (Inventarios). */
      datos: {
        fecha: string;
        proposito: PropositoDeSaldos;
        diasDeAvisoDelPuente?: number;
        /** Solo en la cuadratura: las compras cuya partida se reversó después de `fecha` (CT-ORI-h). */
        comprasReversadasDespues?: string[];
      };
      respuesta: SaldosDeAuxiliares | null;
    };
    /**
     * De los conceptos de Bancos, cuáles van a una cuenta que pide tercero (CT-TER-B): Bancos sugiere indicarlo. Sin
     * Contabilidad no hay respuesta.
     */
    'contabilidad.conceptos_que_piden_tercero': {
      datos: { conceptoIds: string[] };
      respuesta: { conceptoIds: string[] } | null;
    };
    /** Los roles que la empresa ya usa por cómo trabaja (cajas con turno): su cuenta hace falta, no es «si la usa». */
    'contabilidad.roles_en_uso': {
      datos: Record<string, never>;
      respuesta: RolDeCuenta[] | null;
    };
    /** Las llaves de un rol que el módulo ofrece (sus cuentas bancarias, conceptos, clases…). */
    'contabilidad.llaves_de_enlace': {
      datos: { rol: RolDeCuenta };
      respuesta: LlaveDeEnlace[] | null;
    };
    /**
     * De los roles pedidos, cuáles tienen enlace general con una cuenta en la empresa. Cultivos la hace antes de recibir un
     * subproducto como otros ingresos con el ciclo cerrado. Sin Contabilidad activa no hay respuesta (no hay partida).
     */
    'contabilidad.roles_con_enlace': {
      datos: { roles: RolDeCuenta[] };
      respuesta: { conEnlace: RolDeCuenta[] } | null;
    };
    /**
     * La fecha desde la que la empresa lleva su contabilidad en el sistema (`contabilidad.inicios.fecha`). Cultivos la usa
     * para avisar al asignar un costo anterior al inicio y Activos fijos al devolver una línea descartada.
     * `aperturaArmadaEn` (instante ISO) solo va con las aperturas armadas. `null` si Contabilidad está apagada o la
     * empresa no tiene inicio.
     */
    'contabilidad.fecha_de_inicio': {
      datos: Record<string, never>;
      respuesta: { fecha: string; aperturaArmadaEn?: string } | null;
    };
    /**
     * Lo que cada módulo quiere que vea quien revisa o cierra un mes (hoy, Planilla: las condonaciones sin planilla
     * aprobada). Avisa; con `pideMotivo`, además exige motivo para cerrar.
     */
    'contabilidad.revisar_cierre': {
      datos: { desde: string; hasta: string; fechaDeInicio: string };
      respuesta: AvisoDeCierreDeModulo[] | null;
    };
    /** Fase 2: base contable y fiscal por activo a la fecha. */
    'contabilidad.bases_fiscales_y_contables': {
      datos: { fecha: string };
      respuesta: { activos: BaseDeActivo[] } | null;
    };
  }
}
