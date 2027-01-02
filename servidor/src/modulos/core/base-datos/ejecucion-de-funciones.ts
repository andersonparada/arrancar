/**
 * Quién ejecuta cada función `security definer` que no es de disparador (`docs/modulos/diseno-rls-de-core.md`, R-6 §4).
 * Solo lo lee la prueba de inventario; los permisos los dan las migraciones. Firmas como las escribe
 * `oid::regprocedure::text`, en orden alfabético.
 *
 * Una función nueva va a `FUNCIONES_INTERNAS` salvo que el servidor la llame directamente y cumpla todo esto: la empresa o
 * la cuenta salen de `app.empresa_id` o `app.cuenta_id` (sin la variable no devuelve ni cambia nada), filtra por empresa en
 * cada unión y devuelve las columnas mínimas, su migración hace el `revoke … from public` y el `grant`, y una prueba
 * comprueba que lo de otra empresa responde igual que lo inexistente. Las excepciones entre cuentas o empresas se anotan
 * con su motivo junto a la firma.
 */
import { DE_LA_APLICACION_DE_COMPRAS } from './ejecucion-de-funciones-de-compras.js';
import { DE_LA_APLICACION_DE_CULTIVOS, INTERNAS_DE_CULTIVOS } from './ejecucion-de-funciones-de-cultivos.js';
import { DE_LA_APLICACION_DE_FACTURACION_FEL } from './ejecucion-de-funciones-de-facturacion-fel.js';
import { DE_LA_APLICACION_DE_PLANILLA, INTERNAS_DE_PLANILLA } from './ejecucion-de-funciones-de-planilla.js';
import { DE_LA_APLICACION_DE_PRODUCCION, INTERNAS_DE_PRODUCCION } from './ejecucion-de-funciones-de-produccion.js';

const DE_LA_APLICACION_DEL_RESTO: readonly string[] = [
  'bancos.ajustes_que_dependen_del_formato(uuid)',
  'bancos.uso_de_plantillas_de_cheque()',
  'caja_chica.pagado_en_efectivo_al_proveedor(uuid,date,date)',
  // Las de `core` cruzan cuentas o empresas para la sesión, soporte, la bitácora, la auditoría y el correo.
  'core.correos_fallidos_recientes(integer)',
  'core.depurar_auditoria(integer)',
  'core.depurar_correos(integer,integer)',
  // CXC-DG §8: usa la empresa y el usuario de la transacción.
  'core.dueno_vigente_de_la_transaccion()',
  'core.empresa_de_la_sesion(uuid)',
  'core.empresas_del_usuario(uuid)',
  // Cruza empresas a propósito (la contraseña de un dueño de cualquiera): solo responde sí o no.
  'core.es_dueno_vigente(uuid)',
  'core.es_superacceso_de_la_transaccion()',
  'core.estado_de_alta_de_la_cuenta(uuid,text[])',
  'core.nombres_de_empresas(uuid[])',
  'core.pertenencia_del_usuario(uuid,uuid)',
  // SOP-1c: cruza las cuentas de una persona; exige superacceso y solo responde sí o no.
  'core.puede_abrirsele_otra_cuenta(uuid)',
  'core.reservar_cupo_de_correo(text[])',
  'core.resolver_correo(uuid,text,text,text[],integer)',
  'core.resumen_de_cuentas()',
  'core.resumen_de_la_bandeja()',
  'core.rutas_de_archivos_registradas(text[])',
  'core.todas_las_empresas()',
  'core.tomar_correos_pendientes(integer,integer)',
  'core.transaccion_de_superacceso()',
  'cuentas_por_cobrar.autorizadora_de_operacion(uuid)',
  // FEL-C12: ven las notas en trámite de cualquier caja; solo devuelven el cargo cuyo interés ya se pidió.
  'cuentas_por_cobrar.cargos_con_interes_en_nota(uuid[])',
  'cuentas_por_cobrar.continuidad_de_numeracion(uuid,integer)',
  'cuentas_por_cobrar.depositos_de_caja_con_nota(uuid)',
  // VCJ-9 y D1-i: ligar la factura del libro con ventas de cualquier caja; dan y escriben lo de la empresa de la transacción.
  'cuentas_por_cobrar.guardar_regularizacion(uuid,uuid[],date)',
  'cuentas_por_cobrar.soltar_regularizacion(uuid,text)',
  'cuentas_por_cobrar.ventas_del_dia_sin_factura(date,numeric)',
  'cuentas_por_cobrar.guardar_factura_del_dia(uuid,uuid[],date,text)',
  'cuentas_por_cobrar.ventas_para_ligar(uuid[])',
  'cuentas_por_cobrar.ventas_por_ligar(uuid,numeric,date,integer,integer)',
  // VISTA-96-E: la venta y su factura son el mismo respaldo; cruzan cajas y fincas y dan solo ids y números.
  'cuentas_por_cobrar.facturas_de_ventas(uuid[],uuid[])',
  // VCJ-6: ven las ventas de todas las cajas y devuelven un número o un sí o no. Las dos «empresas_con_…» cuentan entre
  // empresas de la cuenta de la transacción, para no desactivar un módulo con ventas por salir en otra de ellas.
  'cuentas_por_cobrar.descargas_pendientes_hasta(date)',
  'cuentas_por_cobrar.empresas_con_caja_encendida(uuid)',
  'cuentas_por_cobrar.empresas_con_formas_certificadoras(uuid)',
  'cuentas_por_cobrar.empresas_con_ventas_sin_factura(uuid)',
  'cuentas_por_cobrar.pedidos_sin_entregar_de_la_conexion(uuid)',
  'cuentas_por_cobrar.empresas_con_mercaderia_sin_salir(uuid)',
  'cuentas_por_cobrar.empresas_con_ventas_por_descargar(uuid)',
  'cuentas_por_cobrar.lineas_sin_factura(date,date)',
  'cuentas_por_cobrar.empresas_que_venden_por_receta(uuid)',
  'cuentas_por_cobrar.menu_con_ventas(uuid)',
  'cuentas_por_cobrar.numeracion_en_uso(uuid)',
  'cuentas_por_cobrar.por_facturar_al(date)',
  'cuentas_por_cobrar.turno_con_el_cheque(uuid[])',
  'cuentas_por_cobrar.ventas_del_dinero_guardado(date,date)',
  'cuentas_por_cobrar.turnos_abiertos_antes_de(date)',
  // PRO-8g: la ve quien lleva los enlaces contables sin tener caja; solo responde sí o no.
  'cuentas_por_cobrar.usa_turnos_de_caja()',
  'cuentas_por_cobrar.vendido_del_menu(uuid)',
  // FEL-C4: si la venta (de cualquier caja) ya tiene cargo; solo responde sí o no.
  'cuentas_por_cobrar.venta_con_cargo(uuid)',
  // FEL-C9: cuántas anulaciones pedidas siguen sin terminar en el mes, para avisar antes de declarar; solo un número.
  'cuentas_por_cobrar.anulaciones_en_tramite(date,date)',
  // FEL-C11: si un saldo viene de una devolución fuera de plazo o de una nota sin terminar; solo responden sí o no.
  'cuentas_por_cobrar.marcas_de_abonos(uuid[])',
  'cuentas_por_cobrar.saldo_marcado_de_la_venta(uuid)',
  'cuentas_por_cobrar.abono_de_nota_por_completar(uuid)',
  'empresas.nombres_de_departamentos(uuid[])',
  'empresas.nombres_de_localidades(uuid[])',
  'ganaderia.animales_del_corte(date)',
  'ganaderia.animales_del_hato(uuid,date)',
  'ganaderia.cabezas_de_lotes_en_fecha(date)',
  'ganaderia.cabezas_sin_peso_al_alta(date)',
  'ganaderia.compra_vigente_del_documento(uuid)',
  // GAN-Ea: el macho puede estar en una finca que el usuario no ve; solo devuelve su especie.
  'ganaderia.especie_del_toro_del_servicio(uuid)',
  'ganaderia.ganado_ajeno(date,date)',
  'ganaderia.hato_en_fecha(date)',
  'ganaderia.hato_por_potrero_en_fecha(date)',
  'ganaderia.historia_reproductiva(date,date)',
  'ganaderia.huevos_recogidos(date,date)',
  'ganaderia.marcar_documento_de_venta_anulado(text,uuid)',
  'ganaderia.movimientos_de_lotes(date,date)',
  'ganaderia.movimientos_del_hato(date,date)',
  'ganaderia.respaldos_de_las_ventas()',
  'inventarios.bodega_en_conteo(uuid)',
  // PRO-0b: lo apartado por pérdidas por aprobar en cualquier bodega, sin montos ni nombres.
  'inventarios.cantidades_apartadas(uuid[])',
  'inventarios.destinos_de_movimientos(uuid[])',
  'inventarios.entradas_del_articulo(uuid)',
  'inventarios.entradas_por_facturar_pendientes(uuid)',
  // ORD-C6: lo recibido sin factura de la empresa de la transacción, para Presupuestos.
  'inventarios.entregas_para_presupuesto()',
  'inventarios.ligas_para_presupuesto()',
  'inventarios.avisos_de_entregas_para_presupuesto()',
  'inventarios.nombres_de_bodegas(uuid[])',
  // MLL-B4: lo que se debe por «Me llegó» a una fecha, de la empresa activa y de todas sus bodegas.
  'inventarios.por_facturar_al(date)',
  'inventarios.recepcion_de_traslado(uuid)',
  'inventarios.reubicar_saldos_iniciales(date)',
  'libro_de_compras.autorizacion_registrada_fuera(uuid)',
  'libro_de_ventas.autorizacion_registrada_fuera(uuid)',
];

/** Las que ejecuta `arrancar_app`. */
export const FUNCIONES_DE_LA_APLICACION: readonly string[] = [
  ...DE_LA_APLICACION_DEL_RESTO,
  ...DE_LA_APLICACION_DE_COMPRAS,
  ...DE_LA_APLICACION_DE_CULTIVOS,
  ...DE_LA_APLICACION_DE_PLANILLA,
  ...DE_LA_APLICACION_DE_FACTURACION_FEL,
  ...DE_LA_APLICACION_DE_PRODUCCION,
];

/** Las que solo llaman otras funciones: `arrancar_app` no las ejecuta. */
export const FUNCIONES_INTERNAS: readonly string[] = [
  ...INTERNAS_DE_CULTIVOS,
  ...INTERNAS_DE_PLANILLA,
  ...INTERNAS_DE_PRODUCCION,
];
