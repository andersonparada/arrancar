import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const MARCAS = ['actualizado_en', 'actualizado_por'];

const COLUMNAS_EDITABLES_DE_PLANTACIONES = [
  'variedad_id',
  'fecha_de_siembra',
  'plantas',
  'distanciamiento',
  'estado',
  'fecha_de_inicio_de_produccion',
  'activo_fijo_id',
  'fecha_de_retiro',
  'causa_de_retiro',
  'observaciones',
  ...MARCAS,
];

const COLUMNAS_EDITABLES_DE_CICLOS = [
  'nombre',
  'variedad_id',
  'destino_id',
  'plantacion_id',
  'asociado_a_ciclo_id',
  'dividido_de_ciclo_id',
  'fecha_de_siembra_planeada',
  'fecha_de_siembra',
  'fecha_de_cosecha_esperada',
  'produccion_esperada',
  'estado',
  'fecha_de_cierre',
  'fecha_de_cierre_revertido',
  'saldo_inicial_en',
  'observaciones',
  'fecha_de_anulacion',
  'anulado_en',
  'anulado_por',
  'motivo_de_anulacion',
  // La configuración de las cosechas que el ciclo copia en su primera cosecha (CU-7f).
  'coproducto_aparte',
  'subproducto_aparte',
  'sin_produccion_esperada',
  'base_de_la_cosecha',
  ...MARCAS,
];

const COLUMNAS_DE_ANULACION = [
  'estado',
  'fecha_de_anulacion',
  'anulado_en',
  'anulado_por',
  'motivo_de_anulacion',
  ...MARCAS,
];

/**
 * Cultivos (`diseno-cultivos.md` §5.18): los catálogos de CU-1 no llevan restricción de privilegios y están
 * clasificados a propósito (`null`). Cada paso que suma tablas de movimiento (ciclos, labores, auxiliar de costos…)
 * suma aquí las suyas con lo que `arrancar_app` nunca debe hacer.
 */
export const RESTRICCIONES_DE_CULTIVOS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'cultivos.cultivos': null,
  'cultivos.variedades': null,
  'cultivos.productos_de_cultivo': null,
  'cultivos.rubros': null,
  'cultivos.tipos_de_labor': null,
  'cultivos.destinos': null,
  'cultivos.jornaleros': null,
  'cultivos.datos_de_insumos': null,
  'cultivos.siembras_de_catalogos': null,
  'cultivos.parcelas_de_plantaciones': null,
  'cultivos.parcelas_de_ciclos': null,
  'cultivos.renglones_de_presupuesto': null,
  'cultivos.producciones_esperadas': null,
  // El auxiliar y el detalle de las labores solo se agregan: anular agrega la fila contraria (§5.16, §5.18).
  'cultivos.costos_del_ciclo': { sin: ['update', 'delete'] },
  'cultivos.costos_de_planilla': { sin: ['update', 'delete'] },
  // Cambiar la gente de una labor de Planilla da de baja el renglón (`vigente`) y agrega el nuevo (§10.2).
  'cultivos.trabajadores_de_labor': { sin: ['delete'], actualizarSolo: ['vigente', ...MARCAS] },
  // Las labores no se borran ni se cambian: solo se anulan.
  'cultivos.labores': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  // Los renglones de una aplicación solo se agregan; los recálculos los escriben solo las funciones `security definer`.
  'cultivos.renglones_de_aplicacion': { sin: ['update', 'delete'] },
  'cultivos.recalculos_de_insumos': { sin: ['insert', 'update', 'delete'] },
  // Una aplicación solo se anula; `costo_total` no está entre las columnas: solo lo cambia la función del recálculo (S-10 d).
  'cultivos.aplicaciones': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  // Lo mismo para lo asignado desde el libro y Bancos.
  'cultivos.asignaciones': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'cultivos.compras_ya_contadas': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  // Los repartos se anulan, y sus líneas solo se agregan.
  'cultivos.repartos': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'cultivos.lineas_de_reparto': { sin: ['update', 'delete'] },
  // Las divisiones se anulan, y sus renglones solo se agregan.
  'cultivos.divisiones_de_ciclo': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'cultivos.renglones_de_division': { sin: ['update', 'delete'] },
  // Las cosechas y las pérdidas se anulan, y sus renglones y parcelas solo se agregan.
  'cultivos.cosechas': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'cultivos.renglones_de_cosecha': { sin: ['update', 'delete'] },
  'cultivos.perdidas': {
    sin: ['delete'],
    actualizarSolo: [...COLUMNAS_DE_ANULACION, 'archivo_id', 'archivo_sha256', 'soporte', 'referencia_del_soporte'],
  },
  'cultivos.perdidas_de_parcelas': { sin: ['update', 'delete'] },
  // Los ajustes de una división (el costo que llega tarde) solo los escribe la función `security definer` del reparto.
  'cultivos.ajustes_de_division': { sin: ['insert', 'update', 'delete'] },
  'cultivos.renglones_de_ajuste_de_division': { sin: ['insert', 'update', 'delete'] },
  // Lo que una división le rebajó al presupuesto del origen solo se agrega.
  'cultivos.rebajas_de_presupuesto': { sin: ['update', 'delete'] },
  // Los cierres de ciclo se revierten (reabrir), nunca se borran.
  'cultivos.cierres_de_ciclo': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  // Lo que el cierre ajustó de la renta en porcentaje solo se agrega.
  'cultivos.ajustes_de_renta_al_cerrar': { sin: ['update', 'delete'] },
  // La foto del deterioro de lo ya salido, a la fecha del cierre: solo se agrega.
  'cultivos.deterioro_por_salida': { sin: ['update', 'delete'] },
  // Los cargos por depreciación también solo se anulan.
  'cultivos.cargos_por_depreciacion': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  // Nadie borra un ciclo ni una plantación con la aplicación (CU-3 suma las funciones que lo hacen con sus comprobaciones);
  // la identidad no se edita (§5.18, S-10).
  'cultivos.plantaciones': { sin: ['delete'], actualizarSolo: COLUMNAS_EDITABLES_DE_PLANTACIONES },
  'cultivos.ciclos': { sin: ['delete'], actualizarSolo: COLUMNAS_EDITABLES_DE_CICLOS },
};
