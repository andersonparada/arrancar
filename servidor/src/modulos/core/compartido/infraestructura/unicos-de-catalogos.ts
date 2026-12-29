import { UNICOS_DE_CUADRILLAS } from './errores-de-cuadrillas.js';
import { UNICOS_DE_PRESUPUESTOS } from './errores-de-presupuestos.js';

/** Un valor repetido en una columna única: lo que se le dice al usuario y el campo del formulario que lo causó. */
interface UnicoRepetido {
  mensaje: string;
  campo: string;
}

/** Únicos de Inventarios y de las clases de activos: el mensaje y el campo dicen qué columna choca. */
export const UNICOS_DE_CATALOGOS: Readonly<Record<string, UnicoRepetido>> = {
  ...UNICOS_DE_CUADRILLAS,
  ...UNICOS_DE_PRESUPUESTOS,
  articulos_codigo_unico: { mensaje: 'Ya existe un artículo con ese código.', campo: 'codigo' },
  articulos_nombre_unico: { mensaje: 'Ya existe un artículo con ese nombre.', campo: 'nombre' },
  articulos_codigo_de_barras_unico: {
    mensaje: 'Ya existe un artículo con ese código de barras.',
    campo: 'codigoDeBarras',
  },
  bodegas_codigo_unico: { mensaje: 'Ya existe una bodega con ese código.', campo: 'codigo' },
  bodegas_nombre_unico: { mensaje: 'Ya existe una bodega con ese nombre.', campo: 'nombre' },
  cajas_nombre_unico: { mensaje: 'Ya existe una caja con ese nombre.', campo: 'nombre' },
  categorias_nombre_unico: { mensaje: 'Ya existe una categoría con ese nombre.', campo: 'nombre' },
  recetas_nombre_activo_unico: { mensaje: 'Ya hay una receta activa con ese nombre.', campo: 'nombre' },
  recetas_articulo_activo_unico: { mensaje: 'Ese producto ya tiene una receta activa.', campo: 'articuloId' },
  versiones_vigencia_unica: { mensaje: 'Ya hay una versión que rige desde esa fecha.', campo: 'vigenteDesde' },
  unidades_nombre_unico: { mensaje: 'Ya existe una unidad con ese nombre.', campo: 'nombre' },
  unidades_simbolo_unico: { mensaje: 'Ya existe una unidad con ese símbolo.', campo: 'simbolo' },
  lotes_codigo_unico: { mensaje: 'Ya existe un lote con ese código en este artículo.', campo: 'codigo' },
  clases_nombre_unico: { mensaje: 'Ya existe una clase de activo con ese nombre.', campo: 'nombre' },
  tipos_de_parcela_nombre_unico: { mensaje: 'Ya existe un tipo de parcela con ese nombre.', campo: 'nombre' },
  mediciones_fecha_unica: {
    mensaje: 'Ya hay una medición vigente de esa parcela con esa fecha: anúlela o use otra fecha.',
    campo: 'vigenteDesde',
  },
  parcelas_codigo_unico: { mensaje: 'Ya existe una parcela con ese código.', campo: 'codigo' },
  parcelas_nombre_unico: {
    mensaje: 'Ya existe una parcela con ese nombre en esa localidad.',
    campo: 'nombre',
  },
  medios_de_pago_nombre_unico: { mensaje: 'Ya existe un medio de pago con ese nombre.', campo: 'nombre' },
  conceptos_de_caja_nombre_unico: { mensaje: 'Ya existe un concepto de caja con ese nombre.', campo: 'nombre' },
  productos_nombre_unico: { mensaje: 'Ya existe un producto con ese nombre.', campo: 'nombre' },
  productos_codigo_unico: { mensaje: 'Ya existe un producto con ese código.', campo: 'codigo' },
  formas_de_venta_nombre_unico: { mensaje: 'Ya existe una forma de venta con ese nombre.', campo: 'nombre' },
  numeraciones_de_control_nombre_unico: {
    mensaje: 'Ya existe una numeración de control con ese nombre.',
    campo: 'nombre',
  },
  numeraciones_de_control_prefijo_unico: {
    mensaje: 'Ese prefijo ya lo usa otra numeración de control de la empresa, activa o no.',
    campo: 'prefijo',
  },
  numeraciones_una_activa: {
    mensaje: 'Ya hay una numeración de control activa para ese documento, forma y caja.',
    campo: 'nombre',
  },
  formas_por_caja_predeterminada_unica: {
    mensaje: 'Esa caja ya tiene otra forma de venta predeterminada.',
    campo: 'cajas',
  },
  instalaciones_nombre_unico: { mensaje: 'Ya existe una instalación con ese nombre en esa finca.', campo: 'nombre' },
  fierros_nombre_unico: { mensaje: 'Ya existe un fierro con ese nombre.', campo: 'nombre' },
  fierros_numero_de_registro_unico: {
    mensaje: 'Ya existe un fierro con ese número de registro.',
    campo: 'numeroDeRegistro',
  },
  razas_nombre_unico: { mensaje: 'Ya existe una raza con ese nombre en esa especie.', campo: 'nombre' },
  productos_sanitarios_nombre_unico: { mensaje: 'Ya existe un producto sanitario con ese nombre.', campo: 'nombre' },
  productos_sanitarios_articulo_unico: {
    mensaje: 'Ese artículo ya está ligado a otro producto sanitario.',
    campo: 'articuloId',
  },
  establecimientos_localidad_unico: { mensaje: 'Esa finca ya tiene un establecimiento.', campo: 'localidadId' },
  establecimientos_cue_unico: { mensaje: 'Ya existe un establecimiento con ese CUE.', campo: 'cue' },
  lotes_de_ganado_codigo_unico: { mensaje: 'Ya existe un lote con ese código.', campo: 'codigo' },
  pesajes_animal_fecha_unico: { mensaje: 'El animal ya tiene un pesaje en esa fecha.', campo: 'fecha' },
  partos_madre_fecha_vigente_unico: { mensaje: 'La hembra ya tiene un parto vigente en esa fecha.', campo: 'fecha' },
  pesajes_de_lote_lote_fecha_unico: { mensaje: 'El lote ya tiene un pesaje en esa fecha.', campo: 'fecha' },
  ordenos_finca_fecha_turno_especie_unico: {
    mensaje: 'Esa finca ya tiene un ordeño de esa especie en ese día y turno: corríjalo en vez de repetirlo.',
    campo: 'turno',
  },
  controles_lecheros_hembra_fecha_unico: {
    mensaje: 'La hembra ya tiene un control lechero en esa fecha.',
    campo: 'fecha',
  },
  animales_arete_en_hato: {
    mensaje: 'Ese arete ya existe en el hato de la empresa.',
    campo: 'arete',
  },
  animales_diio_en_hato: { mensaje: 'Ese DIIO ya existe en el hato de la empresa.', campo: 'diio' },
  conceptos_de_planilla_codigo_unico: { mensaje: 'Ya existe un concepto con ese código.', campo: 'codigo' },
  conceptos_de_planilla_nombre_unico: { mensaje: 'Ya existe un concepto con ese nombre.', campo: 'nombre' },
  puestos_nombre_unico: { mensaje: 'Ya existe un puesto con ese nombre.', campo: 'nombre' },
  fiestas_locales_anual_unica: {
    mensaje: 'Esa localidad ya tiene su fiesta anual: cámbiela, o registre una fiesta de una sola fecha.',
    campo: 'localidadId',
  },
  fiestas_locales_fecha_unica: { mensaje: 'Esa localidad ya tiene una fiesta en esa fecha.', campo: 'fecha' },
  asuetos_de_empresa_anual_unico: {
    mensaje: 'Ya hay un asueto de la empresa activo ese día en esa localidad (o en todas): cámbielo o inactívelo.',
    campo: 'dia',
  },
  asuetos_de_empresa_fecha_unica: {
    mensaje: 'Ya hay un asueto de la empresa activo en esa fecha en esa localidad (o en todas).',
    campo: 'fecha',
  },
  grupos_de_pago_codigo_unico: { mensaje: 'Ya existe un grupo de pago con ese código.', campo: 'codigo' },
  grupos_de_pago_nombre_unico: { mensaje: 'Ya existe un grupo de pago con ese nombre.', campo: 'nombre' },
  trabajadores_tercero_unico: {
    mensaje: 'Esa persona ya está registrada como trabajadora de la empresa.',
    campo: 'terceroId',
  },
  trabajadores_codigo_unico: { mensaje: 'Ya existe un trabajador con ese código.', campo: 'codigo' },
  trabajadores_afiliacion_unica: {
    mensaje: 'Ese número de afiliación al IGSS ya es de otro trabajador.',
    campo: 'numeroDeAfiliacion',
  },
  // Solo dicen que el código está en uso en la empresa: no revelan la localidad ni otro dato (S-13 c).
  ciclos_codigo_unico: { mensaje: 'Ese código ya está en uso en la empresa.', campo: 'codigo' },
  plantaciones_codigo_unico: { mensaje: 'Ese código ya está en uso en la empresa.', campo: 'codigo' },
  ciclos_una_formacion_por_plantacion: {
    mensaje: 'La plantación ya tiene su ciclo de formación.',
    campo: 'plantacionId',
  },
  cuentas_codigo_unico: { mensaje: 'Ya existe una cuenta con ese código.', campo: 'codigo' },
  cuentas_nombre_unico: {
    mensaje: 'Ya existe una cuenta con ese nombre bajo la misma cuenta superior.',
    campo: 'nombre',
  },
};

/** Los mensajes por restricción, para sumarlos a los demás. */
export const MENSAJES_DE_UNICOS_DE_CATALOGOS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(UNICOS_DE_CATALOGOS).map(([restriccion, { mensaje }]) => [restriccion, mensaje]),
);

/** Los campos por restricción, para sumarlos a los demás. */
export const CAMPOS_DE_UNICOS_DE_CATALOGOS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(UNICOS_DE_CATALOGOS).map(([restriccion, { campo }]) => [restriccion, campo]),
);
