# Diseño de Ganadería — arquitecto de datos, 2026-12-02

_Agente `arquitecto-de-datos`. Base contable, fiscal y sanitaria: «Dictamen contable y fiscal: módulo Ganadería»
(contador-guatemala, 2026-12-02; en adelante **el dictamen**, con sus secciones §0 a §9 y sus decisiones G-1 a G-14).
Aterriza el punto 9 de `docs/HOJA-DE-RUTA.md` («Parcelas primero… y después Ganadería y Cultivos») y la idea de
`docs/PLAN.md` (sección «Ganado»: arete numerado, fierro por empresa, vacas de cría y de ordeño, reproducción, ordeño,
pesajes, sanidad y planes de levante). Lo que el arquitecto no comparte del dictamen, o que el código ya resolvió de otra
forma, va marcado **[corrige el dictamen]** y está en §18 para que lo valide el contador._

**Adenda del 2026-12-02 (§22):** cerdos, ovejas y cabras, aves y caballos y mulas entran como **segunda fase** del mismo
módulo; la primera fase deja listas las tablas (§22.4).

**Nada de esto se programa hasta que el usuario responda §17.** El primer paso (GAN-1) no espera ninguna respuesta salvo
GP-1 (separar la fase operativa de la de valoración).

**Revisado el 2026-12-02** por `contador-guatemala` («correcto con ajustes»: GA-1 de GAN-1 a GAN-8 se puede programar;
GAN-9 espera las correcciones de altas y bajas, ya aplicadas aquí) y por `seguridad` (alcance por finca en las tablas
hijas, escuchas, privilegios, permisos por acción, precios). Lo aplicado está en §20.

Ganadería es un **módulo de rubro** activable. No supone régimen de IVA o ISR ni que la empresa sea agente de retención:
**no calcula impuestos** (dictamen §4, «Consecuencia para el diseño»). Genera hechos físicos (altas, bajas, pesos, leche)
y, cuando hay un documento fiscal, lo **liga** en lugar de capturarlo otra vez (G-8). Ningún módulo general depende de él.

**Ya decidido y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| Orden | Parcelas (ya programado) antes de Ganadería y Cultivos; los generales no dependen de ellos | `HOJA-DE-RUTA.md` punto 9 |
| Finca = localidad | La finca es una **localidad** de Empresas; el potrero es una **parcela** de Parcelas | `diseno-parcelas.md` §3.2 |
| Alcance | `ALCANCE_DE_LOCALIDADES` (`empresas.localidades.ver-todas`) filtra lo que ve un encargado de finca; Parcelas ya lo usa | `diseno-parcelas.md` §5.3, §10.1 |
| Inventarios | No lleva ganado por cabeza; tiene reservado el destino `otro_modulo` para Ganadería | `diseno-inventarios.md` §3.7 |
| Activos fijos | Solo «semoviente de trabajo» y «reproductor» al costo con depreciación fiscal; el hato y el valor razonable, en Ganadería | `diseno-activos-fijos.md` (AF-P9 b); dictamen §1 |
| Contabilidad | Por eventos del registro del core (`PublicadorDeEventos`, CT-P2 C) y roles de enlace; las cuentas de rubro las aportan los módulos de rubro | `diseno-contabilidad.md` §3.2, §3.9 |
| Ventas | Un solo módulo «Ventas y cobros» (`cuentas-por-cobrar`) con formas FEL y de control | `diseno-ventas-y-caja.md` §24 |
| Llaves entre esquemas | Hacia `core`, `empresas`, el `dependeDe` (directo o transitivo) y el `usaTablasDe` | `PLAN.md` §3.2 |
| Configuración | Solo niveles empresa e instalación, en el `modulo.ts` | Encargo |

## 0. La propuesta en una página

- **Un módulo nuevo**, `ganaderia` (esquema `ganaderia`), con `dependeDe: ['parcelas']` (y por él `terceros`) y
  `usaTablasDe: ['libro-de-compras', 'inventarios']` (llaves opcionales hacia líneas del libro y artículos). No importa
  código de ningún otro módulo.
- **Dos fases** (G-1, GP-1): **GA-1 operativa** (hato, identificación, ubicación, reproducción, pesajes, sanidad, leche,
  altas y bajas, reportes físicos) y **GA-2 valoración y contabilidad** (costo por lote y animal, prorrateo, eventos
  contables, valor razonable, conciliaciones). GA-1 se puede programar ya; GA-2 espera G-2 a G-10 y lo que el contador dejó
  sin confirmar (dictamen §8).
- **El animal** es el centro: arete de la finca (obligatorio, salvo el ternero recién nacido), DIIO oficial opcional,
  fierros con historial, especie, sexo, raza, madre y padre, y **tres ejes separados** (dictamen §6): **propósito**
  (cría, leche, doble propósito, engorde, trabajo), **categoría** por edad y sexo (ternero, destete, novillo, novilla,
  vaca, toro…; por especie, §22.3) con **historial** de vigencias, y la **clase contable** (consumible o productor), que no se guarda en
  GA-1 y se deriva en GA-2.
- **Lotes** de manejo con meta (los **planes de levante**: peso meta, GDP meta, fecha objetivo). Un animal está en un lote
  a la vez o en ninguno (G-4 c). Las existencias se cuentan siempre **por cabeza**.
- **Ubicación** por animal con vigencias sin traslape (localidad obligatoria, potrero opcional) y **traslados** con guía
  de movilización cuando salen de la finca (G-13, campo con aviso).
- **Eventos** en tablas propias con tipos y checks (no un `jsonb`): pesajes (y pesaje de lote), servicios, diagnósticos de
  preñez, partos (que crean las crías), lactancias y secados, aplicaciones sanitarias con **retiro** de leche y carne
  (G-14), ordeños del día con **destinos** de la leche (G-12) y control lechero por vaca opcional. Una **jornada** agrupa
  la captura en serie en la manga (pesar 80 animales seguidos desde el celular).
- **Altas y bajas**: inventario inicial, nacimiento, compra, otra; venta, muerte, robo, extravío, consumo interno,
  donación. La compra se **liga** a la línea del Libro de compras y la venta al documento de venta (sin capturar dos veces;
  aviso si falta; la sugerencia de factura especial solo en régimen general). La muerte exige **causa** y admite soporte
  (acta notarial, informe veterinario, certificación de denuncia, orden del MAGA) con aviso de «posible no deducible del
  ISR y, en régimen general, posible IVA por faltante» (G-9; Ley del IVA art. 3 num. 7). Las bajas se **anulan**, nunca
  se borran. La permuta se registra como venta más compra (§3.9).
- **Propiedad del animal** (§3.10): propio, de un tercero (pastaje) o en sociedad («a medias»); solo lo propio cuenta en
  las existencias fiscales. **Cierre de Ganadería** (§3.11): una fecha antes de la cual no se tocan altas, bajas ni
  categorías ya informadas. **Conteo físico** del hato con su reporte de diferencias (§3.12).
- **Integraciones** por el mediador y el bus: lee la parcela con `parcelas.obtener_parcela_en_fecha`, rechaza inactivar un
  potrero ocupado, descarga medicinas y alimento de Inventarios por una orden nueva (paso GAN-10, depende de la adenda de
  Inventarios), avisa del reproductor ligado a Activos fijos y publica sus hechos en el registro de eventos del core para que
  Contabilidad los tome en GA-2.
- **Celular primero**: buscar por arete con teclado numérico, «Manga» (jornada en serie), «Ordeño del día» y «Mover
  lote» en tres toques. Todo con conexión (GP-2), con clave de idempotencia para los reintentos.
- **Fuera de GA-1**: valoración y partidas (GA-2), plan sanitario con recordatorios, genealogía e índices genéticos,
  conexión con SINART/Trazar Agro, lectores RFID y básculas, otras especies (segunda fase, §22), captura sin conexión (GP-2 b).

## 1. Lo encontrado en el código y la base (verificado contra `main` el 2026-12-02)

1. **Módulos en `main`**: `core`, `empresas`, `terceros`, `bancos`, `libro-de-compras`, `libro-de-ventas`,
   `cuentas-por-pagar`, `caja-chica`, `cuentas-por-liquidar`, `activos-fijos`, `inventarios`, `multimoneda`,
   `contabilidad`, `parcelas`, `cuentas-por-cobrar`. Ventas y cobros (VCJ y CXC) está **sin unir** (ramas del 2026-11-30,
   `pendientes-ventas-y-cobros-2026-11-30.md`); en particular VCJ-3 (columnas `modulo_de_origen` y
   `documento_de_origen_id` en `inventarios.documentos`) aún no está en `main`.
2. **Parcelas** (`parcelas/modulo.ts`, `dependeDe: ['terceros']`) tiene los únicos `parcelas_id_empresa_unico (id,
   empresa_id)` y `parcelas_id_empresa_localidad_unico (id, empresa_id, localidad_id)`: el segundo permite exigir **por
   llave** que el potrero sea de la localidad del animal. `core/contratos/parcelas.contratos.ts` ya declara la orden
   `parcelas.obtener_parcela_en_fecha` y los avisos `parcela_por_inactivar`, `parcela_por_eliminar`, `uso_por_cerrar` y
   `superficie_por_cambiar`. **No existe** el aviso `parcelas.parcela_guardada` con secciones (§9.1 de su diseño lo
   proponía; no se programó): Ganadería guarda los datos del potrero en su propia tabla (§5.6).
3. **Localidades** (`empresas.localidades`): único `localidades_id_empresa_unico`; ya tienen `establecimiento_sat`
   (código de establecimiento de la SAT), **no** un código sanitario. Las localidades no aceptan secciones de otros
   módulos (solo `empresas.empresa_guardada`).
4. **Inventarios**: `DESTINOS_DE_SALIDA = ['gasto', 'obra_de_activo_fijo', 'mantenimiento_de_activo_fijo',
   'consumo_interno']`; `otro_modulo` sigue **reservado** (no está en el `check`). `inventarios.articulos` tiene
   `articulos_id_empresa_unico`. Las órdenes `registrar_salida_por_venta` y compañía llegan con VCJ-3.
5. **Libro de compras**: las líneas (`libro_de_compras.lineas_de_documento`) tienen `es_activo_fijo` y `es_inventario`
   (un solo destino del costo) y el único `lineas_de_documento_llave_unica (id, documento_id, empresa_id)`, destino posible
   de una llave compuesta. Orden `libro-de-compras.regimen_en_la_fecha` para leer el régimen vigente.
6. **Activos fijos**: `activos_id_empresa_unico`; clase `reproductores` con `valor_como_ganado_comun`. La orden
   `activos-fijos.dar_de_baja` para los módulos de rubro está **reservada** (R-8 de su diseño), no programada.
7. **Contabilidad**: plan con `activos_biologicos`, `costo_de_produccion` y `cambio_en_valor_razonable_de_activos_biologicos`;
   los roles se buscan por enlace (`contabilidad.enlaces`) y cada módulo da sus llaves con `contabilidad.llaves_de_enlace`.
8. **Mediador**: `enviar` lanza `ModuloNoDisponible` si el módulo que atiende la orden no está activo en la cuenta;
   `avisar` salta a los inactivos. Ganadería pregunta solo a módulos que pueden estar apagados con esa regla en mente.
9. **Privilegios**: `RESTRICCIONES_DE_PRIVILEGIOS` clasifica las tablas de `core` y las de los módulos que lo piden;
   Ventas y cobros ya clasifica las suyas (`core/base-datos/restricciones-de-ventas-y-cobros.ts`, con `null` para las que
   no restringe). Ganadería hace lo mismo (§5.20). **[corregido por `seguridad`]**
12. **Período cerrado**: la orden `contabilidad.estado_de_la_fecha` ya existe (responde `abierta`, `primerDiaAbierto`,
    `definitiva`; sin Contabilidad, la fecha se toma por abierta). Libro de compras tiene su propio cierre
    (`libro-de-compras.periodos.declarar` / `.reabrir`). Ganadería no tiene ninguno todavía (§3.11).
13. **Descarga de archivos**: `core/compartido/http/enviar-documento.ts` arma `Content-Disposition: inline;
    filename="${archivo.nombre}"` sin codificar (corregido en GAN-AR, §16).
10. **Auditoría**: `AccionAuditada` incluye `eliminar`, `anular`, `corregir`, `autorizar`, `cerrar`, `reabrir`, `quitar`,
    `adjuntar`; no hace falta ninguna acción nueva.
11. **Base de desarrollo (solo leída)**: no hay esquema `ganaderia` ni datos que convertir.

## 2. Alcance

| Entra en GA-1 (operativa) | No entra (y dónde va) |
|---|---|
| Establecimientos ganaderos por localidad (CUE, inscripción, georreferencia ante la SAT) | Conexión con SINART o Trazar Agro (v2, cuando el MAGA publique sus manuales; dictamen §5.2) |
| Fierros de la empresa con registro; fierro del animal con historial | Imagen y documento del fierro: paso de archivos GAN-AR, tras la revisión de `seguridad` |
| Animales: arete, DIIO, nombre, especie, sexo, raza, madre, padre, propósito, categoría con historial, registro genealógico | Genealogía de varias generaciones, índices genéticos, catálogos de toros de inseminación (v2) |
| Lotes y planes de levante (meta de peso, GDP, fecha) | Raciones y formulación de dietas (v2) |
| Ubicación por animal (finca y potrero), traslados con guía, ocupación y carga animal (UA/ha) | Rotación planificada de potreros, aforos de pasto (v2) |
| Pesajes individuales y de lote, GDP | Lectura directa de básculas y bastones RFID (v2) |
| Servicios, diagnósticos, partos, abortos, lactancias, secados, destetes | Sincronización de celos, transferencia de embriones detallada (solo como tipo de servicio) |
| Sanidad: productos con días de retiro, aplicaciones individuales y en serie, retiros vigentes, forzar con permiso | Plan sanitario con calendario y recordatorios (v2, con el módulo de Tareas) |
| Leche: ordeño del día con destinos (venta, terneros, consumo, descarte por retiro, merma), entregas por comprador, control lechero por vaca (GP-6) | Calidad de leche (grasa, sólidos, conteo de células) y liquidación de la planta (v2) |
| Altas (inventario inicial, nacimiento, compra, otra) y bajas (venta, muerte, robo, extravío, consumo, donación) con soporte y liga a los documentos fiscales | Facturar o calcular impuestos: Ventas y cobros y Libro de compras |
| Descarga de medicinas y alimento desde Inventarios (paso GAN-10) | Costo de esos consumos al lote o al animal: GA-2 |
| Propiedad del animal (propio, de tercero, en sociedad) y establecimientos ajenos (§3.10) | Cobro del pastaje a terceros: lo factura Ventas y cobros (servicio gravado) |
| Cierre de Ganadería (§3.11) y conteo físico con diferencias (§3.12) | — |
| Reportes físicos (§13) y Excel de lo administrativo (§14) | Reportes en valor, conciliación NIIF 34.7/34.10, existencias valuadas para la SAT: GA-2 |
| — | **GA-2**: costo, prorrateo, eventos contables, depreciación de productoras, valor razonable, base fiscal (§10) |

## 3. Modelo

### 3.1 Qué es cada cosa

| Concepto | Qué es | Dónde vive |
|---|---|---|
| **Establecimiento** | La finca vista por el MAGA y la SAT: localidad con su CUE, su inscripción y su georreferencia | `ganaderia.establecimientos` |
| **Fierro** | Marca registrada de la empresa (puede tener varias) | `ganaderia.fierros` |
| **Raza** | Catálogo por empresa con semilla | `ganaderia.razas` |
| **Producto sanitario** | Vacuna, desparasitante, antibiótico… con dosis sugerida y **días de retiro** de leche y carne | `ganaderia.productos_sanitarios` |
| **Potrero** | Datos ganaderos de una parcela (pasto, agua, capacidad) | `ganaderia.potreros` |
| **Animal** | Un semoviente identificado, desde su alta hasta su baja | `ganaderia.animales` |
| **Categoría del animal** | Categoría y propósito vigentes entre dos fechas | `ganaderia.categorias_de_animales` |
| **Cambio de identificación** | Arete o DIIO reemplazado (se perdió, se reareteó) | `ganaderia.cambios_de_identificacion` |
| **Fierro del animal** | Fierro propio o ajeno que lleva el animal desde una fecha | `ganaderia.fierros_de_animales` |
| **Lote** | Grupo de manejo; con metas es un plan de levante | `ganaderia.lotes` |
| **Pertenencia a lote** | Animal en un lote entre dos fechas | `ganaderia.animales_en_lotes` |
| **Traslado** | Movimiento de uno o varios animales de finca o de potrero | `ganaderia.traslados` |
| **Ubicación** | Dónde estuvo el animal entre dos fechas | `ganaderia.ubicaciones` |
| **Jornada** | Captura en serie (manga, vacunación, palpación) | `ganaderia.jornadas` |
| **Pesaje** | Peso de un animal o de un lote en una fecha | `ganaderia.pesajes`, `ganaderia.pesajes_de_lote` |
| **Servicio** | Monta, inseminación o transferencia | `ganaderia.servicios` |
| **Diagnóstico** | Palpación o ecografía (preñada o vacía) | `ganaderia.diagnosticos` |
| **Parto** | Parto, aborto o nacido muerto; crea las crías vivas | `ganaderia.partos` |
| **Lactancia** | Del parto al secado | `ganaderia.lactancias` |
| **Aplicación sanitaria** | Producto aplicado a un animal, con su retiro | `ganaderia.aplicaciones` |
| **Ordeño** | Leche del día y turno de una finca, con destinos | `ganaderia.ordenos` |
| **Entrega de leche** | Litros que se lleva un comprador | `ganaderia.entregas_de_leche` |
| **Control lechero** | Litros de una vaca en un día (opcional, GP-6) | `ganaderia.controles_lecheros` |
| **Compra de ganado** | Encabezado de un alta por compra (varios animales) | `ganaderia.compras` |
| **Venta de ganado** | Encabezado de una baja por venta (varios animales) | `ganaderia.ventas` |
| **Baja** | Salida del hato de un animal | `ganaderia.bajas` |
| **Documento de respaldo** | Guía, acta notarial o administrativa, informe veterinario, certificación de denuncia, orden del MAGA, carta de venta | `ganaderia.documentos_de_respaldo` |
| **Propiedad del animal** | De quién es el animal entre dos fechas (propio, de tercero, en sociedad) | `ganaderia.propiedades_de_animales` |
| **Cierre** | Fecha hasta la que Ganadería está cerrada | `ganaderia.cierres` |
| **Conteo físico** | Cabezas contadas en una finca y fecha, contra el sistema | `ganaderia.conteos`, `ganaderia.lineas_de_conteo` |

### 3.2 Propósito, categoría y clase (dictamen §6)

| Eje | Valores | Cómo cambia |
|---|---|---|
| `proposito` | `cria`, `leche`, `doble_proposito`, `engorde`, `trabajo`, `reproductor`, `descarte` | Lo decide el ganadero (manual, con fecha) |
| `categoria` | Hembras: `ternera`, `destete_hembra`, `novilla`, `vaca`; machos: `ternero`, `destete_macho`, `torete`, `novillo` (castrado), `toro`; otras especies: las suyas (§22.3; se quita la lista genérica `cria`, `juvenil`, `adulto`) | El dominio la **propone** por eventos (destete, castración, primer parto, edad) y el usuario confirma; nunca la cambia en silencio |
| Clase contable | `consumible` o `productor` (dictamen §2.1) | **No se guarda en GA-1.** En GA-2 se deriva de propósito y categoría (una novilla que pare pasa a productora) con una tabla de reglas por empresa |

La categoría y el propósito viven juntos en `categorias_de_animales` con vigencias sin traslape: el **movimiento del hato**
(«inicial + nacimientos + compras ± reclasificaciones − ventas − muertes − consumo = final», dictamen §7) se calcula con
ellas y con las altas y bajas, por categoría y período. La categoría vigente se copia en `animales.categoria` (y el
propósito en `animales.proposito`) para la lista, como las superficies de Parcelas.

Reglas de propuesta (función pura `dominio/categoria-propuesta.ts`, con pruebas): destete registrado → `destete_*`;
hembra de `meses_para_novilla` o más → `novilla`; primer parto → `vaca`; macho castrado y destetado → `novillo`; macho
entero de `meses_para_toro` o más con propósito `reproductor` → `toro`. Los umbrales son configuración (§11.4).

### 3.3 Estado del animal

```
                 baja (venta, muerte, robo, extravío, consumo, donación)
en_hato ──────────────────────────────────────────────────────────────► dado_de_baja
   ▲                                                                         │
   └──────────────────────────── anular la baja ─────────────────────────────┘
```

El **estado reproductivo** (vacía, servida, preñada, parida, seca) **no se guarda**: se deriva del último servicio,
diagnóstico, parto y secado (`dominio/estado-reproductivo.ts`, con pruebas) y una consulta lo calcula con `lateral` sobre
los índices `(animal_id, fecha desc)`. Guardarlo invitaría a que no cuadre con los eventos.

### 3.4 Identificación (G-11, con ajustes)

- **Arete de la finca** (`arete`): obligatorio, salvo en las crías nacidas en la finca hasta que se aretean
  (**[corrige el dictamen]** G-11 lo pedía siempre; un ternero se aretea días o semanas después del parto). La lista
  «Terneros sin arete» y la jornada «Aretear» cierran el hueco. Único **entre los animales en el hato** de la empresa
  (GP-5), así que un número se puede volver a usar cuando el animal salió.
- **DIIO oficial** (`diio`): opcional; único entre los animales en el hato de la empresa. **[corrige el dictamen]** G-11
  pedía «único global»: un único de toda la instalación cruzaría empresas y cuentas (el error 23505 revelaría que otra
  empresa tiene ese animal, rompiendo el aislamiento de RLS) y además es falso en la práctica: el animal vendido conserva
  su DIIO en el registro histórico del vendedor y en el del comprador. La unicidad nacional la garantiza el SINART, no
  Arrancar. (Validado por el contador y por `seguridad`.) Al dar de alta un DIIO que **ya existió** en la empresa (un
  animal dado de baja y recomprado vuelve como fila nueva), la pantalla **avisa** y ofrece abrir el animal anterior
  entre los que el operador ve; no bloquea.
- **Mensajes de unicidad**: `arete_repetido_en_hato` y `diio_repetido_en_hato` también saltan cuando el otro animal está
  en una finca fuera del alcance de quien captura (el único es de la empresa). El mensaje y los `detalles` dicen solo «ya
  existe en el hato de la empresa»: nunca la finca, el nombre ni el id del otro animal.
- **Fierros**: historial en `fierros_de_animales`; el comprado llega con fierro ajeno (texto) y puede recibir el propio.
- **Cambios** de arete o DIIO: se guardan en `cambios_de_identificacion` (trazabilidad) además de la auditoría.

### 3.5 Ubicación y traslados

- Cada animal en el hato tiene una **ubicación vigente** (localidad obligatoria, potrero opcional). `animales.localidad_id`
  copia la vigente y es la columna del **alcance por localidad** (RLS).
- **Traslado interno** (entre potreros de la misma finca): sin guía. **Traslado a otra finca** de la empresa: guía de
  movilización opcional con aviso si falta (G-13, la norma se implementa de forma gradual); quien traslada necesita
  alcance sobre las **dos** localidades (la política `with check` lo exige al actualizar el animal).
- Mover un **lote** mueve a todos sus animales en una sola operación. Trasladar un animal suelto a otra finca lo saca de
  su lote (aviso).
- Ubicar en un potrero cuyo uso vigente en Parcelas no es `pastoreo` **avisa** (no bloquea): la orden
  `parcelas.obtener_parcela_en_fecha` da el uso.
- **Carga animal** (UA/ha) de un potrero en una fecha = Σ (peso del último pesaje, o el peso típico de su categoría) /
  `kg_por_unidad_animal` ÷ superficie útil en ha (de la misma orden). Función pura con pruebas.

### 3.6 Reproducción

| Evento | Efecto |
|---|---|
| Servicio (monta natural, inseminación, transferencia) | Abre un ciclo; el toro es un animal propio o un texto (toro ajeno, pajilla de semen) |
| Diagnóstico (palpación, ecografía) | `preñada` (con días de gestación → fecha probable de parto) o `vacia` |
| Parto | Tipo `normal`, `asistido`, `cesarea`; crea **una fila de animal por cría viva** (origen `nacimiento`, madre = la vaca, padre si se sabe, sin arete), cuenta las crías muertas, propone `vaca` si era novilla y abre la lactancia si su propósito es `leche` o `doble_proposito` |
| Aborto o nacido muerto | Tipo `aborto` o `nacido_muerto`: no crea animales (no son nacimientos del hato, dictamen §7; nunca hubo activo reconocido, NIIF Pymes 34.3) |
| Cría que nace viva y muere después | **Nacimiento más baja por muerte** con su causa y su soporte, aunque muera a las pocas horas (corrección del contador). `crias_muertas` del parto es solo la cría que nace muerta; la pantalla del parto lo dice junto al campo («¿Nació viva? Regístrela y dele de baja») para no esconder muertes ahí (GP-15) |
| Secado | Cierra la lactancia vigente |
| Destete | Reclasifica la cría a `destete_*` y, si se pesa, registra el pesaje (peso al destete) |

Indicadores (funciones puras): días abiertos, intervalo entre partos, servicios por concepción, natalidad, edad al primer
parto, duración de la lactancia.

### 3.7 Sanidad y retiros (G-14)

- La aplicación guarda `retiro_de_leche_hasta` y `retiro_de_carne_hasta`, calculados al registrar con los días del producto
  (que pueden corregirse en la aplicación: la etiqueta manda). Se guardan para que cambiar el catálogo no cambie el pasado.
- **Animal en retiro de carne**: registrar su venta, su consumo interno o su donación lanza `animal_en_retiro`; con el
  permiso `ganaderia.retiros.forzar`, un motivo y auditoría (`autorizar`) se registra igual (G-14).
- **Forzar** (regla de `seguridad`): el motivo es obligatorio, de 10 a 300 caracteres después de `btrim` (Zod y check). La
  auditoría `autorizar` (recurso `ganaderia.retiros`, permanente) guarda la operación (baja, venta o control lechero),
  el animal, el producto y la aplicación que causan el retiro, la fecha hasta la que dura, el motivo y el usuario.
  `retiro_forzado` (en `bajas` y en `controles_lecheros`, §5.14) lo marca **solo** el caso de uso al aceptar el forzado; el
  cuerpo de la solicitud nunca lo trae (la solicitud manda `forzarRetiro: { motivo }`).
- **Vaca en retiro de leche**: el ordeño del día muestra «N vacas en retiro: su leche va a descarte» y propone los litros
  en `litros_descartados`; si el control lechero por vaca está encendido y el destino de esa vaca es venta, lanza
  `leche_en_retiro` con la misma salida por permiso. Sin control por vaca solo se puede avisar (los litros del tanque no
  dicen de qué vaca vienen).
- Los días de retiro van en el **catálogo de Ganadería**, no en el artículo de Inventarios **[corrige el dictamen §5.6]**:
  un dato veterinario no debe entrar en un módulo general; el producto sanitario puede ligarse al artículo (§5.4).

### 3.8 Leche (G-12)

- **Ordeño** por finca, fecha y turno: litros totales, vacas ordeñadas y **destinos**: entregados (vendidos), a terneros,
  consumo interno, descartados por retiro y merma. Check: la suma de destinos es igual al total (la merma es lo que falta,
  la escribe el usuario o la propone la pantalla).
- **Entregas** por comprador (tercero, opcional) y litros: el balance compara lo entregado con lo ordeñado. Liga con la
  factura de la planta: GA-2 (la planta liquida por quincena y una factura cubre muchas entregas). **Ya en GA-1** el
  Balance de leche (§13) muestra los **litros entregados por comprador y período** (quincena o mes) para que el contador
  los cuadre a mano contra lo facturado: la leche entregada sin factura es el mayor riesgo de ventas no declaradas de una
  lechería (corrección del contador). En régimen general el IVA nace con la entrega o con la factura, lo que ocurra
  primero (Ley del IVA art. 4; por confirmar en el texto): el reporte lo dice en su pie, sin calcular nada.
- **Consumo interno** en régimen **general**: el ordeño avisa «La leche que se lleva el dueño, un socio o un empleado es un
  retiro gravado con IVA (Ley del IVA art. 3 num. 6)»; la que se regala, «puede estar gravada (art. 3 num. 9)». Solo si
  `libro-de-compras.regimen_en_la_fecha` responde `general` (si el libro está apagado, no hay aviso). La leche de terneros
  no lo es y la descartada es perecedera (dictamen §4.2). **[corrige el dictamen: decía num. 3, que trata de las
  importaciones]**
- Unidad: se guarda en **litros**; la pantalla puede mostrar botellas (configuración §11.4).

### 3.9 Altas y bajas (G-8, G-9)

| Origen del alta | Datos | Liga |
|---|---|---|
| `inventario_inicial` | Fecha de alta, categoría y peso al alta | Excel o formulario |
| `nacimiento` | Parto | Automática |
| `compra` | Encabezado `compras`: proveedor (tercero), fecha, cabezas, peso total, precio pactado, guía | Línea(s) del Libro de compras (opcional). Aviso si falta, **solo si el régimen de la empresa en la fecha es general** (la factura especial la emite el comprador inscrito en el IVA, Ley del IVA art. 52): «Si el vendedor no está inscrito, emita factura especial: retiene 5 % de ISR y el IVA» (dictamen §3.8). Si el vendedor es del régimen pecuario, emite su propia factura y no hay factura especial |
| `otra` | Donación recibida, aparición, cría de un animal ajeno… con detalle | — |

| Tipo de baja | Obligatorio | Avisos |
|---|---|---|
| `venta` | Encabezado `ventas`: cliente (tercero o texto), fecha, peso | Sin documento de venta ligado, aparece en «Ventas de ganado sin documento» **desde el día siguiente** (cruce de control, dictamen §7); pasa a rojo tras `dias_para_ligar_documento`. El aviso dice «La ley exige el documento al entregar el ganado» |
| `muerte` | Causa (lista + detalle) | Sin acta notarial ni informe veterinario: «Sin acta notarial, la pérdida puede no ser deducible del ISR y, en régimen general, puede causar IVA por faltante» (dictamen §3.5; Ley del IVA art. 3 num. 7) |
| `robo` | Detalle | Sin certificación de la denuncia ante la autoridad policial: el mismo aviso |
| `extravio` | Detalle | **Siempre** en régimen general: «El extravío no es caso fortuito ni delito: puede estar gravado con IVA por faltante. Soporte: acta notarial de lo ocurrido (aun así es dudoso)». No pide denuncia |
| `consumo_interno` | — | Régimen general: «Retiro para uso del dueño, socios o empleados: gravado con IVA (art. 3 num. 6)» |
| `donacion` | Beneficiario (texto) | Régimen general: «La donación puede estar gravada con IVA (art. 3 num. 9); hay una exención entre parientes cercanos (Decreto 6-2026, por confirmar). En el ISR no es deducible salvo a entidades calificadas» |

Los avisos de IVA (consumo, donación, faltante) solo salen si `libro-de-compras.regimen_en_la_fecha` responde `general`
(como §3.8); el de deducibilidad del ISR sale siempre. **[corrige el dictamen]** las citas: los retiros son el num. 6, el
faltante el num. 7 y la donación el num. 9 (el num. 3 trata de las importaciones). El impuesto por faltante se causa al
descubrirlo (art. 4): por eso el conteo físico (§3.12) que confirma un faltante lleva a una baja con el mismo aviso. El
ganado vivo no se trata como perecedero; la leche descartada sí.

**Soporte suficiente** (reporte «Bajas con su soporte» y marca «sin soporte»; el dominio lo calcula en
`dominio/soporte-de-baja.ts`, con pruebas):

| Tipo | Suficiente | Débil (marca «soporte débil») |
|---|---|---|
| `muerte` | `acta_notarial` o `informe_veterinario`; `orden_o_acta_del_maga` en el sacrificio sanitario | Solo `acta_administrativa` |
| `robo` | `certificacion_de_denuncia` | `acta_notarial` o `acta_administrativa` sin la certificación |
| `extravio` | `acta_notarial` | Solo `acta_administrativa` |

**Permuta** (cambiar novillos por un toro): **no** es un tipo propio. Para el IVA es una venta (y para el otro, una
compra): se registra como **venta** de lo que sale y **compra** de lo que entra, cada una con su documento. La ayuda de
las pantallas de Compras y Ventas lo dice, para que nadie la registre como alta `otra` y baja `donacion`. Si es
frecuente, GP-16 propone una pantalla que registre las dos juntas.

Toda baja: fecha, localidad (la del animal), observaciones; el animal pasa a `dado_de_baja` y su ubicación, lote y
lactancia se cierran a esa fecha. **Anular** la baja (registrada por error) la deja `anulada`, reabre lo cerrado y se
audita; no se borra. Si el animal tiene `activo_fijo_id` (reproductor de raza ligado), la baja avisa «Dé de baja también
el activo en Activos fijos» (la orden `activos-fijos.dar_de_baja` es de GA-2). Nada de esto se puede hacer con fecha
dentro del cierre de Ganadería (§3.11).

### 3.10 Propiedad del animal (corrección del contador; dictamen §7)

Por NIIF Pymes 34.3 solo es activo de la empresa lo que ella controla, y el informe de existencias a la SAT no incluye
ganado ajeno. En la misma finca conviven ganado de la empresa, ganado personal del dueño o de un socio, ganado de terceros
en pastaje y ganado «a medias» (aparcería).

| `propiedad` | Qué es | Datos | En existencias y movimiento del hato |
|---|---|---|---|
| `propio` | De la empresa (por omisión) | — | Sí |
| `de_tercero` | Pastaje, o ganado personal del dueño o de un socio | Propietario (tercero o texto) | No: columna aparte «ajeno en la finca» |
| `en_sociedad` | «A medias» | Propietario de la otra parte y `porcentaje_propio` (0.01–99.99) | Sí, en columna propia con su porcentaje (las cabezas no se parten) |

- La propiedad tiene **historial** (`propiedades_de_animales`, con vigencias sin traslape, como la categoría) y su copia
  en `animales.propiedad`. Que la empresa compre un animal de tercero que ya estaba en su finca es una **compra** (alta
  en el movimiento del hato); que devuelva un animal de pastaje es la salida `devolucion_al_propietario`, que **no** es
  una baja fiscal (tipo de baja nuevo, sin avisos fiscales, sin venta).
- El ganado ajeno entra con origen `recibido_de_tercero` (no es alta del hato propio). Se maneja igual (pesos, sanidad,
  ubicación, retiros), porque comparte potrero y carga animal.
- **Ganado de la empresa en una finca ajena**: la finca ajena es una localidad de la empresa marcada en
  `establecimientos.tenencia = 'ajena'` con su titular (§5.1). Así la localidad del animal sigue siendo obligatoria y el
  alcance funciona; el reporte de existencias la cuenta en el total de lo propio, con el subtotal «de ellas, en finca ajena».
- El **pastaje cobrado** a terceros es un servicio gravado que factura Ventas y cobros; Ganadería solo da las
  cabezas-día por propietario en el reporte «Ganado ajeno en la finca» (§13).
- GP-13 decide si entra en GAN-2 (recomendado: la columna es barata al principio y cara después) o más tarde.

### 3.11 Cierre de Ganadería (corrección del contador)

Varias operaciones cambian el pasado: `AnularParto` elimina las crías, `AnularCompra` elimina los animales, y
`AnularBaja`, `Reclasificar` con fecha pasada, `AnularTraslado` y editar la fecha de alta o los datos que fijan la
categoría también. Sin un cierre, la existencia ya informada a la SAT al 30-06 o al 31-12 y el movimiento del hato
entregado al auditor cambian en silencio.

- **`ganaderia.cierres`** (§5.21): fecha `cerrado_hasta` vigente por empresa, con historial de cerrar y reabrir.
- Con fecha `<= cerrado_hasta` se rechaza (`periodo_cerrado_en_ganaderia`) crear, anular o eliminar: altas (cualquier
  origen), bajas, ventas, compras, partos, reclasificaciones, cambios de propiedad, traslados **entre fincas**,
  ordeños y entregas de leche, conteos confirmados; y editar `fecha_de_alta`, `fecha_de_nacimiento`, `sexo`,
  `especie`, `castrado`, `madre_id` o `padre_id` de un animal con alta dentro del cierre. Pesajes, sanidad,
  servicios, diagnósticos y traslados internos **no** se bloquean (no cambian existencias).
  Tampoco se bloquea ligar o desligar el documento de una venta ni ligar o quitar líneas del libro de una compra
  (GAN-9, corrección de revisión): una factura FEL que llega después del cierre debe poder ligarse sin reabrir.
- Para corregir: `ganaderia.periodos.reabrir` mueve la fecha hacia atrás con motivo (10 a 300 caracteres) y auditoría
  `reabrir` (recurso `ganaderia.periodos`, permanente); se corrige y se vuelve a cerrar (`ganaderia.periodos.cerrar`,
  auditoría `cerrar`).
- **Opción** (GP-14): en vez de un cierre propio, usar `contabilidad.estado_de_la_fecha` (ya existe). Solo protege si la
  empresa tiene Contabilidad activa (sin ella la orden responde «abierta») y mezcla el cierre de un mes contable con el
  de las existencias físicas. **Recomendación**: cierre propio; Pendientes sugiere cerrar después del 30-06 y del 31-12.
- La revisión del cierre es una función pura (`dominio/cierre.ts`) que recibe la fecha más antigua que toca la
  operación (la del evento y, al anular, también la del registro anulado) y la fecha de cierre.

### 3.12 Conteo físico (corrección del contador; dictamen §7)

Lo primero que hace el auditor es cuadrar el hato contra un conteo físico.

- La jornada tiene la actividad `conteo`. Un **conteo** (finca, fecha, responsable) guarda las cabezas contadas por
  potrero (opcional), categoría y propiedad; si se cuenta en la Manga por arete, guarda además qué animales se vieron
  (`animales_contados`), y el reporte lista los que faltaron.
- Al **cerrar** el conteo se fija la foto del sistema a esa fecha (cabezas en hato por los mismos cortes) y la diferencia;
  cerrado ya no se edita (se anula con auditoría).
- Un faltante confirmado se registra como **baja** (`extravio` o `robo`) desde el reporte, con el aviso de §3.9; un
  sobrante, como alta `otra` o `recibido_de_tercero` según se aclare. El conteo no da de alta ni de baja por sí solo.
- Reporte «Conteo contra el sistema» por finca y categoría (§13).

## 4. Cambios fuera del módulo

| Módulo | Cambio | Paso |
|---|---|---|
| Core | `core/contratos/ganaderia.contratos.ts` (órdenes, avisos y eventos de §9) | GAN-1 en adelante, cada paso lo suyo |
| Core | Recursos permanentes en `core.recursos_de_auditoria_permanente` (por migración de Ganadería, §11.2) | GAN-2, GAN-9 |
| Inventarios | **Adenda INV-GA**: orden `inventarios.registrar_salida_para_otro_modulo` (salida por consumo con destino `otro_modulo`, `modulo_de_destino` y `referencia_de_destino`, idempotente con el único de VCJ-3) y `inventarios.anular_documento_de_origen` para Ganadería. Agrega `otro_modulo` al check de `destino`. En GA-1 la salida **también** lleva `concepto_de_gasto_id` (Contabilidad la lleva a gasto); en GA-2 la capitaliza Ganadería (§10) | INV-GA, antes de GAN-10; **depende de VCJ-3** |
| Activos fijos | Orden `activos-fijos.dar_de_baja` (R-8 de su diseño) | GA-2 |
| Contabilidad | Roles de enlace de §10.3 | GA-2 |
| Parcelas, Libro de compras, Ventas y cobros, Empresas | **Ninguno** en GA-1 | — |

## 5. Datos (esquema `ganaderia`)

Convenciones de todas las tablas: `id uuid` PK (`idPrimario`), `empresa_id uuid not null` (FK a `core.empresas` on delete
cascade), `...marcasDeTiempo`, `...autoria`, `politicaPorEmpresa()`, único `<tabla>_id_empresa_unico (id, empresa_id)`
cuando otra tabla le pone llave, y **todas las llaves internas compuestas con `empresa_id`** (un registro nunca cruza de
empresa). Pesos en **kg** `numeric(7,2)` (`> 0`, máximo 99,999.99); litros `numeric(10,2)`; dinero `numeric(14,2)` con
`moneda char(3)` FK `core.monedas`. Fechas `date`, **no futuras** (dominio, con la fecha de Guatemala). Textos con
`btrim` y largo en checks, como en Parcelas.

**Alcance por finca en las tablas hijas** (corrección de `seguridad`, MEDIA-ALTA; CWE-639, OWASP A01). Las tablas que no
tienen `localidad_id` propio no pueden depender de que el caso de uso «cargue el animal primero»: una consulta que no pase
por `animales` (la lista «En retiro», mortalidad, bajas con soporte, balance por comprador, búsqueda por
`clave_de_captura`, kárdex) leería otra finca, y un `insert` con un `animal_id` ajeno pasaría la llave compuesta (las
revisiones de llaves foráneas se saltan la RLS). Por eso, además de `politicaPorEmpresa()`, llevan una política
**restrictiva** `for all` (`using` y `with check`) que exige que la fila padre sea visible:

```sql
exists (select 1 from ganaderia.<padre> p where p.id = <tabla>.<columna> and p.empresa_id = <tabla>.empresa_id)
```

Se construye con un ayudante nuevo en `core/base-datos/alcance.ts`, `politicaPorPadreConAlcance({ padre, hija,
columna, opcional? })`, con la validación de nombres de `validar()` (con `opcional`, la regla es `<columna> is null or exists …`).
No hay recursión: la tabla padre consulta `empresas.accesos_a_localidades`, nunca a la hija. Se mantiene R-2: el
encargado de la finca nueva ve la historia del animal trasladado (la regla mira dónde está **hoy** el animal).

| Padre | Tablas (columna) |
|---|---|
| `animales` | `categorias_de_animales`, `ubicaciones`, `animales_en_lotes`, `fierros_de_animales`, `propiedades_de_animales`, `cambios_de_identificacion`, `pesajes` (`animal_id`); `servicios`, `diagnosticos` (`hembra_id`); `partos` (`madre_id`); `lactancias`, `controles_lecheros` (`vaca_id`); `aplicaciones`, `bajas` (`animal_id`) |
| `lotes` | `pesajes_de_lote` (`lote_id`) |
| `ordenos` | `entregas_de_leche` (`ordeno_id`) |
| `conteos` | `lineas_de_conteo`, `animales_contados` (`conteo_id`) |
| `compras` | `lineas_de_compras` (`compra_id`) — ver la escucha de §5.15 |
| Su dueño | `documentos_de_respaldo`: una regla por dueño posible (`baja_id`, `compra_id`, `venta_id`, `traslado_id`), unidas con `or`, cada una opcional |

Prueba de aislamiento **por tabla** con dos usuarios de fincas distintas: lectura directa (sin pasar por el animal) y
`insert` con el `animal_id` (o padre) de la otra finca; las dos sin filas o con `RecursoNoEncontrado`.

**Referencias que llegan del cliente** (corrección de `seguridad`). Toda referencia se **lee por su repositorio dentro
de la unidad de trabajo** antes de escribir (si no aparece, `RecursoNoEncontrado`, exista o no en otra finca o cuenta):
`proveedor_id`, `cliente_id`, `comprador_id`, `propietario_id` (terceros: el tercero es de la cuenta y su llave es simple,
no mira la RLS), `madre_id`, `padre_id`, `toro_id`, `raza_id`, `producto_id`, `fierro_id`, `lote_id`, `parcela_id`,
`articulo_id`, `activo_fijo_id`, `servicio_id`. Los nombres que se guardan como copia (`proveedor`, `cliente`,
`comprador`, `propietario`) salen del registro leído, **nunca** del cuerpo de la solicitud (salvo el texto libre cuando
no hay tercero). Así una llave compuesta con `empresa_id` nunca sirve para cruzar de finca.

**Columnas que solo escribe el servidor** (corrección de `seguridad`): `ligada_por`, `ligada_en`, `anulado_por`,
`anulado_en`, `retiro_forzado`, `documento_de_inventario_id`, `evento_id`, `estado`, las copias de `animales`
(`localidad_id`, `parcela_id`, `lote_id`, `proposito`, `categoria`, `propiedad`) y las fotos de `lineas_de_conteo`. Los
esquemas Zod de entrada no las declaran y son `strict` (una clave de más es `400`); los `*_por` salen del operador.

### 5.1 `ganaderia.establecimientos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `localidad_id` | uuid | no | FK compuesta a `empresas.localidades (id, empresa_id)`; único `(empresa_id, localidad_id)` |
| `cue` | text | sí | `^[0-9]{13}$` (dictamen §5.2); único parcial `(empresa_id, cue)` |
| `inscrito_en_maga` | boolean | no | `default false` |
| `fecha_de_inscripcion` | date | sí | `(inscrito_en_maga) = (… is not null)` |
| `georreferenciado_ante_sat` | boolean | no | `default false` (régimen pecuario, dictamen §4.3) |
| `tenencia` | text | no | `in ('propia','arrendada','ajena')`, `default 'propia'`; `ajena` = finca de un tercero donde la empresa tiene ganado (§3.10) |
| `titular_id` | uuid | sí | FK `terceros.terceros (id)` (leído por su repositorio); índice parcial |
| `titular` | text | sí | 1–150; obligatorio si `tenencia in ('arrendada','ajena')` (check) |
| `especies` | text[] | no | Subconjunto de la lista de especies (check con `<@`) |
| `observaciones` | text | sí | 1–500 |

RLS: empresa + `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`. **[corrige el dictamen §5.2]** El CUE no va
en la localidad (módulo general) sino aquí. Una localidad sin fila también puede tener animales: la fila solo guarda los
datos sanitarios.

### 5.2 `ganaderia.fierros`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–60; único normalizado por empresa |
| `numero_de_registro` | text | sí | 1–40; único parcial `(empresa_id, numero_de_registro)` |
| `fecha_de_registro` | date | sí | |
| `registrado_en` | text | sí | 1–120 (Registro Genealógico de Ganado, Marcas y Fierros del MAGA, municipalidad…; el reglamento vigente está por confirmar, dictamen §8.4) |
| `titular` | text | sí | 1–150 (si el registro está a nombre del dueño y no de la empresa) |
| `imagen_archivo_id`, `documento_archivo_id` | uuid | sí | FK `core.archivos` con `recurso_dueno = 'ganaderia.fierros'`; únicos parciales (GAN-AR) |
| `activo` | boolean | no | `default true` |

RLS: empresa. Excel: sí (sin archivos).

### 5.3 `ganaderia.razas`

`nombre` 1–60 único normalizado por `(empresa_id, especie)`; `especie` (lista de §5.7); `activo`. Semilla perezosa al
listar por primera vez (como `tipos_de_parcela`): bovinos Brahman, Nelore, Gyr, Guzerat, Holstein, Jersey, Pardo Suizo,
Simmental, Angus, Brangus, Criollo, Cruzado; búfalos Murrah, Mediterráneo, Cruzado.

### 5.4 `ganaderia.productos_sanitarios`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–120; único normalizado por empresa |
| `tipo` | text | no | `in ('vacuna','desparasitante','antibiotico','antiinflamatorio','vitamina','hormonal','otro')` |
| `principio_activo` | text | sí | 1–120 |
| `dias_de_retiro_de_leche`, `dias_de_retiro_de_carne` | smallint | no | `default 0`, `between 0 and 365` |
| `dosis_sugerida` | numeric(10,3) | sí | `> 0` |
| `unidad_de_dosis` | text | sí | `in ('ml','cc','g','mg','dosis','tableta','otra')`; con la dosis (check) |
| `articulo_id` | uuid | sí | FK compuesta a `inventarios.articulos (id, empresa_id)` (usaTablasDe); único parcial; índice |
| `activo` | boolean | no | `default true` |

RLS: empresa. Excel: sí (el artículo por código o nombre).

### 5.5 `ganaderia.lotes`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `codigo` | text | no | 1–20, `^[A-Z0-9-]+$`; único `(empresa_id, codigo)` |
| `nombre` | text | no | 1–120 |
| `localidad_id` | uuid | no | FK compuesta a `empresas.localidades`; índice |
| `finalidad` | text | no | `in ('levante','engorde','cria','ordeno','reemplazo','descarte','otro')` |
| `fecha_de_inicio` | date | no | |
| `peso_meta_kg` | numeric(7,2) | sí | `> 0` |
| `gdp_meta_kg` | numeric(5,3) | sí | `> 0 and < 5` (ganancia diaria por animal) |
| `fecha_objetivo` | date | sí | `> fecha_de_inicio` |
| `estado` | text | no | `in ('abierto','cerrado')` |
| `fecha_de_cierre` | date | sí | `(estado = 'cerrado') = (… is not null)`; `>= fecha_de_inicio` |
| `observaciones` | text | sí | 1–500 |

Un **plan de levante** es un lote con al menos una meta. Único `lotes_id_empresa_localidad_unico (id, empresa_id,
localidad_id)`. Índice `(empresa_id, localidad_id, estado)`. RLS: empresa + alcance por localidad. Cerrar exige que no
queden animales vigentes en el lote.

### 5.6 `ganaderia.potreros`

`parcela_id` (PK con `empresa_id`; FK compuesta a `parcelas.parcelas (id, empresa_id)` **on delete cascade**),
`localidad_id` (copiada, para el alcance; FK compuesta `(parcela_id, empresa_id, localidad_id)` a
`parcelas_id_empresa_localidad_unico`), `tipo_de_pasto` text 1–80, `fuente_de_agua` text 1–80, `capacidad_ua`
numeric(7,2) `> 0`, `dias_de_descanso` smallint 1–365, `observaciones`. RLS: empresa + alcance. Es la «sección» que
Parcelas no ofrece (§1.2); se edita en la pantalla Potreros de Ganadería.

### 5.7 `ganaderia.animales`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `arete` | text | sí | 1–20, `^[A-Z0-9-]+$` (mayúsculas); check `arete is not null or origen = 'nacimiento'` (§3.4); único parcial `animales_arete_en_hato (empresa_id, arete) where estado = 'en_hato'` (GP-5) |
| `diio` | text | sí | `^[0-9]{6,15}$` (dictamen §5.2; formato por confirmar con el manual del SINART); único parcial `(empresa_id, diio) where estado = 'en_hato'` |
| `nombre` | text | sí | 1–60 (las lecheras suelen tenerlo) |
| `especie` | text | no | Del catálogo `dominio/especies.ts` (todas menos `ave`); habilitadas en GA-1 `bovino` y `bubalino` (§22.2, §22.4) |
| `sexo` | text | no | `in ('hembra','macho')` |
| `castrado` | boolean | no | `default false`; check `not castrado or sexo = 'macho'` |
| `raza_id` | uuid | sí | FK compuesta a `razas`; índice parcial |
| `detalle_de_raza` | text | sí | 1–80 («3/4 Brahman x Pardo») |
| `fecha_de_nacimiento` | date | sí | |
| `nacimiento_estimado` | boolean | no | `default false`; check `not nacimiento_estimado or fecha_de_nacimiento is not null` |
| `madre_id`, `padre_id` | uuid | sí | FK compuesta a `animales (id, empresa_id)`; checks `<> id`; dominio: madre hembra, padre macho; índices parciales |
| `padre_externo` | text | sí | 1–120 (toro ajeno, pajilla); check `padre_id is null or padre_externo is null` |
| `proposito`, `categoria` | text | no | Copia de la vigente en `categorias_de_animales` (§3.2) |
| `localidad_id` | uuid | no | Copia de la ubicación vigente; FK compuesta a `empresas.localidades`; **columna del alcance** |
| `parcela_id` | uuid | sí | Copia del potrero vigente; FK compuesta `(parcela_id, empresa_id, localidad_id)` a `parcelas.parcelas` (el potrero es de la finca del animal, por llave) |
| `lote_id` | uuid | sí | Copia del lote vigente; FK compuesta `(lote_id, empresa_id, localidad_id)` a `lotes_id_empresa_localidad_unico` |
| `origen` | text | no | `in ('inventario_inicial','nacimiento','compra','otra','recibido_de_tercero')` (el último, solo si `propiedad = 'de_tercero'` al alta) |
| `propiedad` | text | no | Copia de la vigente en `propiedades_de_animales` (§3.10): `in ('propio','de_tercero','en_sociedad')`, `default 'propio'` |
| `fecha_de_alta` | date | no | `>= fecha_de_nacimiento` |
| `parto_id`, `compra_id` | uuid | sí | FK compuestas; `(origen = 'nacimiento') = (parto_id is not null)`; `(origen = 'compra') = (compra_id is not null)` |
| `detalle_de_origen` | text | sí | 1–200; obligatorio en `otra` (check) |
| `registro_genealogico` | text | sí | 1–60 (número en el registro de la asociación o del MAGA; G-7) |
| `activo_fijo_id` | uuid | sí | FK compuesta a `activos_fijos.activos (id, empresa_id)` **solo si** se agrega `activos-fijos` a `usaTablasDe`; si no, sin llave (§16, GP-9). Único parcial |
| `estado` | text | no | `in ('en_hato','dado_de_baja')`, `default 'en_hato'` |
| `baja_id` | uuid | sí | FK compuesta a `bajas`; `(estado = 'dado_de_baja') = (baja_id is not null)` |
| `observaciones` | text | sí | 1–500 |

Únicos `animales_id_empresa_unico`, `animales_id_empresa_localidad_unico (id, empresa_id, localidad_id)`. Índices
`(empresa_id, localidad_id, estado, categoria)` (lista y conteos), `(empresa_id, lote_id) where estado = 'en_hato'`,
`(empresa_id, parcela_id) where estado = 'en_hato'`, trigram en `arete` y `nombre` para el buscador, `(madre_id)`.

RLS: `politicaPorEmpresa()` + **`politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`** (`for all` con `with
check`, como `parcelas.parcelas`). Las copias (`localidad_id`, `parcela_id`, `lote_id`, `proposito`, `categoria`,
`propiedad`) las escribe solo el caso de uso que cambia su historial, en la misma transacción. Sin `recursosConAlcance`
propio. Índice `(empresa_id, propiedad) where estado = 'en_hato' and propiedad <> 'propio'`.

**Por qué copias y no vistas**: la lista del hato (cientos o miles de animales, filtrada por finca, lote, potrero y
categoría) se pide decenas de veces al día desde el celular; leer el vigente de cuatro historiales por animal en cada
consulta sale caro y complica la política de alcance. Una prueba revisa que la copia coincide con el historial.

### 5.8 Historiales del animal

Las cuatro llevan `animal_id` con FK compuesta a `animales (id, empresa_id)` **on delete cascade** (solo se borra un
animal registrado por error y sin eventos, §6.2), `desde date not null`, `hasta date null` (`>= desde`; nula = vigente) y
una **exclusión** `EXCLUDE USING gist (animal_id WITH =, daterange(desde, hasta, '[]') WITH &&)` en migración `--custom`
(como `parcelas/0002_pa2_usos_sin_traslape.sql`; `btree_gist` ya está). Índice `(animal_id, desde desc)`. RLS: empresa
+ `politicaPorPadreConAlcance({ padre: 'ganaderia.animales', hija: 'categorias_de_animales', columna: 'animal_id' })` (§5, convenciones).

| Tabla | Columnas propias |
|---|---|
| `categorias_de_animales` | `categoria`, `proposito`, `motivo` (`in ('alta','destete','castracion','primer_parto','edad','descarte','manual')`), `evento_id` uuid nulo (sin llave: el parto o destete que la causó) |
| `ubicaciones` | `localidad_id` (FK compuesta), `parcela_id` (FK compuesta con la localidad), `traslado_id` (nula en el alta; su llave compuesta llega con `traslados` en GAN-4) |
| `animales_en_lotes` | `lote_id` (FK compuesta `(lote_id, empresa_id)`); índice `(lote_id, desde)` |
| `fierros_de_animales` | `fierro_id` (FK compuesta, nulo) o `fierro_ajeno` text 1–80 (check: exactamente uno); sin exclusión (un animal puede llevar varios fierros a la vez): solo `fecha` |
| `propiedades_de_animales` (§3.10) | `propiedad`; `propietario_id` (FK `terceros.terceros (id)`, nulo; índice parcial); `propietario` text 1–150 (obligatorio salvo en `propio`, check); `porcentaje_propio` numeric(5,2) (`(propiedad = 'en_sociedad') = (… is not null)`, `> 0 and < 100`); `motivo` (`in ('alta','compra_de_la_parte','venta_de_la_parte','correccion','otro')`) |

`cambios_de_identificacion`: `animal_id`, `fecha`, `campo` (`in ('arete','diio')`), `anterior`, `nuevo` (text, nulos),
`motivo` (`in ('perdida','ilegible','correccion','oficial','otro')`). Solo se agrega.

### 5.9 `ganaderia.traslados`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero`, `anio_de_numero` | integer | no | Correlativo `ganaderia.traslados` (`core.correlativos`); único por empresa |
| `fecha` | date | no | |
| `localidad_de_origen_id`, `localidad_de_destino_id` | uuid | no | FK compuestas a `empresas.localidades` |
| `parcela_de_destino_id` | uuid | sí | FK compuesta con la localidad de destino |
| `lote_id` | uuid | sí | El lote que se movió completo |
| `clase` | text | no | `in ('interno','entre_fincas')`; check `(clase = 'interno') = (origen = destino)` |
| `guia_de_movilizacion` | text | sí | 1–40; solo en `entre_fincas` (check); aviso si falta (G-13) |
| `fecha_de_la_guia` | date | sí | Con la guía |
| `transportista`, `placa` | text | sí | 1–120, 1–15 |
| `cabezas` | integer | no | `> 0` (cuadra con las ubicaciones que creó; dominio) |
| `estado` | text | no | `in ('vigente','anulado')` + `anulado_en`, `anulado_por`, `motivo_de_anulacion` (anulación completa, check) |
| `observaciones` | text | sí | 1–300 |

Índices `(empresa_id, fecha desc)`, `(localidad_de_origen_id)`, `(localidad_de_destino_id)`. RLS: empresa + una
**variante nueva** de `alcance.ts`, `politicasDeDosLocalidades(alcance, origen, destino)` (corrección de `seguridad`):
`select` si ve el origen **o** el destino; `insert`, `update` y `delete` exigen **las dos**. No sirven
`politicaPorAlcanceOpcionalOEn` ni `politicaPorAlcanceOSi`: son `for all` con el mismo `or` en `using` y `with check`, y
dejarían a quien solo tiene el origen insertar o anular un traslado hacia una finca ajena (hoy lo frenaría de rebote el
`with check` de `animales`, pero el diseño no depende de eso). Prueba: trasladar a una finca sin alcance y anular un
traslado ajeno, las dos con `localidad_fuera_de_alcance` o no encontrado y sin ninguna fila escrita. Anular solo el
último traslado de cada animal (si después hubo otro, `traslado_no_es_el_ultimo`).

### 5.10 `ganaderia.jornadas`

`fecha`, `localidad_id` (FK compuesta; alcance), `lote_id` nulo, `actividad` (`in ('pesaje','sanidad','palpacion',
'servicios','aretear','destete','conteo','mixta')`), `responsable` text 1–120, `observaciones`, `cerrada boolean default
false`. Agrupa eventos para capturarlos en serie y para revisarlos o eliminarlos juntos. RLS: empresa + alcance.
Eliminar una jornada con eventos exige el permiso `.eliminar` de **cada** clase de evento que contiene y deja una entrada
de auditoría `eliminar` por evento (con su DTO, bajo el recurso del evento) más una de la jornada.

### 5.11 Pesajes

**`ganaderia.pesajes`**: `animal_id` (FK compuesta), `fecha`, `peso_kg` numeric(7,2) `> 0`, `metodo` (`in
('bascula','cinta','estimado')`), `condicion_corporal` numeric(2,1) nula `between 1 and 5`, `jornada_id` nulo, `es_al_destete`
boolean, `clave_de_captura` uuid nulo (idempotencia, §12.3; único parcial `(empresa_id, clave_de_captura)`). Único
`(animal_id, fecha)` (un pesaje por día; corregirlo es editar). Índice `(animal_id, fecha desc)`, `(jornada_id)`. RLS:
empresa + padre `animales` (§5).

**`ganaderia.pesajes_de_lote`** (G-4 c): `lote_id`, `fecha`, `cabezas_pesadas` (§22.4) integer `> 0`, `peso_total_kg` numeric(10,2)
`> 0`, `observaciones`. Único `(lote_id, fecha)`. RLS: empresa + padre `lotes`. El GDP del lote sale de la diferencia de
pesos promedio (`dominio/ganancia-diaria.ts`).

### 5.12 Reproducción

| Tabla | Columnas propias | Reglas |
|---|---|---|
| `servicios` | `hembra_id` (FK animal), `fecha`, `tipo` (`in ('monta_natural','inseminacion','transferencia')`), `toro_id` (FK animal, nulo), `toro_externo` text (pajilla, toro ajeno), `responsable`, `jornada_id`, `clave_de_captura` | Check: `toro_id` o `toro_externo` o los dos nulos (monta en potrero con varios toros); índice `(hembra_id, fecha desc)` |
| `diagnosticos` | `hembra_id`, `fecha`, `metodo` (`in ('palpacion','ecografia','otro')`), `resultado` (`in ('prenada','vacia','dudosa')`), `dias_de_gestacion` smallint (0–300), `fecha_probable_de_parto` date (calculada y guardada), `servicio_id` nulo, `jornada_id`, `clave_de_captura` | `(resultado = 'prenada') = (dias_de_gestacion is not null)` |
| `partos` | `madre_id`, `fecha`, `tipo` (`in ('normal','asistido','cesarea','aborto','nacido_muerto')`), `crias_vivas` smallint 0–30, `crias_muertas` smallint 0–30 (máximo por especie en el dominio), `crias_momificadas` (§22.4), `servicio_id` nulo, `estado` + anulación completa | Check `tipo in ('aborto','nacido_muerto') → crias_vivas = 0`; `crias_vivas + crias_muertas >= 1` salvo aborto; único parcial `(madre_id, fecha) where estado = 'vigente'` |
| `lactancias` | `hembra_id` (§22.4), `parto_id` (FK compuesta, nulo en la carga inicial), `desde`, `hasta` (secado), `motivo_de_cierre` (`in ('secado','baja','otro')`) | Exclusión por vaca (como §5.8) |

Parto: las crías vivas se crean en el mismo caso de uso (`animales` con `origen = 'nacimiento'`, `parto_id`,
`fecha_de_alta = fecha_de_nacimiento = fecha del parto`, ubicación y lote de la madre, categoría inicial `ternera` o
`ternero`). Anular un parto exige que sus crías no tengan otros eventos que pesajes y las elimina (auditoría con su DTO
bajo `ganaderia.reproduccion` **y** una entrada `eliminar` por cría bajo `ganaderia.animales`, permanente). RLS de las
cuatro tablas: empresa + padre `animales` (§5).

### 5.13 `ganaderia.aplicaciones`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `animal_id` | uuid | no | FK compuesta |
| `fecha` | date | no | |
| `producto_id` | uuid | no | FK compuesta a `productos_sanitarios` |
| `motivo` | text | sí | 1–200 (diagnóstico, campaña) |
| `dosis`, `unidad_de_dosis` | numeric(10,3), text | sí | Juntas (check) |
| `via` | text | sí | `in ('subcutanea','intramuscular','oral','topica','intramamaria','otra')` |
| `aplicado_por` | text | sí | 1–120 (veterinario o vaquero) |
| `retiro_de_leche_hasta`, `retiro_de_carne_hasta` | date | sí | `>= fecha` |
| `jornada_id`, `clave_de_captura` | uuid | sí | |
| `documento_de_inventario_id` | uuid | sí | Sin llave (como el origen de Inventarios): la salida que la descargó (GAN-10) |
| `estado` + anulación completa | | | Las que descargaron inventario se **anulan** (anulan la salida por la orden de origen); las demás se eliminan con auditoría |

Índices `(animal_id, fecha desc)`, `(empresa_id, retiro_de_carne_hasta) where retiro_de_carne_hasta is not null and estado
= 'vigente'`, igual para leche (lista «En retiro»). RLS: empresa + padre `animales` (§5): la lista «En retiro» ya no ve
otras fincas aunque use el índice por empresa.

### 5.14 Leche

**`ganaderia.ordenos`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `localidad_id` | uuid | no | FK compuesta; alcance |
| `fecha` | date | no | |
| `especie` | text | no | `default 'bovino'`; especies que se ordeñan (§22.4) |
| `turno` | text | no | `in ('manana','tarde','unico')`; único `(empresa_id, localidad_id, fecha, turno, especie)` |
| `hembras_ordenadas` | smallint | sí | `>= 0` |
| `litros_totales` | numeric(10,2) | no | `> 0` |
| `litros_entregados`, `litros_a_terneros`, `litros_consumo_interno`, `litros_descartados`, `litros_merma` | numeric(10,2) | no | `default 0`, `>= 0`; check: la suma es igual a `litros_totales` |
| `observaciones` | text | sí | 1–300 |

RLS: empresa + alcance. Corregir es editar (auditoría `corregir` con el anterior); eliminar, con auditoría.

**`ganaderia.entregas_de_leche`**: `ordeno_id` (FK compuesta, on delete restrict), `comprador_id` (FK `terceros.terceros
(id)`, nulo; dominio: de la cuenta), `comprador` text (nombre como estaba), `litros` numeric(10,2) `> 0`, `referencia`
text (boleta de la planta). Dominio: Σ entregas = `litros_entregados` del ordeño (se guardan juntos). Índice
`(comprador_id)`. RLS: empresa + padre `ordenos`.

**`ganaderia.controles_lecheros`** (GP-6): `hembra_id` (§22.4), `fecha`, `litros` numeric(6,2) `> 0`, `destino` (`in
('venta','terneros','descarte')`, `default 'venta'`), `retiro_forzado` boolean `default false` (§3.7; solo el caso de
uso), `jornada_id`, `clave_de_captura`. Único `(vaca_id, fecha)`. RLS: empresa + padre `animales`. Corregirlo es editar
(auditoría `corregir`); eliminarlo, auditoría `eliminar` con su DTO. No sustituye al ordeño (el tanque manda para el
balance); el reporte muestra la diferencia.

### 5.15 `ganaderia.compras`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero`, `anio_de_numero` | integer | no | Correlativo `ganaderia.compras` |
| `fecha` | date | no | |
| `localidad_id` | uuid | no | Finca que recibe; alcance |
| `proveedor_id` | uuid | sí | FK `terceros.terceros (id)`; el caso de uso lo lee por su repositorio (§5) |
| `proveedor` | text | no | Nombre copiado del tercero leído, o el del vendedor sin registrar |
| `cabezas` | integer | no | `> 0` (cuadra con los animales creados) |
| `peso_total_kg` | numeric(10,2) | sí | `> 0` |
| `precio_total` | numeric(14,2) | sí | `> 0`, con `moneda` (check). Es el **precio pactado** con el vendedor, informativo en GA-1; **no** es el costo (en GA-2 el costo sale de la línea del libro, que separa el IVA) |
| `precio_incluye_iva` | boolean | sí | Obligatorio con `precio_total` (check): si el precio pactado lleva IVA |
| `guia_de_movilizacion`, `fecha_de_la_guia` | text, date | sí | Aviso si falta (G-13) |
| `estado` + anulación completa | | | |
| `observaciones` | text | sí | |

**`ganaderia.lineas_de_compras`** (liga con el libro, G-8 b; GP-8): `compra_id` (FK compuesta, on delete cascade),
`linea_de_documento_id`, `documento_de_compra_id` (FK compuesta `(linea_de_documento_id, documento_de_compra_id,
empresa_id)` a `libro_de_compras.lineas_de_documento` sobre `lineas_de_documento_llave_unica`; **usaTablasDe**).
Único `(empresa_id, linea_de_documento_id)` (una línea del libro alimenta una sola compra; una compra puede tener la línea
del ganado y la del flete). Índice `(documento_de_compra_id)`. RLS: empresa + padre `compras`.

Ganadería escucha `libro-de-compras.documento_por_anular` y `…_por_eliminar` y **rechaza** si el documento está ligado a
una compra vigente. **Corrección de `seguridad`**: la escucha corre con la RLS de quien anula el documento (un contador
puede no tener alcance sobre esa finca), así que **no** busca uniendo tablas con alcance. Pregunta a la función
`ganaderia.compra_vigente_del_documento(documento uuid)` (`security definer`, `search_path` vacío, SQL estático, solo
lectura, limitada a `empresa_id = current_setting('app.empresa_id')::uuid`, sin `execute` para `public`, con `execute`
para `arrancar_app`), que responde `(compra_id, numero, anio_de_numero)` de la compra **vigente** ligada. El mensaje dice
«Anule primero la compra de ganado N» solo si el operador puede ver esa compra (la lee por su repositorio); si no,
«El documento está ligado a una compra de ganado de una finca que usted no tiene asignada». Prueba con un operador de una
sola finca.

### 5.16 `ganaderia.ventas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero`, `anio_de_numero` | integer | no | Correlativo `ganaderia.ventas` |
| `fecha` | date | no | |
| `localidad_id` | uuid | no | Finca de origen; alcance |
| `cliente_id` | uuid | sí | FK `terceros.terceros (id)`; leído por su repositorio (§5) |
| `cliente` | text | no | Nombre copiado del tercero leído, o texto libre sin tercero |
| `cabezas` | integer | no | `> 0` (cuadra con las bajas) |
| `peso_total_kg` | numeric(10,2) | sí | `> 0` |
| `precio_por_kg`, `precio_total` | numeric(14,4), numeric(14,2) | sí | Informativos; con `moneda` |
| `guia_de_movilizacion`, `fecha_de_la_guia` | | sí | Aviso si falta |
| `modulo_del_documento` | text | sí | `in ('libro-de-ventas','cuentas-por-cobrar')` |
| `documento_de_venta_id` | uuid | sí | **Sin llave** (como el origen en Inventarios: el módulo puede estar apagado y su tabla aún no está en `main`); con el módulo (check); único parcial `(empresa_id, modulo_del_documento, documento_de_venta_id) where estado = 'vigente'` |
| `ligada_en`, `ligada_por` | timestamptz, uuid | sí | Con el documento |
| `estado` + anulación completa | | | |

**Un mismo respaldo (VISTA-98-B; sustituye a VISTA-96-E).**

> **Respuesta del representante del usuario (2027-01-02).** Una venta de Ventas y cobros respalda una sola venta de ganado. Una factura que cubre varias de esas ventas, o la del día, puede respaldar varias ventas de ganado, cada una ligada a una venta distinta. La factura ligada directamente desde el Libro de ventas se usa entera: respalda una sola venta de ganado y ocupa todas las ventas que cubre; y con una de sus ventas ligada, la factura ya no se puede ligar. Da lo mismo si la factura se registró antes o después de ligar. Ligar no crea ingreso. No es configurable, porque impide que una venta sin factura parezca facturada. Sustituye en esto a VISTA-96-E. Pendiente: una factura del Libro, o una sola venta de Ventas y cobros, que cubre ganado de dos fincas o animales con arete junto con cabezas de lote.

Cómo se hace (arquitecto de datos, 2027-01-02):

- **Choque** (`dominio/mismo-respaldo.ts`): dos respaldos chocan si son el mismo documento, o si uno es una factura del
  Libro y el otro una venta que esa factura cubre. Compartir solo la factura no es choque y no hay cierre transitivo. Al
  ligar se piden solo los pares del candidato (`ganaderia.facturas_de_las_ventas`, que Ventas y cobros contesta también
  apagado); al ofrecer, el Libro excluye las facturas ligadas y las de las ventas ligadas, y Ventas y cobros, las ventas
  ligadas y las que cubren las facturas ligadas desde el Libro. Las dos consultas no se juntan.
- **Lo ocupado** se lee con `ganaderia.respaldos_de_las_ventas()` (también de fincas que quien liga no ve). La migración
  `0041` quita `factura_del_documento_id`, `ventas_factura_unica` y `ventas_factura_con_documento`, y vuelve a crear la
  función sin la factura. Se conserva `ventas_documento_unico`.
- **Candado** `ganaderia.respaldos:<empresa>` (de transacción, en una sentencia propia y antes de cualquier lectura; la
  empresa sale de `contextoEnCurso()`): exclusivo al ligar, desligar y anular la venta de ganado; compartido al marcar un
  documento anulado. Registrar la factura o la venta de ganado y ofrecer documentos no lo toman.
- **Orden de candados:** `ganaderia.respaldos` va antes que las filas de Ganadería. Con `contabilidad.contabilizar` no
  hay un orden fijo: la anulación de una factura (o de una venta de Ventas y cobros) bloquea su documento, avisa (ahí
  Ganadería toma el compartido) y toma el de contabilizar cuando publica un evento con partida. No hay espera cruzada
  porque quien toma el exclusivo no contabiliza (ningún evento de venta de ganado tiene partida). Con el exclusivo tomado,
  los otros módulos solo se leen, sin `for update` ni `for share`. Si algún día un evento de venta de ganado se
  contabiliza, hay que fijar el orden entre los dos candados en ligar, desligar, anular y en las anulaciones que avisan.
- **Aislamiento:** READ COMMITTED (una prueba lo comprueba; con REPEATABLE READ el candado no protegería).

El rechazo (VISTA-98-C) solo sugiere anular las dos y registrarlas como una si son de la misma finca y de la misma forma
(arete o cabezas de lote); si no, ligar cada una a su venta de Ventas y cobros, cuando ese módulo está activo. «Reflejar
anulación de la SAT» avisa `libro-de-ventas.documento_por_anular` igual que la anulación normal, así la venta de ganado
queda marcada aunque Ventas y cobros esté apagado.

La liga se valida con una orden al módulo dueño (§9.1). **GP-7** decide si en vez de ligar después, Ganadería abre la venta
prellenada en Ventas y cobros. `documento_anulado` boolean `default false` y `documento_anulado_en` timestamptz nulo: los
marca la escucha de §9.1 cuando el documento ligado se anula.

**Corrección de `seguridad`**: las escuchas `libro-de-ventas.documento_por_anular` y el evento `venta_anulada` corren con la
RLS de quien anula; un `update` directo tocaría 0 filas sin error si ese usuario no tiene la finca. El marcado va por la
función `ganaderia.marcar_documento_de_venta_anulado(modulo text, documento uuid)` (`security definer`, `search_path`
vacío, limitada a la empresa de la transacción, solo toca `documento_anulado`, `documento_anulado_en` y el sello; sin
`execute` para `public`) que devuelve las filas marcadas. Prueba con un operador de una sola finca.

### 5.17 `ganaderia.bajas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `animal_id` | uuid | sí | FK compuesta; único parcial `(animal_id) where estado = 'vigente'`; con `lote_id`, `cabezas` y `categoria` para las bajas de lote (§22.4, GAN-9) |
| `fecha` | date | no | `>= fecha_de_alta` del animal (dominio) |
| `tipo` | text | no | `in ('venta','muerte','robo','extravio','consumo_interno','donacion','devolucion_al_propietario')`; el último solo para animales `de_tercero` (dominio) y sin avisos fiscales (§3.10). La permuta **no** es un tipo (§3.9) |
| `venta_id` | uuid | sí | FK compuesta a `ventas`; `(tipo = 'venta') = (venta_id is not null)` |
| `causa` | text | sí | `in ('enfermedad','accidente','parto','depredador','rayo','intoxicacion','sacrificio_sanitario','eutanasia','desconocida','otra')`; obligatoria en `muerte` (check). `sacrificio_sanitario` = ordenado por la autoridad (VISAR), puede tener indemnización (se anota en el detalle) |
| `detalle_de_causa` | text | sí | 1–300; obligatoria si `causa = 'otra'`, en `robo`, `extravio` y `donacion` (beneficiario) |
| `peso_kg` | numeric(7,2) | sí | |
| `retiro_forzado` | boolean | no | `default false`; con auditoría `autorizar` (§3.7); solo el caso de uso |
| `estado` + anulación completa | | | |
| `observaciones` | text | sí | |

Índices `(empresa_id, fecha, tipo) where estado = 'vigente'` (movimiento del hato, mortalidad). RLS: empresa + padre
`animales` (§5). `compras` y `ventas` llevan empresa + `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`.

### 5.18 `ganaderia.documentos_de_respaldo`

`clase` (`in ('guia_de_movilizacion','acta_notarial','acta_administrativa','informe_veterinario',
'certificacion_de_denuncia','orden_o_acta_del_maga','carta_de_venta','certificado','otro')`; corrección del contador: la
Ley del IVA art. 3 num. 7 pide el acta notarial y la certificación de la denuncia, con esos nombres),
`numero` text 1–60, `fecha` date, `emitido_por` text 1–120, `archivo_id` (FK `core.archivos`, `recurso_dueno =
'ganaderia.documentos'`, nulo hasta GAN-AR), y **exactamente uno** de `baja_id`, `compra_id`, `venta_id`, `traslado_id`
(FK compuestas nulas; check `num_nonnulls(...) = 1`). Índices parciales por cada dueño. RLS: empresa + padre (su dueño,
§5). Así una muerte puede tener acta **y** informe, y la venta su guía y su carta de venta. Se quitan con auditoría
`quitar` (recurso `ganaderia.documentos`, permanente). Agregar, ver y quitar exigen el permiso del dueño (§11.1). La
suficiencia del soporte está en §3.9.

### 5.19 Migraciones y datos existentes

`0000_gan1_catalogos` (establecimientos, fierros, razas, productos), `0001_gan2_animales` (animales con `parto_id`,
`compra_id`, `lote_id` y `baja_id` **todavía sin llave** y el check de `origen` limitado a `inventario_inicial` y `otra`),
`0002_gan2_historiales_sin_traslape --custom`, `0003_gan4_lotes_y_traslados` (agrega la llave de `lote_id`), `0004
--custom` (exclusión de lotes), `0005_gan5_pesajes`, `0006_gan6_reproduccion` (+ `--custom` de lactancias; agrega la llave
de `parto_id` y el origen `nacimiento`), `0007_gan7_sanidad`, `0008_gan8_leche`, `0009_gan9_compras_y_ventas` (compras,
líneas, ventas, bajas, documentos de respaldo, recursos permanentes; agrega las llaves de `compra_id` y `baja_id`, el
origen `compra` y el estado `dado_de_baja`; las funciones `security definer` de §5.15 y §5.16), `0014_gan9a_cierres` en el código real
(§5.21; se adelantó a GAN-9a), `0019_gan12_conteos` en el código real (§5.22). `propiedades_de_animales`, `animales.propiedad`, el origen `recibido_de_tercero` y
`establecimientos.tenencia` van en `0001`/`0002` si GP-13 los quiere desde GAN-2; si no, en una migración propia antes de
GAN-9 (con `propio` por omisión para los animales que ya existan). Cada llave se agrega en el paso que crea su tabla: así ningún paso deja una
columna con llave hacia una tabla que no existe. **No hay datos que
convertir** (el módulo es nuevo). El migrador ordena `parcelas` → `ganaderia` por `dependeDe` y `libro-de-compras`,
`inventarios` → `ganaderia` por `usaTablasDe`; la prueba `llaves-entre-esquemas` debe aceptar las llaves de §5.

### 5.20 Privilegios

**[corregido por `seguridad`]** Ganadería clasifica **todas** sus tablas en `core/base-datos/restricciones-de-ganaderia.ts`
(`RESTRICCIONES_DE_GANADERIA`, sumada a `RESTRICCIONES_DE_PRIVILEGIOS` como la de Ventas y cobros; las que no restringe,
con `null`). Protege la trazabilidad del hato frente a una inyección SQL o un error de programación, en un rubro donde el
fraude típico es borrar bajas o cambiar aretes.

| Tabla | Restricción |
|---|---|
| `cambios_de_identificacion` | `sin: ['update', 'delete']` |
| `bajas`, `compras`, `traslados`, `partos` | `sin: ['delete']`, `actualizarSolo: [...ANULACION, ...SELLO]` |
| `ventas` | `sin: ['delete']`, `actualizarSolo: [...ANULACION, 'modulo_del_documento', 'documento_de_venta_id', 'ligada_en', 'ligada_por', 'documento_anulado', 'documento_anulado_en', ...SELLO]` |
| `cierres` | `sin: ['update', 'delete']` |
| Todas las demás | `null` |

`ANULACION` y `SELLO` como en Ventas y cobros (`estado`, `anulado_en`, `anulado_por`, `motivo_de_anulacion`;
`actualizado_en`, `actualizado_por`). Las cascadas desde `core.empresas` (y desde `animales` hacia sus historiales) corren
como el dueño de la tabla, así que borrar una empresa o eliminar un animal registrado por error no se rompe. Ojo: con
`cambios_de_identificacion` sin `delete`, `EliminarAnimal` solo procede si el animal **no** tiene cambios de
identificación (el borrado en cascada sí funciona, pero el caso de uso lo exige igual: un animal con cambios ya tiene
historia).

### 5.21 `ganaderia.cierres` (§3.11)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `accion` | text | no | `in ('cerrar','reabrir')` |
| `cerrado_hasta` | date | no | La fecha de cierre que queda vigente tras esta fila |
| `motivo` | text | sí | 10–300 tras `btrim`; obligatorio en `reabrir` (check) |

Solo se agrega (privilegios, §5.20); la vigente es la última fila de la empresa (índice `(empresa_id, creado_en desc)`).
Dominio: `cerrar` exige una fecha posterior a la vigente y no futura; `reabrir`, una anterior. RLS: empresa (el cierre es
de la empresa entera, no por finca: un encargado de una sola finca no cierra ni reabre si no tiene el permiso). Lectura
por la orden interna `CierreDeGanaderia.fechaVigente()`, que usan todos los casos de uso de §3.11.

### 5.22 Conteos (§3.12)

**`ganaderia.conteos`**: `localidad_id` (FK compuesta; alcance), `fecha`, `alcance` (`in ('finca','potrero')`, GAN-12d), `responsable` text 1–120, `jornada_id` nulo,
`estado` (`in ('abierto','cerrado','anulado')` + anulación completa), `cerrado_en`, `observaciones`. RLS: empresa +
alcance. Índice `(empresa_id, localidad_id, fecha desc)`.

**`ganaderia.lineas_de_conteo`**: `conteo_id` (FK compuesta, on delete cascade), `parcela_id` nulo (FK compuesta con la
localidad del conteo), `especie`, `lote_id` nulo (§22.4), `categoria`, `propiedad`, `cabezas_contadas` integer `>= 0`, `cabezas_en_sistema` integer nulo
(foto al cerrar; solo servidor), `localidad_id` (la finca del conteo, para que la llave del potrero la fuerce), único `(conteo_id, especie, parcela_id, lote_id, categoria, propiedad)` con `nulls not distinct`. RLS:
empresa + padre `conteos`.

**`ganaderia.animales_contados`** (opcional, conteo por arete en la Manga): `conteo_id`, `animal_id` (FK compuestas),
único `(conteo_id, animal_id)`. RLS: empresa + padre `conteos`.

## 6. Reglas (un caso de uso por acción)

### 6.1 Catálogos
Crear, editar, inactivar, reactivar y eliminar (sin uso) establecimientos, fierros, razas y productos sanitarios; semilla
perezosa de razas. Errores `*_en_uso` al traducir la llave (409).

### 6.2 Animales
- `DarDeAltaAnimal` (inventario inicial u otra): crea el animal, su primera categoría (motivo `alta`), su ubicación, su
  lote y su fierro; peso al alta opcional (crea el pesaje). Avisa si el potrero no es de pastoreo (§3.5).
- `EditarAnimal`: datos descriptivos. Cambiar arete o DIIO pasa por `CambiarIdentificacion` (historial + auditoría
  `corregir`).
- `Reclasificar`: cierra la categoría vigente y abre otra (propuesta por el dominio o manual).
- `EliminarAnimal`: solo si se registró por error: sin eventos (salvo su pesaje de alta), sin crías, sin baja; auditoría
  `eliminar` con el DTO. Un animal con historia se da de **baja**, no se borra.
- `RegistrarFierro` (antes `RegistrarHerraje`; «herraje» queda para los caballos, §22.6.4): fierro propio o ajeno con fecha.
- Editar `sexo`, `especie`, `castrado`, `fecha_de_nacimiento`, `fecha_de_alta`, `madre_id` o `padre_id` cambia la
  categoría, el movimiento del hato y el inventario fiscal: auditoría `corregir` con el anterior (recurso
  `ganaderia.animales`, permanente) y revisión del cierre (§3.11).
- `CambiarPropiedad` (§3.10): cierra la vigente y abre otra con fecha y motivo; auditoría `corregir`; revisa el cierre.

### 6.3 Lotes, ubicación y traslados
`CrearLote`, `EditarLote`, `CerrarLote`, `ReabrirLote` (auditoría `reabrir`), `AgregarAlLote`/`SacarDelLote` (en serie),
`Trasladar` (animales o lote, interno o entre fincas, con la regla de §3.5), `AnularTraslado` (solo el último de cada
animal; restituye las ubicaciones), `GuardarPotrero`.

**Límites por solicitud** (corrección de `seguridad`, CWE-770): los arreglos de `RegistrarPesajes`,
`RegistrarAplicaciones`, `RegistrarControlesLecheros`, `AgregarAlLote`, `SacarDelLote` y `Trasladar` llevan `.max(1000)`
en Zod (un lote mayor se mueve en varias solicitudes, o por `lote_id`, que no manda la lista). Las rutas en serie y los
reportes pesados (movimiento del hato, kárdex, existencias, conteo) llevan un límite de solicitudes por usuario (como
`limitarSubidas`: 30 por minuto para las series, 10 por minuto para los reportes que exportan).

### 6.4 Eventos
`RegistrarPesaje(s)` (uno o la serie de una jornada, en una transacción; idempotente por `clave_de_captura`),
`EditarPesaje`, `EliminarPesaje`; `RegistrarServicio`, `RegistrarDiagnostico`, `RegistrarParto`, `AnularParto`,
`RegistrarSecado`, `RegistrarDestete`; `RegistrarAplicacion(es)`, `AnularAplicacion`; `RegistrarOrdeno`, `CorregirOrdeno`,
`EliminarOrdeno`; `RegistrarControlLechero(s)`, `CorregirControlLechero`, `EliminarControlLechero`; `EliminarJornada`
(§5.10). Toda eliminación de un evento: auditoría `eliminar` con el DTO.

Reglas: el evento no puede ser anterior al alta ni posterior a la baja del animal (`evento_fuera_de_la_vida`); un servicio,
diagnóstico o parto solo en hembras (`evento_solo_para_hembras`); un parto exige que la hembra no tenga otro en los últimos
`dias_minimos_entre_partos` (aviso, no bloqueo: puede ser un error de captura del anterior); una lactancia solo en vacas.

### 6.5 Altas y bajas
`RegistrarCompra` (encabezado + animales + líneas del libro opcionales; aviso FESP), `LigarLineasDeCompra`,
`AnularCompra` (exige que sus animales no tengan eventos posteriores salvo pesajes ni bajas; los elimina con auditoría);
`RegistrarVenta` (encabezado + bajas; revisa retiros), `LigarDocumentoDeVenta`, `DesligarDocumentoDeVenta` (auditoría
`quitar`), `AnularVenta`; `RegistrarBaja` (muerte, robo, extravío, consumo, donación), `AnularBaja`;
`AgregarDocumentoDeRespaldo`, `QuitarDocumentoDeRespaldo`; `DevolverAlPropietario` (§3.10).

Todos revisan el cierre (§3.11). `AnularCompra` elimina sus animales con una entrada de auditoría `eliminar` por animal
bajo `ganaderia.animales` (además del `anular` de la compra) y borra sus líneas del libro (`lineas_de_compras`), así el
documento del libro queda libre. Los avisos fiscales (FESP, IVA por faltante, retiros, donación) piden el régimen con
`libro-de-compras.regimen_en_la_fecha` y no bloquean.

### 6.6 Cierre y conteo
`CerrarGanaderia`, `ReabrirGanaderia` (§3.11; auditoría `cerrar` / `reabrir`). `AbrirConteo`, `RegistrarLineasDeConteo`
(o animales contados en la Manga), `CerrarConteo` (fija la foto del sistema), `AnularConteo` (auditoría `anular`).
`RegistrarFaltanteDelConteo` abre `RegistrarBaja` prellenada (extravío o robo) desde la diferencia.

## 7. Cálculos (dominio puro, con pruebas)

- `ganancia-diaria.ts`: GDP entre dos pesajes `(p2 − p1) / días`, y del lote con pesajes de grupo; proyección a la meta
  («a este ritmo llega a 450 kg el 14-mar»); con menos de 7 días entre pesajes no se informa (ruido de la báscula).
- `categoria-propuesta.ts` (§3.2), `estado-reproductivo.ts` (§3.3), `indicadores-reproductivos.ts` (§3.6).
- `fecha-probable-de-parto.ts`: diagnóstico − días de gestación + `dias_de_gestacion` de la especie (283 bovino, 310
  búfalo; configuración).
- `retiro.ts`: fecha + días; el mayor de las aplicaciones vigentes.
- `carga-animal.ts`: UA/ha (§3.5).
- `balance-de-leche.ts`: producida = entregada + terneros + consumo + descarte + merma; % de merma.
- `movimiento-del-hato.ts`: inicial + altas por origen ± reclasificaciones ± cambios de propiedad − bajas por tipo =
  final, por categoría, **solo de lo propio** (y lo `en_sociedad` en su columna); prueba de que el final de un mes es el
  inicial del siguiente.
- `soporte-de-baja.ts` (suficiente, débil o sin soporte, §3.9), `cierre.ts` (§3.11), `diferencias-de-conteo.ts` (§3.12).
- Conversión de unidades para mostrar (kg ↔ lb con 2.20462; litros ↔ botellas con el factor configurado), compartida con
  el cliente como en Parcelas.

## 8. Carga inicial (EM-2)

GA-1 **no tiene saldos** (no lleva dinero): no exige la carga abierta; el inventario inicial de animales puede tener fecha
de alta anterior a la fecha de inicio. Responde `empresas.revisar_cierre_de_carga` solo con un aviso cuando hay animales
sin categoría de alta coherente con su edad o sin peso al alta (necesario en GA-2). Cifra: «Cabezas en el hato al corte».
En GA-2, la valuación inicial del hato será un saldo y se ligará a la apertura de Contabilidad (§10).

**Advertencia práctica** (contador): mientras no exista GA-2, el informe de inventarios a la SAT del 30-06 y del 31-12
necesita valores que GA-1 no da. El reporte Existencias de ganado lo dice en su encabezado: «Cabezas por categoría. El
valor se calcula fuera del sistema con el método de valuación de la empresa».

## 9. Integración (`core/contratos/ganaderia.contratos.ts`)

### 9.1 Mediador (dentro de la transacción)

| Nombre | Tipo | Quién atiende | Para qué |
|---|---|---|---|
| `parcelas.obtener_parcela_en_fecha` | orden (existe) | Parcelas | Uso y superficie útil del potrero: aviso de uso y carga animal |
| `parcelas.parcela_por_inactivar` | aviso (existe) | **Ganadería escucha** | Rechaza `parcela_con_animales` si hay ubicaciones vigentes en la fecha o después |
| `parcelas.parcela_por_eliminar` | aviso (existe) | **Ganadería escucha** | Rechaza si la parcela tiene historia ganadera (la llave también lo impide; el mensaje es claro) |
| `parcelas.uso_por_cerrar`, `superficie_por_cambiar` | avisos (existen) | No escucha | El uso de Parcelas es informativo para el ganado; Ganadería avisa al ubicar |
| `libro-de-compras.regimen_en_la_fecha` | orden (existe) | Libro de compras | Avisos de IVA (retiro, donación, faltante) y de factura especial (§3.8, §3.9); si está apagado, sin aviso |
| `libro-de-compras.documento_por_anular` / `_por_eliminar` | avisos (existen) | **Ganadería escucha** | Rechaza si hay una compra de ganado vigente ligada, preguntando a `ganaderia.compra_vigente_del_documento` (§5.15; sin depender de la RLS de quien anula) |
| `libro-de-ventas.buscar_autorizacion` | orden (de VCJ) | Libro de ventas | Ligar la venta por el número de autorización FEL |
| `cuentas-por-cobrar.obtener_venta` | orden **nueva** (adenda pequeña en Ventas y cobros) | Ventas y cobros | Ligar una venta de control por su número; responde id, fecha, cliente y total |
| `libro-de-ventas.documento_por_anular` y `…_por_eliminar` (siempre, con o sin destino) / Ventas `venta_por_anular` | aviso / aviso | **Ganadería escucha** | Marca la venta de ganado «documento anulado» (no la anula: el ganado ya salió) y la vuelve a la lista sin documento, por `ganaderia.marcar_documento_de_venta_anulado` (§5.16) |
| `contabilidad.estado_de_la_fecha` | orden (existe) | Contabilidad | Solo si GP-14 elige el cierre de Contabilidad en vez del propio (§3.11) |
| `inventarios.registrar_salida_para_otro_modulo` / `anular_documento_de_origen` | órdenes (adenda INV-GA) | Inventarios | Descargar medicinas y alimento (GAN-10) |
| `ganaderia.animales_en_parcela` | orden **nueva** (Ganadería atiende) | — | Para Cultivos (rastrojo, pastoreo de residuos) y el panel; `{ parcelaId, fecha }` → `{ cabezas, unidadesAnimal }` |

### 9.2 Eventos (con `PublicadorDeEventos`: quedan en `core.registro_de_eventos` para que GA-2 los procese desde el inicio)

Todos llevan `empresaId`, `localidadId` y `fecha`; dinero en centavos con su moneda.

| Evento | Datos propios |
|---|---|
| `ganaderia.animales_dados_de_alta` | `origen`, `compraId?`, `partoId?`, animales `{ animalId, categoria, proposito, pesoKg? }` |
| `ganaderia.alta_anulada` | Compra o parto anulado, animales |
| `ganaderia.animal_reclasificado` | `animalId`, categoría y propósito anterior y nuevo, `motivo` |
| `ganaderia.animales_trasladados` | `trasladoId`, origen, destino, animales |
| `ganaderia.baja_registrada` / `baja_anulada` | `bajaId`, `animalId`, `tipo`, `causa?`, `ventaId?`, `pesoKg`, `soporte` (`suficiente`, `debil`, `sin_soporte`), `propiedad` |
| `ganaderia.propiedad_cambiada` | `animalId`, propiedad anterior y nueva, `porcentajePropio?` |
| `ganaderia.venta_de_ganado_registrada` / `_anulada` / `_ligada` | `ventaId`, cabezas, peso, precio, documento |
| `ganaderia.compra_de_ganado_registrada` / `_anulada` / `_ligada` | `compraId`, cabezas, precio, líneas del libro |
| `ganaderia.leche_registrada` / `_corregida` | `ordenoId`, litros por destino |
| `ganaderia.aplicacion_registrada` | `aplicacionId`, `documentoDeInventarioId?` |

En GA-1 Contabilidad **no** sabe contabilizar ninguno (no están en su lista de nombres): quedan registrados. GA-2 decide
cuáles generan partida (§10).

## 10. GA-2: valoración y contabilidad (esbozo; diseño propio cuando se respondan G-2 a G-10)

No se programa nada de esto en GA-1, pero GA-1 deja listo lo que necesita: eventos con cabezas, pesos y documentos;
compras ligadas a líneas del libro; consumos de Inventarios con su origen; categorías con historial.

### 10.1 Tablas previstas

| Tabla | Para qué |
|---|---|
| `politicas_de_valuacion` | Por empresa y **clase** (consumible, productor) y desde una fecha: `modelo` (`costo`, `valor_razonable`, G-2), método fiscal de valuación de ganado (dictamen §3.2, por confirmar), prorrateo (`dias_animal`, `kg_ganados`, `cabezas`, G-5), reparto de las productoras (`% leche`, `% ternero`, G-6). La fecha de inicio es el **inicio de un período fiscal (1 de enero)**, con una valuación inicial del hato a esa fecha que cuadre con el saldo de activos biológicos de Contabilidad. El método fiscal, una vez elegido, no cambia (cambiarlo probablemente requiere autorización de la SAT, certeza C): el cambio se bloquea salvo con una fila nueva desde otro 1 de enero y auditoría |
| `costos` | Acumulación por lote o por animal: origen (compra, salida de inventario, mano de obra asignada, depreciación, renta de potrero, otro), monto, fecha, `aplica_a_fiscal` (G-3: dos libros, como Activos fijos) |
| `cierres_de_costo` | Cierre mensual: prorrateo del lote a sus animales por días-animal, depreciación de productoras maduras (vida útil productiva, residual = precio de descarte), costo de la leche del mes |
| `valores_por_animal` | Valor contable y base fiscal de cada animal al cierre (de ahí salen el costo de venta, la pérdida por muerte y las existencias al 30-06 y 31-12) |
| `precios_de_referencia` | Precio por libra o kg en pie por categoría y fecha (subasta), para el valor razonable menos costos de venta |
| `revaluaciones` | Ajuste a valor razonable por cierre, con el diferido que calcule Contabilidad (dictamen §3.6) |

### 10.2 Hechos contables previstos

Compra de ganado (reclasifica la línea del libro de `gasto_por_concepto` o del puente a `activos_biologicos`); consumo de
inventario para ganado (de gasto a costo acumulado); cierre de costo del mes; nacimiento con valor razonable (ganancia en
el reconocimiento inicial); reclasificación consumible → productor; depreciación de productoras; costo de venta del
ganado vendido; pérdida por muerte, robo o extravío; leche cosechada al inventario o al costo de venta; cambio en valor
razonable.

### 10.3 Roles de enlace previstos (G-10, con Contabilidad)

`activos_biologicos_consumibles` (llave: corriente / no corriente), `activos_biologicos_productores`,
`depreciacion_acumulada_productores`, `gasto_depreciacion_productores`, `costo_de_produccion_ganadera` (llave: lote o
finalidad), `costo_de_ventas_ganado`, `perdida_por_bajas_de_ganado` (y `perdidas_no_deducibles` si no hay soporte),
`ganancia_en_reconocimiento_inicial`, `cambio_en_valor_razonable_de_activos_biologicos`, `leche_en_inventario`.
Contabilidad pregunta las llaves con `contabilidad.llaves_de_enlace`.

### 10.4 Reproductor de raza (G-7 b)

El animal con `registro_genealogico` y propósito `reproductor` puede ligarse a un activo de la clase `reproductores` en
Activos fijos (`activo_fijo_id`); la depreciación **fiscal** vive allá, la **contable** de la productora en Ganadería. La
baja manda la orden `activos-fijos.dar_de_baja` (R-8). Una vaca comercial **nunca** va a Activos fijos (dictamen §3.3).
El animal ligado **sale de las existencias fiscales de ganado** (ya se informa como activo fijo) y el reporte de
Existencias lo muestra aparte, para no contarlo dos veces.

## 11. Permisos, auditoría, errores y configuración

### 11.1 Permisos (PLAN §3.5; ninguno `soloSuperacceso`)

| Recurso | Permisos |
|---|---|
| Establecimientos | `ganaderia.establecimientos.ver`, `.crear`, `.editar`, `.eliminar`, `.exportar` |
| Fierros | `ganaderia.fierros.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Razas | `ganaderia.razas.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Productos sanitarios | `ganaderia.productos-sanitarios.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Potreros | `ganaderia.potreros.ver`, `.editar`, `.exportar` |
| Animales | `ganaderia.animales.ver`, `.crear` (inventario inicial, otras altas, recibido de tercero), `.editar` (datos, identificación, herraje, reclasificar, propiedad), `.eliminar` (registrados por error), `.importar`, `.exportar` |
| Lotes | `ganaderia.lotes.ver`, `.crear`, `.editar` (cerrar, reabrir, agregar y sacar animales), `.eliminar`, `.importar`, `.exportar` |
| Traslados | `ganaderia.traslados.ver`, `.crear`, `.anular` |
| Jornadas | `ganaderia.jornadas.ver`, `.crear`, `.editar` (cerrar), `.eliminar` (además, el `.eliminar` de cada clase de evento que contiene, §5.10) |
| Pesajes | `ganaderia.pesajes.ver`, `.crear`, `.editar`, `.eliminar` |
| Reproducción | `ganaderia.reproduccion.ver`, `.crear` (servicios, diagnósticos, partos, secados, destetes), `.editar`, `.eliminar` (servicios, diagnósticos), `.anular` (partos) |
| Sanidad | `ganaderia.sanidad.ver`, `.crear`, `.anular` (las que descargaron inventario), `.eliminar` (las demás) |
| Retiros | `ganaderia.retiros.forzar` |
| Leche | `ganaderia.leche.ver`, `.crear` (ordeños, entregas, controles), `.editar` (corregir), `.eliminar` |
| Compras de ganado | `ganaderia.compras.ver` (con precios), `.crear`, `.editar` (ligar y quitar líneas del libro), `.anular` |
| Ventas de ganado | `ganaderia.ventas.ver` (con precios), `.crear`, `.ligar` (ligar y desligar el documento; desligar se audita como `quitar`), `.anular` |
| Bajas | `ganaderia.bajas.ver`, `.crear` (muerte, robo, extravío, consumo, donación, devolución al propietario), `.anular` |
| Documentos de respaldo | Sin permiso propio: **heredan el del dueño**. Ver: el `.ver` del dueño; agregar y quitar: `ganaderia.bajas.crear`, `ganaderia.compras.editar`, `ganaderia.ventas.ligar` o `ganaderia.traslados.crear` según el dueño |
| Cierre | `ganaderia.periodos.ver`, `.cerrar`, `.reabrir` |
| Conteos | `ganaderia.conteos.ver`, `.crear` (abrir, contar, cerrar), `.anular` |
| Reportes | `ganaderia.reportes.ver`, `.exportar` |

Cada ruta exige el permiso de su acción real (corrección de `seguridad`, PLAN §3.5): editar un pesaje es `.editar`, no
`.crear`; anular un parto es `.anular`; eliminar una aplicación sin descarga es `.eliminar`; eliminar un ordeño es
`.eliminar`; ligar o desligar un documento de venta es `.ligar`.

El vaquero recibe `animales.ver`, `pesajes.ver`/`.crear`, `sanidad.ver`/`.crear`, `leche.ver`/`.crear`,
`reproduccion.ver`/`.crear` y `jornadas.ver`/`.crear` sin ver precios. Sin `recursosConAlcance` propio: usa el de
`empresas.localidades`.

**Precios** (corrección de `seguridad`): sin `compras.ver` el **servidor** quita `precio_total`, `precio_incluye_iva` y
`moneda` de las compras; sin `ventas.ver`, `precio_por_kg`, `precio_total` y `moneda` de las ventas. Vale para el DTO (también
el de la ficha del animal y su kárdex), la exportación a Excel y los reportes (Compras y ventas, Kárdex); no basta con
ocultarlos en la pantalla. Prueba de API con un usuario con `reportes.ver`, `reportes.exportar` y `animales.ver` pero sin
`compras.ver` ni `ventas.ver`: ninguna respuesta ni ningún Excel trae esos campos.

### 11.2 Auditoría (dentro de la unidad de trabajo)

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
| Inactivar, reactivar, eliminar catálogos | `ganaderia.<plural>` | según la acción | DTO |
| Eliminar animal | `ganaderia.animales` | `eliminar` | DTO con historiales |
| Cambiar arete o DIIO | `ganaderia.animales` | `corregir` | DTO de identificación |
| Editar sexo, especie, castrado, fechas de nacimiento o de alta, madre o padre; cambiar propiedad | `ganaderia.animales` | `corregir` | DTO anterior |
| Crías que borra `AnularParto`; animales que borra `AnularCompra` | `ganaderia.animales` | `eliminar` | DTO de cada animal (además de la entrada del parto o la compra) |
| Anular traslado | `ganaderia.traslados` | `anular` | DTO con sus ubicaciones |
| Cerrar o reabrir lote; eliminar lote | `ganaderia.lotes` | `cerrar` / `reabrir` / `eliminar` | DTO |
| Eliminar jornada con sus eventos | `ganaderia.jornadas` + el recurso de cada evento | `eliminar` | Una entrada por evento con su DTO y una de la jornada |
| Editar o eliminar pesaje | `ganaderia.pesajes` | `corregir` / `eliminar` | DTO |
| Eliminar servicio o diagnóstico; anular parto (y sus crías) | `ganaderia.reproduccion` | `eliminar` / `anular` | DTO |
| Anular o eliminar aplicación | `ganaderia.sanidad` | `anular` / `eliminar` | DTO |
| Forzar retiro | `ganaderia.retiros` | `autorizar` | Operación, animal, producto, aplicación, fecha hasta, motivo y usuario (§3.7) |
| Corregir o eliminar ordeño; corregir o eliminar control lechero | `ganaderia.leche` | `corregir` / `eliminar` | DTO (el ordeño con sus entregas) |
| Anular compra; ligar o quitar líneas | `ganaderia.compras` | `anular` / `quitar` | DTO con animales y líneas |
| Anular venta; desligar documento | `ganaderia.ventas` | `anular` / `quitar` | DTO con bajas |
| Anular baja | `ganaderia.bajas` | `anular` | DTO |
| Quitar documento de respaldo | `ganaderia.documentos` | `quitar` | DTO |
| Cerrar o reabrir Ganadería | `ganaderia.periodos` | `cerrar` / `reabrir` | Fecha anterior y nueva, motivo |
| Anular conteo | `ganaderia.conteos` | `anular` | DTO con sus líneas |

**Permanentes** (no se depuran mientras exista la empresa): `ganaderia.animales`, `ganaderia.bajas`,
`ganaderia.compras`, `ganaderia.ventas`, `ganaderia.traslados` (soporte de la deducción de pérdidas y del informe de
inventarios, dictamen §3.5 y §3.7), `ganaderia.documentos` (quitar un acta o una denuncia destruye el soporte de la
deducción y de la excepción del IVA), `ganaderia.reproduccion` (anular un parto elimina crías, que son existencias),
`ganaderia.retiros` (inocuidad y responsabilidad legal) y `ganaderia.periodos`.

### 11.3 Errores nuevos (código propio, familias del core)

`DatoInvalido`: `arete_repetido_en_hato`, `diio_repetido_en_hato`, `arete_obligatorio`, `madre_no_es_hembra`,
`padre_no_es_macho`, `codigo_de_lote_repetido`, `cue_invalido`, `destinos_de_leche_no_cuadran`, `entregas_no_cuadran`,
`fecha_futura`, `muerte_sin_causa`, `motivo_muy_corto`, `propietario_obligatorio`, `porcentaje_invalido`. `ReglaDeNegocioInfringida`: `evento_fuera_de_la_vida`, `evento_solo_para_hembras`,
`animal_dado_de_baja`, `animal_en_retiro`, `leche_en_retiro`, `parcela_de_otra_localidad`, `parcela_con_animales`,
`lote_cerrado`, `lote_con_animales`, `traslado_no_es_el_ultimo`, `alta_con_eventos`, `compra_ligada_en_ganaderia`,
`documento_de_venta_ya_ligado`, `animal_con_historia` (eliminar), `localidad_fuera_de_alcance`,
`periodo_cerrado_en_ganaderia` (con `cerradoHasta` en los detalles), `conteo_cerrado`, `devolucion_solo_de_ganado_ajeno`.
`compra_ligada_en_ganaderia` y `documento_de_venta_ya_ligado` solo muestran el número de la compra o la venta si el
operador puede verla (§5.15). `RecursoNoEncontrado`
para lo que RLS oculta.

### 11.4 Configuración (`configuracion.ts`; solo `instalacion` y `empresa`)

| Clave | Nivel | Por omisión | Para qué |
|---|---|---|---|
| `ganaderia.unidades.peso_para_mostrar` | empresa, instalación | `lb` | `kg` o `lb` (en Guatemala el ganado se negocia por libra); se guarda en kg; `publica: true` |
| `ganaderia.unidades.litros_por_botella` | instalación | `0.75` | Para mostrar botellas; `publica: true` |
| `ganaderia.unidades.leche_para_mostrar` | empresa, instalación | `litro` | `litro` o `botella`; `publica: true` |
| `ganaderia.carga.kg_por_unidad_animal` | empresa, instalación | `450` | UA |
| ~~`ganaderia.categorias.meses_para_novilla` / `meses_para_toro` / `meses_de_destete`~~ | — | — | **Reemplazadas por registros por especie (§22.4.2)** |
| ~~`ganaderia.reproduccion.dias_de_gestacion_bovino` / `_bubalino`~~ | — | — | **Reemplazadas por `ganaderia.reproduccion.dias_de_gestacion` por especie (§22.4.2)** |
| `ganaderia.reproduccion.dias_para_diagnostico` | empresa, instalación | `45` (por especie, §22.4.2) | Lista «Por palpar» |
| `ganaderia.reproduccion.dias_antes_del_parto_para_secar` | empresa, instalación | `60` (por especie, §22.4.2) | Lista «Por secar» |
| `ganaderia.reproduccion.dias_minimos_entre_partos` | instalación | `280` (por especie, §22.4.2) | Aviso de parto repetido |
| `ganaderia.ventas.dias_para_ligar_documento` | empresa, instalación | `15` | Solo marca **en rojo** la venta sin documento; aparece en «Ventas sin documento» desde el día siguiente (la ley exige el documento al entregar, §3.9) |
| `ganaderia.leche.control_por_vaca` | empresa, instalación | `false` | GP-6; `publica: true` |
| `ganaderia.conteos.alcance_predeterminado` | empresa, instalación | `finca` | `finca` o `potrero`: cómo se abre un conteo (GAN-12d); `publica: true` |
| `ganaderia.ubicacion.potrero_obligatorio` | empresa, instalación | `false` | El alta (formulario, Excel y compra) y el traslado exigen el potrero (GAN-12e); `publica: true` |

## 12. Cliente (`cliente/src/modulos/ganaderia/`)

### 12.1 Pantallas

| Sección | Pantalla | Forma |
|---|---|---|
| Operación | **Hato** (inicio del módulo) | Buscador grande por arete o nombre con teclado numérico; filtros por finca, potrero, lote, categoría, estado reproductivo; tarjetas con arete, nombre, categoría, último peso, GDP, etiquetas «En retiro», «Preñada 6 m», «Sin arete». Contadores arriba (cabezas por categoría) |
| Operación | **Ficha del animal** | Encabezado con arete, DIIO, fierro, foto opcional (v2); pestañas Línea de tiempo (todos los eventos), Pesos (gráfica y GDP), Reproducción, Sanidad (retiros), Leche, Crías, Datos. Botones grandes: Pesar, Aplicar, Servicio, Palpar, Parto, Mover, Dar de baja |
| Operación | **Manga** (jornada) | Elegir finca, lote y actividad → pantalla de captura en serie: arete (teclado numérico, autocompleta) → dato (peso, producto, resultado) → «Siguiente». Lista de lo capturado con deshacer; se guarda cada fila al tocar «Siguiente» (idempotente) |
| Operación | **Ordeño del día** | Turno, litros totales, vacas, destinos con la merma calculada, entregas por comprador; aviso de vacas en retiro |
| Operación | **Mover** | Elegir lote o animales (marcar en la lista) → destino (finca y potrero) → guía si sale de la finca |
| Operación | **Pendientes** | Por palpar, próximos partos, por secar, por destetar, terneros sin arete, en retiro, ventas sin documento (desde el día siguiente; en rojo tras el plazo), bajas sin soporte o con soporte débil, cierre sugerido tras el 30-06 y el 31-12 |
| Operación | **Conteo** | Por finca: cabezas por potrero, categoría y propiedad, o por arete en la Manga; cerrar y ver diferencias; registrar el faltante como baja |
| Administración | **Cierre de Ganadería** | Fecha vigente, historial; cerrar y reabrir con motivo |
| Operación | **Lotes y planes de levante** | Lista con avance (peso promedio contra la meta, GDP real contra la meta, días a la meta); ficha con animales y pesajes de lote |
| Operación | **Compras de ganado**, **Ventas de ganado**, **Bajas** | Lista y formulario en página; ligar documento con buscador (proveedor y fecha; autorización FEL o número de venta) |
| Administración | **Animales** (Excel: inventario inicial), **Lotes**, **Fierros**, **Razas**, **Productos sanitarios**, **Establecimientos**, **Potreros** | Recurso completo o catálogo con el generador |
| Reportes | §13 | Imprimir y exportar |

### 12.2 En el celular, en el campo

- Objetivo: **registrar un pesaje en menos de 5 segundos** desde la Manga (arete + peso + «Siguiente»), y una vacunación
  de un lote entero en dos toques (producto + «Aplicar a los 48 del lote», con excepciones).
- Botones de 48 px, teclado numérico (`inputmode="numeric"`/`"decimal"`), sin desplegables largos (buscador con
  autocompletar), confirmación visual por fila, modo oscuro legible al sol (contraste alto).
- La fecha por omisión es hoy; se puede cambiar (las libretas de campo se pasan después), nunca futura.

### 12.3 Conexión inestable

La app solo funciona con conexión (`CLAUDE.md`). Cada fila de la Manga, el ordeño y el parto llevan `clave_de_captura`
(uuid del cliente) con la regla de Ventas §4.7: misma clave y mismo contenido devuelve lo ya creado; distinto contenido,
409 `clave_de_captura_reutilizada`. Así un reintento con mala señal no duplica pesos. La captura **sin** conexión es GP-2.

Reglas de `seguridad`: la clave se valida como uuid con Zod; el registro por la clave se busca **dentro de la unidad de
trabajo**, con la RLS de §5 (padre con alcance); «mismo contenido» compara también el animal y el operador
(`creado_por`), no solo los datos; el 409 no devuelve el contenido guardado.

### 12.4 Forma del código

La página solo arma; composables `usarHato`, `usarFichaDeAnimal`, `usarManga`, `usarOrdeno`, `usarTraslado`,
`usarPendientes`; lógica pura en `edicion-de-*.ts` (GDP, conversión de unidades, merma, propuesta de categoría) con
pruebas. Gráfica de pesos con SVG propio (sin dependencias nuevas en GA-1).

## 13. Reportes (sección Reportes: imprimir y exportar)

| Reporte | Contenido | Filtros |
|---|---|---|
| **Movimiento del hato** | Por categoría: inicial + nacimientos + compras + otras altas ± reclasificaciones − ventas − muertes − robos/extravíos − consumo − donaciones = final, en cabezas (en valor con GA-2) | Desde, hasta, finca, especie |
| **Existencias de ganado a una fecha** | Cabezas **propias** por categoría, finca y propósito: las de las fincas de la empresa más las que están en finca ajena, con el subtotal «de ellas, en finca ajena: N» (el inventario son los activos que la empresa controla, estén donde estén; NIIF para las pymes 34.3; regla fija); aparte: en sociedad (con su porcentaje), ajeno en la finca (no es de la empresa) y reproductores ligados a Activos fijos (no se cuentan aquí, §10.4). Preparado para el 30-06 y el 31-12; encabezado: «El valor se calcula fuera del sistema con el método de valuación de la empresa» (en GA-2 con el valor y el método) | Fecha, finca |
| **Kárdex del animal** | Identificaciones, fierros, ubicaciones, categorías, pesos, reproducción, sanidad, alta y baja con sus documentos | Animal |
| **Bajas con su soporte** | Muertes, robos y extravíos con causa y documentos; marca «suficiente», «débil» o «sin soporte» según §3.9; en régimen general, columna «posible IVA por faltante» | Desde, hasta, tipo, finca |
| **Balance de leche** | Por finca y mes: producida, entregada **por comprador y período** (quincena o mes, para cuadrar contra lo facturado), terneros, consumo interno, descarte por retiro, merma y %; control por vaca contra tanque | Desde, hasta, finca, comprador, período |
| **Conteo contra el sistema** | Por finca y categoría (y propiedad): contadas, en el sistema, diferencia; con conteo por arete, los animales que faltaron | Conteo o finca y fecha |
| **Ganado ajeno en la finca** | Cabezas, cabezas-día y cabezas-mes (÷ 30) por propietario (pastaje y en sociedad), con el desglose por categoría, la columna «crías al pie» aparte (por si se pactó no cobrar la cría hasta el destete) y el detalle por animal con su entrada y su salida; cuenta el día de entrada y no el de salida; Ventas y cobros aplica la tarifa del contrato | Desde, hasta, finca, propietario |
| **Ganancia de peso** | GDP por animal y por lote; avance de los planes de levante contra la meta | Desde, hasta, lote, categoría |
| **Indicadores reproductivos** | Natalidad (parición con cría viva sobre los vientres promedio), intervalo entre partos, días abiertos, servicios por concepción (cada promedio con las hembras que lo dieron), abortos, edad al primer parto; nota «la natalidad se interpreta sobre 12 meses» si el período es menor | Período, finca |
| **Mortalidad** | Por categoría y causa, % sobre el promedio de cabezas | Período, finca |
| **Carga animal** | UA/ha por potrero y finca a una fecha | Fecha, finca |
| **Guías de movilización** | Compras, ventas y traslados entre fincas con y sin guía (cruce de control, dictamen §7) | Desde, hasta |
| **Compras y ventas de ganado** | Con y sin documento fiscal ligado; los precios los quita el servidor sin `compras.ver`/`ventas.ver` (§11.1) | Desde, hasta, tercero |
| **Retiros vigentes** | Animales en retiro de leche o carne y hasta cuándo | Fecha, finca |

Respetan el alcance por localidad (también en las tablas hijas, §5); el encabezado dice «Solo las fincas asignadas»
cuando corresponde. Los reportes de existencias y movimiento del hato separan siempre lo propio de lo ajeno (§3.10).

## 14. Excel (según la sección del menú)

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Animales | Administración | **Sí: inventario inicial** (una fila por animal: arete, DIIO, nombre, especie, sexo, castrado, raza por nombre, fecha de nacimiento y si es estimada, categoría, propósito, finca por nombre, potrero por código, lote por código, fierro por nombre, arete de la madre y del padre o padre externo, fecha de alta, peso al alta, registro genealógico). Origen siempre `inventario_inicial`. Madre y padre se buscan en el mismo archivo o en el hato. Todo o nada, ensayo, 5,000 filas, por el mismo caso de uso | Sí |
| Lotes | Administración | Sí (código, nombre, finca, finalidad, metas) | Sí |
| Fierros, Razas, Productos sanitarios | Administración | Sí | Sí |
| Establecimientos, Potreros | Administración | No (pocas filas) | Sí (con `.exportar`, §11.1) |
| Manga, Ordeño, Mover, Pendientes, Compras, Ventas, Bajas | Operación | No | No (van en los reportes) |
| Reportes | Reportes | No | Sí |

Reglas de la importación (corrección de `seguridad`): madre, padre, finca, potrero, lote, raza y fierro se resuelven por
nombre, código o arete **solo entre lo que el operador ve por RLS**; si no aparece, el error es el mismo exista o no en otra
finca. El origen va fijo en `inventario_inicial` en el servidor (no hay columna de origen). Pasa por `ValidadorDeXlsx` y por
el límite de 10 solicitudes por minuto del core, como todo recurso del generador. 5,000 animales hacen unos 30,000
`insert` (animal, categoría, propiedad, ubicación, lote, fierro y pesaje): GAN-2 lo mide contra el `statement_timeout` del
ensayo y, si no alcanza, inserta por lotes con `insert … select`. La columna «propiedad» (con propietario y porcentaje)
entra si GP-13 lo quiere en GAN-2.

Pesajes históricos y archivos de básculas: **no** en GA-1 (operación no importa). Si un cliente los necesita, se agrega
«Importar pesajes históricos» en Administración (como los usos históricos de Parcelas), anotado en §19.

## 15. Convivencia y riesgos

| # | Tema | Qué pasa | Qué se hace |
|---|---|---|---|
| R-1 | Encargado de una finca | Ve sus animales, lotes, ordeños y traslados; los eventos solo si ve al animal (política de padre, §5) | Prueba de aislamiento con dos usuarios de fincas distintas; trasladar a una finca ajena falla por `with check` (`localidad_fuera_de_alcance`) |
| R-2 | Historia del animal trasladado | El encargado de la finca nueva ve los eventos anteriores (se leen por el animal) | Es lo correcto para el manejo; se documenta |
| R-3 | Sin señal en el potrero | La app no guarda datos | Clave de captura para los reintentos; GP-2 |
| R-4 | Copias en `animales` | Pueden desalinearse si un caso de uso olvida actualizarlas | Solo los casos de uso de historiales las escriben; prueba de coherencia por caso de uso |
| R-5 | Ventas y cobros sin unir | La liga con ventas de control no tiene contra qué validar | La venta de ganado funciona sin documento; la liga a `cuentas-por-cobrar` entra en GAN-9 después de que VYC esté en `main` |
| R-6 | Inventarios sin VCJ-3 | La descarga de medicinas no tiene columnas de origen | GAN-10 espera VCJ-3 e INV-GA; mientras, la aplicación sanitaria no descarga **(resuelto el 2026-12-14: GAN-10 descarga por la orden de INV-GA)** |
| R-7 | Lotes grandes | Mover 500 animales crea 500 ubicaciones | Un `insert … select` en una transacción; índices por animal; prueba de 1,000 animales bajo 2 s |
| R-8 | Aretes reutilizados | Dos animales históricos con el mismo arete | El único es parcial (en hato); el kárdex y los reportes muestran también la fecha de alta |
| R-9 | Régimen pecuario (dictamen §4.3) | Ganadería no lo aplica | Lo aplican Ventas y cobros y Libro de compras con el régimen vigente; Ganadería solo avisa |
| R-10 | GA-2 llega después | Los hechos de GA-1 deben bastar para valorar desde la fecha de inicio de la valoración | Eventos en el registro del core con cabezas, pesos y documentos; la valoración empieza un 1 de enero (no recalcula el pasado) |
| R-11 | Tablas hijas sin `localidad_id` | Un encargado leería o escribiría otra finca por una consulta que no pase por el animal | Política restrictiva de padre con alcance (§5) y prueba de aislamiento por tabla |
| R-12 | Escuchas con la RLS de quien llama | Un contador sin la finca anularía el documento de una compra vigente o dejaría la venta sin marcar | Funciones `security definer` limitadas a la empresa (§5.15, §5.16) |
| R-13 | El pasado cambia en silencio | Anular partos, compras o bajas viejas cambia lo informado a la SAT | Cierre de Ganadería (§3.11) |
| R-14 | Ganado ajeno mezclado | Existencias fiscales con animales que no son de la empresa | Propiedad del animal (§3.10), si GP-13 lo aprueba |
| R-15 | Fotos con GPS | Una foto de un acta tomada en la finca revela su ubicación (abigeato) | `OptimizadorSharp` vuelve a codificar a WebP sin EXIF (GAN-AR) |

## 16. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

**«Depende de»** = pasos que tienen que estar en `main`. **«Espera»** = respuesta del usuario (§17) o pendiente.

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **GAN-0d** | Adendas en otros diseños: INV-GA en `diseno-inventarios.md` §3.7 y §9; orden `cuentas-por-cobrar.obtener_venta` en `diseno-ventas-y-caja.md` §13; nota de roles futuros en `diseno-contabilidad.md` §3.9 | arquitecto | — | GP-7 (solo la de Ventas) |
| **GAN-1** (HECHO 2026-12-02) | Esqueleto de `ganaderia` (`dependeDe: ['parcelas']`, `usaTablasDe: ['libro-de-compras', 'inventarios']`), configuración (§11.4), `establecimientos` (con `tenencia` y titular), `fierros` (sin archivos), `razas` (semilla perezosa), `productos_sanitarios` (con `articulo_id`), migración `0000`, `RESTRICCIONES_DE_GANADERIA` (§5.20, crece en cada paso), permisos de catálogos, Excel de catálogos, contratos vacíos; pruebas de tablas, aislamiento por finca y llaves entre esquemas **+ §22.4** | backend | GAN-1a | GP-1, GP-3 |
| **GAN-1a** (HECHO 2026-12-02) | Core: `politicaPorPadreConAlcance` y `politicasDeDosLocalidades` en `core/base-datos/alcance.ts` (con `validar()`), con sus pruebas de aislamiento sobre tablas de prueba | backend | — | — |
| GAN-1c (HECHO 2026-12-08) | Catálogos (generador): Fierros, Razas, Productos sanitarios, Establecimientos | frontend | GAN-1 | — |
| **GAN-2** | `animales`, `categorias_de_animales`, `ubicaciones` (sin traslados aún), `fierros_de_animales`, `cambios_de_identificacion` (y `propiedades_de_animales` si GP-13 = a) (`0001`, `0002 --custom`); políticas de padre en cada historial; alta, edición (auditoría `corregir` de los datos que fijan la categoría), cambio de identificación, reclasificación, eliminación; aviso de DIIO ya existido; `categoria-propuesta.ts`; Excel de inventario inicial (medido contra el `statement_timeout`); recurso permanente `ganaderia.animales`; prueba de los únicos parciales (sin datos del otro animal en el mensaje), de las copias y del aislamiento por tabla **+ §22.4** | backend | GAN-1 | GP-4, GP-5, GP-13 |
| GAN-2c (HECHO 2026-12-09) | Hato (lista y buscador), ficha (Datos y Línea de tiempo), formulario de alta; Administración → Animales con Excel; conversión kg/lb | frontend | GAN-2, GAN-1c | — |
| GAN-1e (NO APLICA, 2026-12-08), GAN-2e (NO APLICA, 2026-12-08) | **Solo si** GAN-1 o GAN-2 se unieron sin §22.4: pasos de ajuste (§22.4.1) | backend | GAN-1, GAN-2 | — |
| **GAN-3** (HECHO 2026-12-09) | `potreros`; escuchas de `parcela_por_inactivar` y `parcela_por_eliminar`; `carga-animal.ts`; orden `ganaderia.animales_en_parcela` **+ §22.4** | backend | GAN-2 | — |
| **GAN-4** (HECHO 2026-12-09) | `lotes`, `animales_en_lotes` (`--custom`), `traslados`, `jornadas`; mover lote o animales, interno o entre fincas, anular traslado; `politicasDeDosLocalidades` en traslados (prueba: trasladar a una finca ajena y anular un traslado ajeno sin dejar filas); límites de arreglo y de solicitudes; eliminar jornada con su auditoría; recurso permanente `ganaderia.traslados` **+ §22.4** | backend | GAN-3 | — |
| **GAN-5** (HECHO 2026-12-09) | `pesajes`, `pesajes_de_lote`, `ganancia-diaria.ts`, clave de captura, registrar en serie **+ §22.4** | backend | GAN-4 | — |
| GAN-4c (HECHO 2026-12-09) | Lotes y planes de levante, Mover, Potreros | frontend | GAN-4, GAN-2c | — |
| GAN-5c (HECHO 2026-12-09) | **Manga** (pesaje), pestaña Pesos con gráfica, avance del plan de levante | frontend | GAN-5, GAN-4c | — |
| GAN-5d (HECHO 2026-12-14: servidor y cliente) | **Pendiente de la revisión de GAN-5c (§12.1):** «último peso, GDP» en las tarjetas del Hato y avance del plan en la lista de «Lotes y planes de levante». **Servidor hecho:** `GET /animales` agrega a cada animal `ultimoPesoKg` (texto, 2 decimales), `fechaDelUltimoPeso` y `gananciaDiariaKg` (ganancia reciente de `ganancia-diaria.ts`: último pesaje contra el más cercano a 7 días o más; nulos sin pesajes o con poca distancia); `GET /lotes` agrega a cada lote `avance` = `{ pesoPromedioKg, fechaDelUltimoPeso, gananciaDiariaKg, porcentajeDeLaMetaDePeso, porcentajeDeLaMetaDeGanancia, proyeccion: { dias, fecha } | null }` (todo nulo sin pesajes o sin metas; `dias` 0 si ya alcanzó la meta). Decisiones: no hay migración ni cambio de tablas; un puerto nuevo `PesosRecientes` (`pesos-recientes.drizzle.ts`) trae en una sola consulta con `row_number()` los últimos 8 pesajes de los animales o lotes de la página, y el cálculo vive en el dominio (`avance-de-peso.ts`); la ficha del lote, la ficha del animal y el Excel no cambian (el Excel sigue con `AnimalDto`). **Cliente hecho:** la tarjeta del animal agrega «Último peso» (con su fecha, o «Sin pesar») y «Ganancia diaria»; la del lote agrega peso promedio y ganancia con su % de la meta y «Llega a la meta» (no en lotes cerrados), «Sin pesar» si es un plan sin pesajes; todo en la unidad de peso de la empresa y con los porcentajes del servidor (`composables/pesos/avance-en-listas.ts`). Comprobado el 2026-12-22 (commits `8b788cc1` y `e8aa0785`, pruebas del paso en verde): no queda nada por programar; se quitó la fila repetida que lo daba por pendiente. **Corrección de la revisión (2026-12-22):** los pesos de ambas listas exigen además `ganaderia.pesajes.ver` (permisos por acción, como la pestaña Pesos y el kárdex): sin él no se leen los pesajes, cada animal va con `verPesos: false` y sus datos de peso nulos, cada lote con `avance: null`, y las tarjetas omiten esos renglones (no dicen «Sin pesar») | | backend + frontend | GAN-5, GAN-5c | — |
| **GAN-6** (HECHO 2026-12-09) | Reproducción: `servicios`, `diagnosticos`, `partos` (crea crías), `lactancias` (`--custom`), secado, destete; `estado-reproductivo.ts`, `indicadores-reproductivos.ts`, `fecha-probable-de-parto.ts` **+ §22.4** | backend | GAN-5 | — |
| GAN-6c (HECHO 2026-12-09) | Manga (servicios, palpación, aretear, destete), pestaña Reproducción, Pendientes (por palpar, partos, secar, destetar, sin arete) | frontend | GAN-6, GAN-5c | — |
| GAN-6d (HECHO 2026-12-14, servidor y cliente) | **Pendiente de la revisión de GAN-6c:** `porDestetar` en `GET /ganaderia/reproduccion/pendientes` (crías a las que ya toca, con los días de destete por especie) y la lista «Crías por destetar» de Pendientes pasa a usarlo | backend + frontend | GAN-6, GAN-6c | — |
| GAN-7d (HECHO 2026-12-14, completado 2026-12-22) | La lista «En retiro» también en la pantalla Pendientes: sección con los animales en retiro, primero los que antes salen (carne o leche, lo que venza antes), con enlace a la ficha y sin acción (no hay nada que «resolver», solo esperar la fecha); solo con `ganaderia.sanidad.ver`; usa el mismo `GET /ganaderia/aplicaciones/en-retiro` sin filtros, sin cambios de servidor. **Completado el 2026-12-22:** la fila dice además la finca del animal cuando el usuario ve más de una (antes solo la lista completa «En retiro» la traía); el nombre sale de los catálogos de Ganadería (mismos permisos que esa lista; sin ellos o con una sola finca se omite), sin cambios de servidor. No queda nada pendiente del paso | frontend | GAN-6c, GAN-7c | — |
| **GAN-7** (HECHO 2026-12-09) | Sanidad: `aplicaciones`, retiros, `ganaderia.retiros.forzar` (la regla del retiro de carne se aplica en GAN-9) **+ §22.4** | backend | GAN-5 | — |
| GAN-7c (HECHO 2026-12-09) | Manga (sanidad, «aplicar a todo el lote»), pestaña Sanidad, En retiro | frontend | GAN-7, GAN-5c | — |
| **GAN-8** (HECHO 2026-12-09) | Leche: `ordenos`, `entregas_de_leche`, `controles_lecheros` (con `retiro_forzado`); aviso de retiro y de consumo gravado (art. 3 num. 6 y 9) con `regimen_en_la_fecha`; `balance-de-leche.ts` con litros entregados por comprador y período **+ §22.4** | backend | GAN-7 | GP-6 |
| GAN-8c (HECHO 2026-12-09) | Ordeño del día, pestaña Leche | frontend | GAN-8, GAN-7c | — |
| **GAN-9a** (HECHO 2026-12-09) | Cierre de Ganadería: `ganaderia.cierres`, `cierre.ts`, permisos `periodos.*`, revisión del cierre en todos los casos de uso ya programados que cambian existencias (alta, reclasificación, traslado entre fincas, parto, ordeño); recurso permanente `ganaderia.periodos` | backend | GAN-8 | GP-14 |
| **GAN-9** (HECHO 2026-12-09, servidor) | `compras`, `lineas_de_compras`, `ventas`, `bajas`, `documentos_de_respaldo` (sin archivos); altas por compra, ventas, bajas (con `sacrificio_sanitario`, `eutanasia` y `devolucion_al_propietario`), anulaciones con su auditoría bajo `ganaderia.animales`; retiro de carne con forzado; escuchas del libro de compras y de ventas por las funciones `security definer` (prueba con un operador de una sola finca); liga a `libro-de-ventas` (y a `cuentas-por-cobrar` si VYC está en `main`); avisos FESP (solo régimen general), IVA por faltante, donación, soporte y reproductor ligado; `soporte-de-baja.ts`; precios quitados por el servidor; recursos permanentes **+ §22.4** | backend | GAN-4, GAN-7, GAN-9a | GP-7, GP-8, GP-9, GP-15, GP-16 |
| **GAN-9c** (HECHO 2026-12-14) | Compras, Ventas y Bajas de ganado; ligar documentos; Pendientes (ventas sin documento, bajas sin soporte). Ver «GAN-9c hecho» | frontend | GAN-9, GAN-4c | — |
| **GAN-9d** (HECHO 2026-12-22) | Pantalla de Administración «Cierre de Ganadería»: fecha vigente, historial, cerrar y reabrir con motivo (`/ganaderia/cierre`, `periodos.*`); y la búsqueda por nombre del proveedor al ligar líneas del Libro de compras (pendiente de GAN-9c) | frontend (+ filtro en el servidor) | GAN-9a, GAN-9c | — |
| **INV-GA** (HECHO 2026-12-14) | Inventarios: destino `otro_modulo`, orden `registrar_salida_para_otro_modulo` idempotente, anular desde el origen. Decisiones abajo, en «INV-GA hecho» | backend | VCJ-3 en `main`, GAN-0d | — |
| **GAN-10** (HECHO 2026-12-14) | Descarga de medicinas y alimento: aplicación con producto ligado a un artículo y suministro de alimento al lote (`suministros`: lote, fecha, artículo, cantidad, bodega, documento de inventario) **+ §22.4** | backend | INV-GA, GAN-7 | — |
| **GAN-10c** (HECHO 2026-12-14) | Bodega y cantidad en la aplicación; Suministro de alimento | frontend | GAN-10, GAN-7c | — |
| **GAN-AR** (HECHO 2026-12-14, servidor; decisiones abajo, en «GAN-AR hecho») | Archivos: imagen y registro del fierro y documentos de respaldo, **todos** por `DocumentosProtegidos` con `recurso_dueno` (`ganaderia.fierros`, `ganaderia.documentos`; `buscarImagen` exige dueño nulo, así que la imagen del fierro va como documento y se sirve solo por la ruta del módulo). La descarga autoriza por la fila dueña dentro de la unidad de trabajo, con la RLS de §5 (documento → baja → animal → finca), y exige el `.ver` del dueño. PDF por qpdf (JavaScript, incrustados, acciones); fotos por `OptimizadorSharp` (WebP sin EXIF ni GPS); `limitarSubidas`, tope de tamaño y de páginas, auditoría `quitar`. Corrige `enviar-documento.ts`: `filename*` con RFC 5987, y mantiene `X-Content-Type-Options: nosniff` y una CSP `sandbox` en la descarga | backend | GAN-1, GAN-9 | revisión de `seguridad` |
| **GAN-ARc** (HECHO 2026-12-26) | Subir y ver los archivos, también con la cámara del celular. Ver «GAN-ARc hecho» | frontend | GAN-AR | — |
| **GAN-12** (HECHO 2026-12-14) | Conteo físico: `conteos`, `lineas_de_conteo`, `animales_contados`, actividad `conteo` en la jornada, cerrar con la foto del sistema, faltante a baja **+ §22.4**. Migraciones `ganaderia/0019_gan12_conteos` y `0020_gan12_foto_del_hato`; decisiones y pendientes al final («GAN-12 hecho») | backend | GAN-9 | — |
| **GAN-12c** (HECHO 2026-12-14) | Pantalla Conteo y Manga de conteo (por arete). Ver «GAN-12c hecho» | frontend | GAN-12, GAN-9c | — |
| **GAN-12d** (HECHO 2026-12-22, servidor y cliente) | Alcance del conteo (`finca` o `potrero`) y corte «Sin potrero» en el servidor: `exigirLineasValidas`, la foto, `faltantesDelConteo`, el corte en 0 del cierre y el reporte de GAN-11; configuración `ganaderia.conteos.alcance_predeterminado`. Migraciones `ganaderia/0025_gan12d_alcance_del_conteo` y `0026_gan12d_alcance_de_los_conteos_guardados`. Decisiones y pendientes al final («GAN-12d hecho») | backend + frontend | GAN-12c | — |
| **GAN-12e** (HECHO 2026-12-22, servidor y cliente) | `ganaderia.ubicacion.potrero_obligatorio` (sí/no, por empresa, `no` por omisión) en el alta y en los traslados; con GAN-E1 dice «potrero o instalación obligatorio». Los corrales y galpones no son parcelas de uso «corral» (GP-19 = a). Sin migración. Decisiones y pendientes al final («GAN-12e hecho») | backend + frontend | GAN-12c | — |
| **GAN-11** (HECHO 2026-12-14; Excel de operación con notas de alcance y atípicos, 2026-12-15) | Reportes de §13 (consultas y exportar; precios quitados por el servidor; límite de solicitudes); respuesta a `empresas.revisar_cierre_de_carga` **+ §22.4**. Migraciones `ganaderia/0021_gan11_reportes`, `0022_gan11_revision_de_cierre`, `0023_gan11_correcciones_de_reportes` y `0024_gan11_indicadores_del_periodo`; decisiones y pendientes al final («GAN-11 hecho») | backend | GAN-9, GAN-8, GAN-6, GAN-12 | — |
| **GAN-11v** (HECHO 2026-12-15) | Validación con `experto-ganadero` y `representante-del-usuario` de los indicadores, la categoría contra la edad, las existencias y las cabezas-día; ajustes en `existencias-del-hato.ts`, `indicadores-del-hato.ts`, `categoria-contra-la-edad.ts`, `ganado-ajeno.ts` y la migración `0023` (aún sin unir); tres claves de configuración nuevas; pruebas de aislamiento y de contenido; ver «GAN-11v hecho» | backend | GAN-11 | — |
| **GAN-11c** (HECHO 2026-12-15; segunda revisión corregida 2026-12-16) | Pantallas de reportes (§13): los trece reportes en la sección Reportes y el kárdex desde la ficha del animal, con todo lo pendiente de GAN-11v y de las revisiones. Ver «GAN-11c hecho». Pendiente: `litros_por_botella` configurable por empresa | frontend | GAN-11 | — |
| GAN-QA | Punta a punta en el celular: inventario inicial por Excel → lote de levante → Manga de pesaje (50 animales) → palpación → parto con cría → aretear → vacunación con retiro → venta bloqueada por retiro y forzada → ordeño con descarte → muerte sin soporte → conteo con faltante → cierre al 30-06 y anulación rechazada → reportes; usuario con una sola finca | pruebas-qa | todo lo anterior | — |
| **GAV-0d** | Diseño de GA-2 (valoración y contabilidad) con el contador | arquitecto | GAN-9 | G-2 a G-10, dictamen §8, GP-10, GP-11 |
| GAV-1… | Valoración, prorrateo, eventos contables, valor razonable (§10) | backend y frontend | GAV-0d | — |
| **GAN-Ea** (HECHO 2026-12-27, servidor y pantallas) | Ovejas, cabras, caballos, burros y mulas por animal. Migración `0027_gan_ea_especies` de Ganadería. Decisiones y pendientes en «GAN-Ea hecho», al final | backend + frontend | GAN-11, GAN-12 | — |
| **GAN-Eb1** (HECHO 2026-12-27, servidor E-b1 a E-b4, sin pantallas y sin ofrecerse) | Lotes por cabezas: libro diario, muertes con tope, pasar cabezas, sanidad y retiro del lote, compra, venta y baja. Migraciones `0029` a `0031` de Ganadería. Decisiones y pendientes en «GAN-Eb1 hecho», al final | backend | GAN-Ea | — |
| **GAN-Eb5** (HECHO 2026-12-27, servidor E-b5 a E-b7, sin pantallas) | Traslado y conteo de lotes por cabezas, los lotes en los reportes del hato, mortalidad en la ficha, columnas de Excel y lo pendiente de GAN-Eb1. Sin migración ni permisos nuevos. Decisiones y pendientes en «GAN-Eb5 hecho», al final | backend | GAN-Eb1 | — |
| **GAN-Eb8** (HECHO 2026-12-27, pantallas E-b7 y E-b8 y publicación) | Muertes del día, ficha del lote por cabezas, manejo del lote, compra, venta, baja, traslado, conteo, «En retiro» y topes en Configuración. Publica `muertes.crear`, `lotes.anular` y los topes; migración `0032` de reparto. Decisiones y pendientes en «GAN-Eb8 hecho», al final | frontend | GAN-Eb5 | — |
| **GAN-E-b9** (HECHO 2026-12-27, servidor y pantallas) | Instalaciones de cada finca (galpones, corrales), opcionales, y la instalación del lote. Migración `0033_gan_eb9_instalaciones` de Ganadería. Decisiones y pendientes en «GAN-E-b9 hecho», al final | backend + frontend | GAN-Eb8 | GP-19 |
| **GAN-E-c1** (HECHO 2026-12-27, servidor y pantallas) | Cerdos (con arete o por cabezas) y aves (por cabezas) se pueden habilitar; reproducción de cerdas bloqueada; lo que no aplica no se ofrece. Sin migración ni permisos nuevos. Decisiones y pendientes en «GAN-E-c1 hecho», al final | backend + frontend | GAN-E-b9 | GP-18 |
| **DETALLES-10** (HECHO 2026-12-27, servidor y pantallas) | Hallazgos del recorrido en celular (GAN-E-c2): base de la mortalidad, motivo de la entrada, razas al habilitar la especie y detalles de bajas, traslados y reportes. Migración `0034_razas_sembradas` de Ganadería. Decisiones y pendientes en «DETALLES-10 hecho», al final | backend + frontend | GAN-E-c1 | — |
| **GAN-H1-H2** (HECHO 2026-12-27, servidor; pantalla solo el retiro de huevos) | Retiro de huevos en la sanidad del lote y registro diario del lote con su postura. Migraciones `0035_gan_h1_retiro_de_huevos` y `0036_gan_h2_registro_del_dia` de Ganadería. Decisiones y pendientes en «GAN-H1-H2 hecho», al final | backend + frontend | GAN-E-c1 | GP-20 |
| **GAN-C-s** (HECHO 2026-12-28, servidor de C1 y C2) | Camadas de cerda: servicio, parto con camada, destete, anulaciones, estado, pendientes y cifras. Migraciones `0037_gan_c1_camadas` y `0038_gan_c2_destetes` de Ganadería, sin permisos nuevos. Falta C3 (pantallas); se publica junto. Decisiones y pendientes en «GAN-C-s hecho», al final | backend | GAN-H1-H2 | — |
| **GAN-C-t** (HECHO 2026-12-28, pantallas C3) | Camadas de cerda en el celular: parto y destete, Pendientes, ficha de la cerda, libro del lote, «Aplastado» y ayuda. Sin migraciones ni permisos. Se publica junto con GAN-C-s. Decisiones y pendientes en «GAN-C-t hecho», al final | frontend | GAN-C-s | — |
| **GAN-C-r** (HECHO 2026-12-28, cierre antes de publicar) | Camadas de cerda: estado y pendientes por el último parto, «Parto próximo», cifras, dueño del lote, avisos del destete, sin transferencia en cerdas, ficha al día y destete a 28 días. Sin migraciones ni permisos. Decisiones y pendientes en «GAN-C-r hecho», al final | backend + frontend | GAN-C-s, GAN-C-t | — |
| GAN-E… | Segunda fase: otras especies y lotes con cabezas sin identificar (§22.9). Pendiente de GAN-11v: la prolificidad de cada especie (lechones o crías por parto) junto a «crías vivas ÷ vientres», las categorías de cría al pie y de vientre de cada especie (`CRIAS_AL_PIE` y `esVientre` solo conocen bovinos y búfalos) y las reglas de categoría contra la edad de las demás | todos | GAN-11, GAN-12 | GP-17 a GP-20 |

**GAN-1e (no aplica, 2026-12-08).** GAN-1 se unió ya con §22.4 (`dominio/especies.ts`, `enSql` en el core, `check` de las nueve especies, configuración por especie sin las claves viejas, que una prueba vigila), así que no hay ajuste que programar y ninguna empresa guardó valores de las claves viejas. GP-10 (régimen pecuario y leche procesada opcionales por empresa) no toca GAN-1: lo contempla el diseño de GA-2 (GAV-0d).

**GAN-1c (hecho, 2026-12-08).** Pantallas de Fierros, Razas, Productos sanitarios y Establecimientos (Administración), salidas de
`npm run generar -- recurso` (el generador exige la marca `// generador: ventanas` en `textos.ts`, que el esqueleto no traía) y completadas a
mano. Decisiones:

1. **Listas para elegir sin permisos ajenos:** `GET /ganaderia/catalogos` (servidor, `ObtenerCatalogosDeGanaderia`) da fincas y terceros a quien
   puede crear o editar establecimientos, y artículos de Inventarios a quien puede crear o editar productos sanitarios; el resto va vacío y
   quien solo mira recibe 403. El cliente no las pide si no tiene el permiso (`usarCatalogos(permisos)`), así no sale un aviso inútil.
2. **Establecimientos:** la tarjeta lleva el nombre de la finca; el titular se elige de los terceros o se escribe (con tercero, el nombre
   escrito no se manda); la fecha de inscripción solo aparece y se manda con «Inscrito en el MAGA»; las especies son casillas de las
   habilitadas por la empresa (`ganaderia.especies.habilitadas`) más las que el registro ya tenía; solo se exporta (no hay importar).
3. **Razas:** el selector de especie ofrece las habilitadas (y la actual si ya no lo está); una raza nueva empieza con la primera habilitada.
4. **Eliminar** en fierros, razas, productos y establecimientos con confirmación que recuerda que, si ya se usó, la salida es inactivar
   (`usarEliminacionDeCatalogo`); el servidor responde 409 si está en uso.
5. Un finca o tercero inactivo que el registro ya tiene se sigue mostrando en su selector (`conOpcionActual`).

**GAN-2c (hecho, 2026-12-09).** Pantallas del hato: **Hato** (Operación; `/ganaderia/hato`, sin Excel) y **Animales** (Administración;
`/ganaderia/animales`, con importar el inventario inicial y exportar) son la misma lista (`ListaDeAnimales`, prop `modo`); la
**ficha** (`/ganaderia/animales/:animalId`) con pestañas Datos y Línea de tiempo; el **formulario** de alta y de corrección en página.
Decisiones:

1. **Listas para elegir:** `GET /ganaderia/catalogos` suma `parcelas` (potreros activos de las fincas visibles), `razas` y `fierros`
   activos. Quien tiene `animales.ver` recibe fincas y potreros (para filtrar); quien crea o edita animales recibe además terceros,
   razas y fierros. Madre y padre no vienen en la lista: se buscan en el servidor mientras se escribe el arete (`SelectorDeAnimal`).
2. **Buscador grande** por arete, DIIO o nombre con teclado numérico por omisión y un botón para pasar a letras; filtros plegados
   (finca, potrero, especie, categoría, de quién es) con «Quitar filtros»; las **cabezas por categoría** son botones que filtran; la
   lista trae 100 y se pide «Ver más» (el contador avisa que cuenta solo lo que se ve).
3. **Alta rápida de inventario:** «Guardar y registrar otro» conserva finca, potrero, especie, sexo, raza, propósito, fecha de alta,
   fierro y propiedad, limpia lo que identifica al animal y devuelve el foco al primer campo. Sin categoría, el servidor la propone por
   la edad; los avisos del servidor (DIIO que ya existió, potrero que no es de pastoreo) se muestran tras guardar.
4. **Corregir** no toca arete ni DIIO (tienen su ventana con motivo y fecha en la ficha), ni finca, potrero, propósito, propiedad ni
   fierro (cambios con historia, en pasos posteriores). Si se cambia la especie o el sexo, el formulario obliga a elegir la categoría.
5. **Ficha:** botones «Cambiar categoría» (reclasificar), «Cambiar arete», «Cambiar DIIO» y «Eliminar» (confirmación que explica que
   solo es para un animal registrado por error); cada uno se muestra solo con su permiso y el servidor decide si procede (p. ej.
   rechaza eliminar un animal con historia). La línea de tiempo junta alta, categorías, ubicaciones, propiedad, fierros y cambios de
   identificación, del más reciente al más antiguo.
6. **Conversión kg/lb:** `conversion-de-peso.ts` (2.20462, dos decimales) y `usarUnidadDePeso()` (lee
   `ganaderia.unidades.peso_para_mostrar`, libras por omisión; convierte lo escrito a kilos). En GAN-2 no hay pesos que mostrar: lo
   usan la Manga y los pesos de GAN-5c.
7. Las categorías por especie se repiten en el cliente (`textos-de-animales.ts`, las de bovinos y búfalos) solo para ofrecerlas; el
   servidor valida siempre. Fierro y propiedad del animal ya guardado se cambian en un paso posterior (no hay ventana en la ficha).

**GAN-4c (hecho, 2026-12-09).** Pantallas de Lotes y planes de levante, Mover, Traslados y Potreros. Lotes sale del generador
(`npm run generar -- recurso ganaderia/lote`) y se completó a mano; el resto es a mano sobre las piezas comunes. Decisiones:

1. **Lotes en dos menús, como Hato y Animales:** «Lotes y planes de levante» en Operación (sin Excel; `/ganaderia/lotes`) y «Lotes» en
   Administración (con importar y exportar; `/ganaderia/administracion/lotes`): es la misma lista (`ListaDeLotes`, prop `modo`). Filtros de
   finca y estado (abiertos por omisión). Un lote con alguna meta lleva la marca «Plan de levante»; pasada la fecha objetivo, «Pasó la meta».
2. **Ficha del lote:** datos, tarjeta del plan (metas y días a la meta; el avance real contra los pesajes llega con GAN-5c), animales del lote
   con casillas y «Sacar N del lote» en lote; «Agregar animales» (búsqueda por arete, solo de la finca y la especie del lote), «Mover el
   lote», «Cerrar lote» / «Reabrir lote», «Corregir» y «Eliminar». Cada ventana dice antes qué va a pasar (cuántos entran o salen y cuántos
   vienen de otro lote) y pide la fecha. La finca y la especie solo se eligen al registrar (con una sola finca queda puesta).
3. **Mover** (`/ganaderia/mover`): se eligen animales sueltos (casillas con búsqueda por arete y «Elegir los que se ven») o un lote
   completo, luego finca y potrero de destino y fecha. Los datos de la guía de movilización aparecen solo si el traslado cruza de una finca
   a otra (se compara la finca de origen, la del lote o la de los animales, con la de destino) y son opcionales: el servidor avisa si falta.
   Antes de guardar se confirma con un resumen («Se moverá el lote X (12 animales) de A a B, potrero P, desde el …»); el botón dice qué falta
   elegir. Desde la ficha de un animal o de un lote se abre con ellos ya elegidos (`?animalId=` y `?loteId=`). Animales de varias fincas no
   se mueven juntos: la pantalla lo dice. Los avisos del servidor (guía faltante, potrero sin pastoreo, animales que salen de su lote) se
   muestran tras guardar.
4. **Traslados** (`/ganaderia/traslados`, Operación): lista con número y año, de dónde a dónde, guía y estado; «Anular» pide el motivo y explica
   que los animales vuelven adonde estaban; el servidor decide si todavía se puede (solo el último traslado de cada animal).
5. **Potreros** (`/ganaderia/potreros`, Administración, solo exporta): tarjetas con cabezas hoy, carga animal, capacidad, pasto, agua y descanso;
   marca «Sobre la capacidad» (compara dos números que da el servidor); ventana para editar lo ganadero. Las fincas del filtro salen de los
   mismos potreros. La ficha del animal suma el dato «Lote» y el botón «Mover».
   **Servidor hecho en MOD-VIS-2 (2026-12-23):** `GET /ganaderia/potreros` y las parcelas de los catálogos traen
   `dePastoreo` (en los catálogos, además, van primero), y el aviso de parcela sin pastoreo dice «Si solo entran a comer
   rastrojo, puede seguir». **Pantalla hecha (2026-12-23):** «Ver las demás parcelas (n)» en Potreros y las de pastoreo
   primero en los selectores.
   **Respuesta del representante del usuario (2026-12-23), MOD-VIS punto 4 (paso MOD-VIS-7):** de entrada salen solo las
   parcelas con uso Pastoreo vigente, con animales hoy o con datos de potrero; el resto, tras «Ver las demás parcelas
   (n)». En altas y traslados van primero las de pastoreo. Otro uso sigue siendo un aviso, nunca un bloqueo, y agrega
   «Si solo entran a comer rastrojo, puede seguir».
6. **Servidor (ajuste menor):** `GET /ganaderia/catalogos` da fincas y potreros también a quien crea lotes, edita lotes o crea traslados, o ve potreros
   (antes solo a quien veía animales); una prueba de API lo cubre.

**GAN-5c (hecho, 2026-12-09).** Manga de pesaje, pestaña Pesos de la ficha del animal y avance real del plan de levante en la ficha del
lote. No usa el generador (no hay recurso nuevo: son pantallas sobre `jornadas`, `pesajes` y `pesajes_de_lote` de GAN-4 y GAN-5). Decisiones:

1. **Manga** (`/ganaderia/manga`, Operación, sin Excel; permiso `ganaderia.pesajes.crear`; en la práctica además `jornadas.crear` para abrirla, `jornadas.ver` para retomarla tras recargar, y `animales.ver` para buscar sin lote; la pantalla avisa cuál falta; `GET /ganaderia/catalogos` da las fincas también con `jornadas.crear`) en tres pasos: *preparar* (finca, lote opcional, fecha
   no futura y responsable; con una sola finca queda puesta, al elegir un lote queda puesta su finca), *pesar en serie* y *terminar*. Abrir la
   manga crea una jornada de `actividad = 'pesaje'`; su id viaja en la dirección (`?jornadaId=`), así que recargar la página o perder la señal no
   pierde lo pesado: la pantalla retoma la jornada y vuelve a traer sus pesajes.
2. **Captura:** arete con teclado numérico y foco automático; Intro toma el animal exacto (o el único que coincide) y salta al peso; si hay varios
   se tocan en una lista. Con lote, los animales salen del lote (sin llamadas al servidor) y se ve cuáles faltan; sin lote se busca en la finca de la
   jornada (`animales?texto=&localidadId=`). Al elegir se muestra el último peso del animal (ayuda contra un peso mal escrito; no bloquea ni
   adivina reglas). El peso se escribe en la unidad de la empresa (`usarUnidadDePeso`) y se guarda en kilos; el método (báscula, cinta, estimado)
   es de botones grandes. «Siguiente» guarda con `clave_de_captura` (una por animal elegido: un reintento no duplica) y vuelve al arete.
3. **Lista de lo pesado** (lo más reciente arriba, con promedio): «Deshacer» elimina el pesaje (solo con `pesajes.eliminar`). Un animal ya
   pesado en la manga no se vuelve a elegir: el aviso dice que use «Deshacer» (el servidor también lo impide: un pesaje por animal y día).
4. **Terminar:** confirma con el resumen (cuántos, promedio y cuántos faltan del lote), cierra la jornada si el usuario tiene `jornadas.editar`
   (si no, solo muestra el resumen) y deja «Preparar otra manga». La pantalla de resumen lista los animales del lote que faltaron.
5. **Pestaña Pesos** (solo con `pesajes.ver`): gráfica de peso en SVG propio (escala de tiempo real, ejes en la unidad de la empresa, texto
   alterno), ganancia reciente (con la nota de por qué falta si hay menos de 7 días entre pesajes) y la lista de pesajes con Pesar, Corregir y
   Eliminar según permiso. Pesar y corregir comparten ventana (peso, fecha no futura, método, condición corporal opcional).
6. **Ficha del lote:** debajo de las metas del plan, «Pesos del lote»: barra de avance del peso promedio contra la meta, ganancia diaria real
   contra la meta (con marca «Por debajo de la meta» solo como comparación de dos números que da el servidor), la proyección del servidor
   («A este ritmo llega al peso meta el …»), la gráfica del promedio con la línea de la meta y los pesajes. «Pesar el lote» propone todas las
   cabezas, acepta una muestra, muestra el promedio por cabeza antes de guardar y permite corregir y eliminar.
7. **Pendiente de pasos posteriores** («último peso, GDP» en las tarjetas del Hato y el avance del plan en la lista de lotes, §12.1, ya están: GAN-5d, 2026-12-14): las demás actividades de la Manga (servicios, palpación, aretear, destete: GAN-6c; sanidad: GAN-7c), los
   pendientes y el conteo por arete (GAN-12c).

**GAN-6c (hecho, 2026-12-09).** La Manga deja de ser solo de pesaje, se agrega la pestaña Reproducción de la ficha y la
pantalla Pendientes. No usa el generador (no hay recurso nuevo: son pantallas sobre `jornadas`, `servicios`, `diagnosticos`,
`partos`, secado y destete de GAN-6). Decisiones:

1. **La Manga elige actividad** al prepararla (botones grandes, solo las que los permisos del usuario permiten): Pesar
   (`pesajes.crear`), Servicios y Palpación (`reproduccion.crear`), Destete (`reproduccion.crear`) y Aretear
   (`animales.editar`). La jornada se abre con esa `actividad`; la sanidad tiene su propia Manga (GAN-7c). La ruta y el menú piden
   `jornadas.crear` (sin él no se abre ninguna manga) en vez de `pesajes.crear`. Una dirección con una jornada de otra
   actividad (p. ej. sanidad) avisa que no se captura en esa pantalla (la sanidad se retoma en su Manga).
2. **Captura en serie común** (`CapturaDeSerie`): servicios y palpación se eligen escribiendo el arete (solo hembras; con lote,
   las del lote sin llamar al servidor); destete y aretear se eligen **tocando la cría de una lista** (crías del hato de la
   finca o del lote, la más grande primero, con filtro por arete, nombre o madre; en aretear, solo las sin arete). Después, lo
   propio de la actividad: tipo de servicio y toro (del hato o ajeno/pajilla); resultado (preñada, vacía o dudosa, sin
   preseleccionar) con días de gestación solo si es preñada; peso opcional al destete; número del arete. «Siguiente» guarda al
   momento con su `clave_de_captura` (servicios y palpación) y deja la fecha, el responsable y la jornada de la manga. Lo
   que se repite entre animales (tipo, toro, método) queda; resultado, días, peso y arete se borran.
3. **Lista de lo registrado** con «Deshacer» solo en servicios y palpaciones (elimina el registro; permiso
   `reproduccion.eliminar`). El destete y el arete no se deshacen ahí: la nota dice que se corrigen en la ficha. Servicios y
   palpaciones se recuperan al recargar por `?jornadaId=`; destete y aretear no guardan la jornada en el servidor, así que su
   lista en pantalla se vacía al recargar (lo registrado queda guardado). Al terminar, el resumen dice cuántos se
   registraron y, con lote, cuáles faltaron.
4. **Pestaña Reproducción** (hembras, con `reproduccion.ver`): botones Servicio, Palpar, Parto y (solo si el servidor dice que
   hay lactancia vigente) Secar; estado reproductivo, fecha probable de parto, lactancia e indicadores tal como los calcula el
   servidor; historia de servicios, diagnósticos y partos con eliminar (servicios y diagnósticos) y anular (partos, pide el
   motivo y avisa que las crías se eliminan). El parto registra una fila por cría viva (mellizos), con sexo obligatorio y
   arete, nombre y peso al nacer opcionales, las crías muertas aparte y el texto «si nació viva y murió después, regístrela
   viva y désela de baja». Tras el primer parto, si el servidor propone otra categoría para la madre (p. ej. «vaca»), se le
   **pregunta** al usuario (nunca se cambia en silencio; sin `animales.editar` solo se avisa).
5. **Destetar** es un botón de la ficha de toda cría (categoría ternero o ternera): ventana con el día y el peso opcional (queda
   como peso al destete). El servidor decide si se puede y su mensaje se muestra tal cual.
6. **Pendientes** (`/ganaderia/pendientes`, Operación, sin Excel, `animales.ver`): Por palpar, Próximos partos y Por secar
   salen del servidor (días por especie de la configuración); Crías por destetar y Crías sin arete salen de las crías del
   hato. Cada fila lleva a la ficha y trae su acción (Palpar, Registrar parto, Secar, Destetar, Poner arete), que abre la
   misma ventana de la ficha sin salir de la lista y recarga al guardar. Cada lista dice qué hay que hacer y, vacía, lo
   dice en positivo.
7. **Pendiente de pasos posteriores:** «Por destetar» no puede decir a quién ya le toca porque los días de destete por
   especie son configuración no pública del servidor (`ganaderia.categorias.dias_de_destete`); mientras tanto la lista
   mostraba todas las crías por edad. Resuelto en GAN-6d: el servidor calcula `porDestetar` y la lista lo usa. Las demás listas de Pendientes
   (en retiro, ventas sin documento, bajas sin soporte, cierre) llegan con GAN-7c y GAN-9c.

**GAN-6d, servidor (hecho, 2026-12-14).** `GET /ganaderia/reproduccion/pendientes` suma `porDestetar` (mismo formato que las demás listas: `animalId`, `arete`, `especie`, `fechaIndicada` = nacimiento + días de destete, `diasDeAtraso`; de la más antigua a la más reciente). Decisiones: (1) cría = animal `en_hato` con categoría de cría de su especie (`ternero`/`ternera`, `CATEGORIAS_DE_CRIA` de `dominio/destete.ts`) y **fecha de nacimiento**; sin fecha no aparece (el operador la destetará desde la ficha). (2) Los días salen de `ganaderia.categorias.dias_de_destete` con el catálogo por omisión (`parametroDeEspecie`); las especies sin destete en el sistema no aparecen. (3) Las crías se leen en una consulta aparte (`criasEnElHato`), no se mezclan con las hembras. 
**GAN-6d, cliente (hecho, 2026-12-14).** «Crías por destetar» de Pendientes usa `porDestetar` del servidor (`filasPorDestetar`): dice «Tocaba destetar el … (hace N días)» y ya no lista todas las crías. Pasó al bloque de `ganaderia.reproduccion.ver` (de ahí viene el dato); la acción Destetar sigue con `reproduccion.crear`. «Crías sin arete» sigue saliendo de las crías del hato (`animales.ver`).

**GAN-1a (hecho, 2026-12-02).** `politicaPorPadreConAlcance({ padre, hija, columna, opcional? })` y
`politicasDeDosLocalidades(alcance, origen, destino)` viven en `core/base-datos/alcance.ts`; pruebas en
`alcance-por-padre.prueba.ts` (tablas `prueba.hijos` y `prueba.traslados`). Decisiones: (1) `tablaPadre` se pasa **con
esquema** (`ganaderia.animales`); la política valida el nombre y una consulta sin esquema no depende del `search_path`.
(2) La política compara el padre con la empresa de la transacción (`app.empresa_id`), no con `empresa_id` de la fila:
dentro de la subconsulta esa columna sin calificar sería la del padre; con `politicaPorEmpresa()` en la hija es lo mismo.
(3) Se llama `padre_<columna>`; así una tabla con varios dueños (`documentos_de_respaldo`) lleva una por columna, todas
`opcional`, y quedan unidas como «o» porque cada una deja pasar el nulo. (4) `politicasDeDosLocalidades` devuelve cuatro
políticas restrictivas (`dos_localidades_ver|crear|cambiar|eliminar`): `select` con origen **o** destino; las demás, con ambas.
(5) La política es `exists (select 1 from padre p where p.id = <hija>.<columna> and p.empresa_id = (select app.empresa_id))`: correlacionada
sobre la llave primaria, así PostgreSQL busca solo el padre de la fila (medido con 50,000 padres: 0.7 ms por insert; la forma
`columna in (select p.id from padre …)` tardaba 29-35 ms porque recorría todos los padres). Por eso el ayudante recibe también la
tabla hija (con o sin esquema). La columna de la hija va calificada con su tabla, de modo que un padre con una columna homónima
(`partos.madre_id` con `animales.madre_id`) no la tapa; la prueba deja `registro_id` también en el padre (`prueba.registros`).

**GAN-1 (hecho, 2026-12-02).** Esqueleto de `ganaderia` (`dependeDe: ['parcelas']`, `usaTablasDe: ['libro-de-compras',
'inventarios']`), configuración de §11.4 y §22.4.2, los cuatro catálogos, `RESTRICCIONES_DE_GANADERIA`, contratos vacíos y la
migración `0000_gan1_catalogos` (las cuatro tablas con RLS por empresa; `establecimientos` además por alcance de localidades).
Fierros, razas, productos sanitarios y establecimientos salieron de `npm run generar -- recurso` (definiciones en
`generador/definiciones/ganaderia/`) y se completaron a mano. Decisiones:

1. **Sin pantallas.** El generador también escribe el cliente, pero las pantallas son GAN-1c (`establecimientos` tiene la finca, el
   titular y las especies, que el generador no sabe pintar): se borró lo generado y el cliente queda con `modulo.ts` y `textos.ts`
   del esqueleto.
2. **Eliminar con permiso propio** en fierros, razas y productos (el generador, con baja por inactivación, no lo trae): caso de uso
   `Eliminar…`, ruta `DELETE`, auditoría `eliminar` con el registro como estaba y `RecursoEnUso` (409) si una llave lo impide
   (desde GAN-2 las razas y fierros tendrán animales).
3. **Especies** (§22.2): `dominio/especies.ts` (nueve claves, con manejo, producción, reproducción y parámetros por omisión),
   `categorias.ts` (bovino y búfalo; las demás entran por migración en su paso GAN-E), `habilitacion-de-especies.ts`
   (`especie_no_habilitada`, un `DatoInvalido`: 400, el cliente escogió mal) y `parametros-de-especie.ts`
   (`parametroDeEspecie(clave, especie, configurado)`: lo configurado y, si falta, el catálogo). Los `check` de la base salen de
   las constantes con `enSql`, que **subió a `core/base-datos/restricciones.ts`** (Inventarios dejó de tener tres copias).
4. **Configuración** (`configuracion.ts`): cada umbral es un registro por especie (`z.partialRecord`), con el catálogo como valor por
   omisión; `ganaderia.especies.habilitadas` solo acepta bovino y búfalo y al menos una; solo niveles empresa e instalación.
5. **Establecimientos:** la llave de negocio es la finca (`unico (empresa_id, localidad_id)`, llave compuesta a
   `empresas.localidades`); el CUE es opcional (13 dígitos, único parcial); `titular_id` (tercero leído por su repositorio) da el
   nombre de `titular`, que **nunca** sale del cuerpo si hay tercero (con tercero ajeno, `RecursoNoEncontrado`); la inscripción en el
   MAGA y su fecha van juntas; arrendada o ajena exige titular; las especies solo se revisan al agregarlas (una ya guardada no
   impide editar). **Solo se exporta** (§14: pocas filas): sin permiso ni ruta de importar; el Excel lleva la finca por nombre y las
   especies en una celda (`soloExportar`).
6. **Razas:** nombre único por `(empresa, especie)` normalizado; la semilla perezosa corre al listar si la empresa **no tiene
   ninguna** y solo siembra las especies habilitadas (como `tipos_de_parcela`: una vez sembrada, manda la empresa).
7. **Productos sanitarios:** días de retiro `smallint` 0 a 365, dosis `numeric(10,3)` positiva y siempre con su unidad;
   `articulo_id` es llave compuesta a `inventarios.articulos` (único por empresa y con índice), se lee por el puerto
   `ArticulosDeInventarios` dentro de la transacción (otra empresa o cuenta es `RecursoNoEncontrado`); en Excel el artículo se
   escribe por código o nombre.
8. **Fechas no futuras** (fecha del fierro y de la inscripción): las revisa el caso de uso con el `Reloj` de la empresa
   (`FechaFutura`, `fecha_futura`); una base no puede revisarlo (`now()` no es inmutable).
9. **Llaves para GAN-2:** `fierros`, `razas` y `productos_sanitarios` ya llevan `unique (id, empresa_id)` (destino de las llaves
   compuestas de animales, fierros de animales y aplicaciones), así GAN-2 no toca estas tablas.
10. Los esquemas Zod de entrada son `strict` (una clave de más es 400, S-10). Los mensajes de unicidad están en
    `unicos-de-catalogos.ts` y no dicen de qué finca es el dato repetido (S-13).

**Primer paso programable: GAN-1a** (core, no espera nada) y después **GAN-1** (espera GP-1 y GP-3). El contador dio por
buenos GAN-1 a GAN-8; GAN-9 espera GAN-9a y GP-13 a GP-16. GAN-3 a GAN-8 van en serie en el servidor y cada pantalla
detrás de su paso; GAN-7 y GAN-8 pueden ir en paralelo con GAN-6 (solo dependen de GAN-5).

## 17. Preguntas para el usuario

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| GP-1 | ¿Separamos la parte operativa (GA-1) de la valoración y la contabilidad (GA-2)? (dictamen, pregunta 1) | a) Todo junto; b) GA-1 ya y GA-2 después | **b**: lo fiscal pendiente (dictamen §8) solo toca GA-2, y GA-1 deja los hechos listos para valorar |
| GP-2 | En los potreros sin señal, ¿cómo se captura? | a) Solo con conexión (como toda la app), con reintentos seguros; b) captura sin conexión de la Manga y el ordeño, que se envía al volver la señal (cambia la regla de que el service worker no guarda datos y pide revisión de `seguridad`); c) a + una hoja de manga imprimible para anotar y pasar después | **c** en GA-1; **b** como proyecto aparte si los clientes lo piden (es la queja más común de las apps de campo) |
| GP-3 | ¿Qué especies en GA-1? | a) Bovinos y búfalos; b) también ovinos y caprinos; c) también cerdos y aves (se manejan por lote, con otra reproducción) | **a**: la columna `especie` deja crecer por migración; cerdos y aves serían casi otro módulo |
| GP-4 | ¿Todo animal tiene registro propio? (G-4; dictamen, pregunta 3) | a) Sí: cada cabeza es una fila, aunque se pese en lote; b) además «lotes anónimos» de N cabezas sin identificar (engorde grande) | **a**: la trazabilidad oficial (DIIO) va por animal y las existencias se cuentan por cabeza; b se agrega si un cliente de engorde lo necesita |
| GP-5 | ¿Se puede volver a usar un número de arete? | a) Nunca en la empresa; b) sí, cuando el animal ya salió del hato | **b**: es la práctica en las fincas; el historial distingue por fecha de alta |
| GP-6 | ¿Cómo se registra la leche? (G-12) | a) Solo el total del día por turno con sus destinos; b) a + control por vaca opcional (una vez por semana o mes) | **b**, con el control por vaca **apagado** por omisión (configuración) |
| GP-7 | ¿Cómo se liga la venta de ganado con su factura? (G-8) | a) Ganadería registra la salida y después se liga el documento de Ventas y cobros o del Libro de ventas; b) Ganadería abre la venta ya llenada en Ventas y cobros (una sola captura); c) sin liga | **a** en GA-1 (Ventas y cobros aún no está en `main`); **b** cuando esté estable |
| GP-8 | ¿La compra de ganado se liga a la línea del Libro de compras? (G-8) | a) Sí, opcional, con aviso de factura especial si falta; b) no en GA-1 | **a**: sin esa liga GA-2 no puede tomar el costo de compra sin capturarlo dos veces |
| GP-9 | ¿Sus clientes tienen ganado **de raza registrado**? (G-7; dictamen, pregunta 2) | a) No o casi nunca: solo el campo «registro genealógico»; b) sí: ligar el animal con su activo en Activos fijos desde GA-1 (llave a `activos_fijos.activos`, `usaTablasDe` + `activos-fijos`) | **a** en GA-1 (la liga va en GA-2 con la orden de baja); **b** si un cliente de arranque es de registro |
| GP-10 | ¿Alguna finca de prueba está (o estará) en el **régimen pecuario** del 1.5 %? ¿Procesa leche (queso, crema)? (dictamen, pregunta 4) | a) No; b) sí, pecuario; c) sí, y además procesa | Responder antes de GA-2: no cambia GA-1 (Ganadería no calcula impuestos), pero sí las ventas y el costo de la leche procesada |
| GP-11 | ¿Ofrecemos el **valor razonable** en GA-2? (G-2; dictamen, pregunta 5) | a) Solo costo; b) costo por omisión y valor razonable por clase, configurable | **b**, pero como último paso de GA-2: casi todas las fincas usan el costo, que es además la base fiscal |
| GP-12 | ¿Qué rubro pesa más en los primeros clientes? (dictamen, pregunta 3) | a) Lechería; b) cría (vacas y terneros); c) engorde; d) doble propósito | Define el orden de GAN-6 (reproducción), GAN-8 (leche) y el reparto de costos de GA-2 (G-5, G-6); el diseño sirve a todos |
| GP-13 | ¿En las fincas de sus clientes hay ganado que no es de la empresa en el mismo potrero (del dueño en lo personal, de terceros en pastaje o «a medias»)? ¿O ganado de la empresa en fincas ajenas? (§3.10) | a) Sí: propiedad del animal desde GAN-2 (historial, reportes separados, finca ajena como establecimiento); b) no por ahora: todo es propio y se agrega antes de GAN-9; c) nunca | **a**: es común en Guatemala, el informe de existencias a la SAT no debe incluir ganado ajeno, y la columna es barata al principio y cara cuando ya hay datos |
| GP-14 | ¿Qué cierre protege las altas, bajas y categorías ya informadas (30-06 y 31-12)? (§3.11) | a) Fecha de cierre propia de Ganadería, con permiso para reabrir y auditoría; b) el cierre de período de Contabilidad (solo sirve si la empresa tiene Contabilidad activa); c) los dos (el más restrictivo) | **a**: Ganadería se usa sin Contabilidad y el cierre de las existencias físicas no es el de un mes contable; Pendientes sugiere cerrar tras el 30-06 y el 31-12 |
| GP-15 | Un ternero que nace vivo y muere a las pocas horas, ¿se registra como nacimiento más muerte con su soporte, en lugar de «cría muerta en el parto»? (§3.6) | a) Sí, nacimiento más baja por muerte (un paso más para el vaquero; la pantalla del parto lo ofrece en el mismo flujo); b) contarlo como cría muerta en el parto | **a**: es lo correcto contablemente (hubo activo reconocido) y evita esconder muertes en `crias_muertas`; el flujo «Nació viva y murió» en el parto lo reduce a un toque más |
| GP-16 | ¿Se hacen permutas de ganado (cambiar animales por otros)? (§3.9) | a) Raras: venta más compra por separado, cada una con su documento (ya cubierto, con ayuda en pantalla); b) frecuentes: además una pantalla «Permuta» que registra la venta y la compra juntas, cada una con su documento | **a** en GA-1; **b** como paso pequeño después de GAN-9c si un cliente las hace seguido (no cambia tablas: crea una venta y una compra) |

## 18. Para validar con el contador antes de programar

| # | Punto | Dónde |
|---|---|---|
| V-1 | **[corrige el dictamen]** DIIO único por empresa entre los animales en el hato, no global (§3.4) | §5.7 |
| V-2 | **[corrige el dictamen]** Arete opcional solo en crías nacidas en la finca hasta aretearlas | §3.4, §5.7 |
| V-3 | **[corrige el dictamen]** CUE en `ganaderia.establecimientos`, no en la localidad | §5.1 |
| V-4 | **[corrige el dictamen]** Días de retiro en el catálogo de Ganadería, no en el artículo de Inventarios | §3.7 |
| V-5 | Los abortos y nacidos muertos no son nacimientos del hato ni bajas; la cría que nace viva y muere es nacimiento más baja | §3.6 |
| V-6 | En GA-1 las medicinas y el alimento descargados de Inventarios van a **gasto** (concepto del libro); GA-2 los capitaliza desde su fecha de inicio, sin recalcular el pasado | §4, §10 |
| V-7 | La liga de la leche entregada con la factura de la planta (quincenal) queda para GA-2 | §3.8 |
| V-8 | Lista de causas de muerte y documentos de respaldo suficientes para la deducción (acta notarial, informe veterinario, certificación de denuncia, orden del MAGA) | §3.9, §5.17, §5.18 |

**Estado (2026-12-02)**: el contador **acepta V-1 a V-5, V-7 y V-8** (con los ajustes de §20) y V-6 para GA-1 (GA-2: inicio
un 1 de enero con valuación inicial que cuadre con Contabilidad, §10.1). Queda abierto para GAV-0d: el artículo vigente del
Decreto 10-2012 sobre la valuación del ganado (no se pudo leer el texto oficial), el alcance exacto de la exención del
Decreto 6-2026 para donaciones entre parientes (certeza B/C), la numeración de los nums. 6 y 9 del art. 3 de la Ley del
IVA (certeza B, fuente secundaria) y el momento del IVA de la leche entregada (art. 4).

## 19. Pendientes que este diseño deja anotados

- Captura sin conexión (GP-2 b) y lectores RFID o básculas con Bluetooth.
- Importar pesajes históricos (Administración) si un cliente lo pide.
- Plan sanitario con calendario y recordatorios (con el módulo de Tareas).
- SINART / Trazar Agro cuando el MAGA publique sus manuales; formato definitivo del DIIO.
- Sección del potrero dentro del formulario de Parcelas (`parcelas.parcela_guardada`), si se quiere editar en un solo lugar.
- Foto del animal.
- Otras especies y lotes con cabezas sin identificar: segunda fase, §22.
- GA-2 completa (§10) con su propio diseño (GAV-0d).
- Liga de las entregas de leche con la liquidación quincenal de la planta (GA-2; en GA-1 el balance por comprador).
- Pantalla «Permuta» (GP-16 b).
- Si algún día se exporta en CSV: neutralizar fórmulas (CWE-1236); con exceljs las celdas de texto no lo necesitan.

## 20. Revisiones (2026-12-02)

**Contador** (veredicto: correcto con ajustes; GA-1 de GAN-1 a GAN-8 programable; GAN-9 tras aplicar 2 a 7):

| # | Corrección | Dónde quedó |
|---|---|---|
| C-1 | V-1 a V-5, V-7, V-8 aceptadas; aviso (no bloqueo) al dar de alta un DIIO que ya existió en la empresa | §3.4, §18 |
| C-1b | La cría que nace viva y muere se registra como nacimiento más baja por muerte | §3.6, GP-15 |
| C-2 | Citas del IVA corregidas: retiros num. 6, faltante num. 7, donación num. 9 (no num. 3) | §3.8, §3.9 |
| C-3 | Muerte sin acta, robo sin certificación de denuncia y extravío (siempre): aviso de posible IVA por faltante en régimen general; el ganado vivo no es perecedero | §0, §3.9, §13 |
| C-4 | Clases de documento: `acta_notarial`, `acta_administrativa`, `certificacion_de_denuncia`, `orden_o_acta_del_maga`; soporte suficiente y débil por tipo de baja | §3.9, §5.18, `soporte-de-baja.ts` |
| C-5 | Causas `sacrificio_sanitario` y `eutanasia`; la permuta es venta más compra, documentado | §3.9, §5.17, GP-16 |
| C-6 | Donación: «puede estar gravada» (art. 3 num. 9), exención del Decreto 6-2026 por confirmar, no deducible del ISR salvo a entidades calificadas | §3.9 |
| C-7 | Propiedad del animal (propio, de tercero, en sociedad) con historial, devolución al propietario, finca ajena como establecimiento; reportes separados; pastaje lo factura Ventas | §3.10, §5.1, §5.7, §5.8, §13, GP-13 |
| C-8 | Balance de leche con litros entregados por comprador y período desde GA-1 | §3.8, §13 |
| C-9 | Ventas sin documento desde el día siguiente; los 15 días solo marcan en rojo; el aviso cita que la ley exige el documento al entregar | §3.9, §11.4 |
| C-10 | Aviso de factura especial solo en régimen general; `precio_total` es el precio pactado, con `precio_incluye_iva`, y no es el costo | §3.9, §5.15 |
| C-11 | Cierre de Ganadería con permisos `periodos.*` y auditoría `reabrir`; opción de usar el de Contabilidad | §3.11, §5.21, GAN-9a, GP-14 |
| C-12 | Conteo físico: actividad `conteo`, tablas, reporte de diferencias, faltante a baja | §3.12, §5.22, §13, GAN-12 |
| C-13 | Recursos permanentes: `ganaderia.documentos`, `ganaderia.reproduccion` (y `retiros`, `periodos`) | §11.2 |
| C-14 | Reproductor ligado a Activos fijos fuera de las existencias fiscales; ganado ajeno aparte; aviso de que el valor para la SAT se calcula fuera mientras no haya GA-2 | §8, §10.4, §13 |
| C-15 | GA-2: inicio de la valoración un 1 de enero con valuación inicial cuadrada con Contabilidad; método fiscal estable; Decreto 10-2012 sin confirmar (condición de GAV-0d) | §10.1, §18 |

**Seguridad**:

| # | Corrección | Dónde quedó |
|---|---|---|
| S-1 (media-alta) | Política restrictiva de padre con alcance en todas las tablas hijas (`politicaPorPadreConAlcance`), prueba de aislamiento por tabla | §5, §5.8 a §5.18, §5.22, GAN-1a |
| S-2 | Escuchas del libro de compras y de ventas por funciones `security definer` limitadas a la empresa; `AnularCompra` borra sus líneas | §5.15, §5.16, §6.5, §9.1 |
| S-3 | Terceros y toda referencia del cliente se leen por su repositorio; los nombres se copian del registro leído | §5 |
| S-4 | `RESTRICCIONES_DE_GANADERIA` (corrige §1.9 y §5.20: Ventas y cobros ya clasifica las suyas) | §1, §5.20 |
| S-5 | Traslados con `politicasDeDosLocalidades` (lee con una, escribe con las dos) | §5.9, GAN-4 |
| S-6 | Permisos por acción: `.ver` de cada recurso, `jornadas`, `.editar`/`.anular`/`.eliminar`/`.ligar` donde correspondía, documentos heredan del dueño, `.exportar` de establecimientos y potreros | §11.1 |
| S-7 | Precios quitados por el servidor en DTO, Excel y reportes, con prueba de API | §11.1, §13 |
| S-8 | Auditoría de jornadas, control lechero, crías y animales borrados, datos que fijan la categoría | §5.10, §5.12, §6.2, §11.2 |
| S-9 | Forzar retiro: motivo de 10 a 300, auditoría completa, `retiro_forzado` solo del servidor (también en el control lechero) | §3.7, §5.14 |
| S-10 | Columnas que solo escribe el servidor; Zod `strict` | §5 |
| S-11 | `.max(1000)` en los arreglos y límite de solicitudes en series y reportes; importación medida contra el `statement_timeout` | §6.3, §14 |
| S-12 | Clave de captura: uuid, búsqueda con RLS, compara animal y operador, 409 sin contenido | §12.3 |
| S-13 | Mensajes de unicidad y de liga sin datos de fincas fuera del alcance | §3.4, §11.3 |
| S-14 | Importación: referencias solo entre lo visible, origen fijo, `ValidadorDeXlsx` y límite del core | §14 |
| S-15 | Archivos por `DocumentosProtegidos` con dueño, WebP sin EXIF, qpdf, `filename*` RFC 5987 en `enviar-documento.ts` | §1, GAN-AR, R-15 |
| S-16 (info) | `npm audit`: solo terser (compilación); exceljs escribe texto como texto (sin inyección de fórmulas mientras no haya CSV) | §19 |

**Preguntas nuevas**: GP-13 (propiedad del animal), GP-14 (cierre propio o de Contabilidad), GP-15 (cría que nace viva y
muere), GP-16 (permutas). **Pasos nuevos**: GAN-1a, GAN-9a, GAN-12 y GAN-12c.

## 21. Respuestas del usuario (2026-12-02)

- **Todas las recomendaciones de §17 aceptadas** (GP-1 a GP-16): GA-1 operativo y GA-2 de valoración después; solo con conexión más
  hoja de manga imprimible; bovinos y búfalos; registro por animal; el arete se puede reusar cuando el animal salió; leche por día con
  control por vaca apagado por omisión; la venta se liga después al documento (GP-7 a); compra ligada al Libro de compras opcional;
  registro genealógico como dato; valor razonable al final de GA-2; nacimiento más baja por muerte; permutas como venta más compra.
- **GP-12:** los cuatro rubros pesan igual (cría, lechería, engorde y levante, doble propósito): se sigue el orden de pasos del diseño.
- **GP-13 = a:** hay ganado ajeno y ganado propio en fincas ajenas: la propiedad del animal se registra desde GAN-2.
- **GP-10 (2026-12-08) = soportar ambos:** aún no hay clientes, así que el régimen pecuario y el procesamiento de leche
  (queso, crema) se contemplan como **opcionales por empresa**; el diseño de GA-2 (GAV-0d) los incluye.
- **GP-10:** sin respuesta todavía (régimen pecuario y procesamiento de leche); no cambia GA-1 y se pregunta antes de GA-2.

## 22. Adenda: otras especies (2026-12-02)

_Agente `arquitecto-de-datos`. **Decisión del usuario (2026-12-02):** Ganadería cubre también **cerdos, ovejas y cabras,
aves (pollos de engorde y gallinas de postura) y caballos y mulas**, como **segunda fase dentro del mismo módulo** (no un
módulo aparte). La primera versión sigue siendo bovinos y búfalos (GP-3 a, GP-4 a), pero las tablas quedan preparadas desde
ya. Esta adenda **no** reabre GP-3 ni GP-4: la fase 1 sigue registrando **cada bovino y búfalo como una fila**; la fila por
cabeza deja de ser la **única** forma de existencia del módulo (los lotes sin identificar llegan en la fase 2, §22.5)._

### 22.1 Criterio: qué se prepara ya y qué no

No todo se adelanta. Agregar una columna con valor por omisión o ensanchar un `check` es barato después (una migración de
una línea, sin convertir datos). Lo caro es lo que **cambia llaves, únicos, nombres o datos guardados**, o lo que queda
escrito para siempre. Eso es lo que entra en la fase 1:

| Caro de cambiar después | Por qué | Se resuelve en |
|---|---|---|
| Únicos que no llevan la especie (`ordenos`, `lineas_de_conteo`) | Con datos, cambiar un único exige revisar duplicados | GAN-8, GAN-12 |
| Nombres de columnas y de configuración con «vaca» o «bovino» (`vaca_id`, `vacas_ordenadas`, `dias_de_gestacion_bovino`) | Renombrar una columna rompe consultas, DTO y Excel; una clave de configuración ya guardada por empresa exige migrar valores | GAN-1, GAN-6, GAN-8 |
| **Eventos del registro del core** (§9.2) | Quedan guardados para siempre y GA-2 los lee desde el inicio: si no llevan especie ni cabezas, GA-2 tendría que adivinarlas | GAN-2 en adelante |
| Reglas de dominio escritas para bovino (gestación, destete, categorías, crías por parto) | Cada regla con un número fijo se vuelve un `if (especie)` repartido por el código | GAN-1 (catálogo), GAN-2, GAN-6 |
| Reportes que cuentan filas de `animales` (movimiento del hato, existencias, mortalidad, conteo) | Con lotes sin identificar, las cabezas también salen de otra tabla | GAN-11, GAN-12 (consultas por un puerto de «cabezas») |
| La baja como «un animal» (`bajas.animal_id not null`) | La política de padre, el único parcial y los DTO de la baja cambian si después también puede ser de N cabezas de un lote | GAN-9 (todavía no se programa) |

Y queda **para la fase 2** (aditivo, sin rehacer): instalaciones (galpones y corrales), movimientos y existencias de lote,
registro diario, aplicaciones por lote, retiro de huevos, esquila, cuidado de cascos, camadas, y las categorías de cada
especie nueva (se agregan al catálogo y se regenera el `check`).

### 22.2 Catálogo de especies (en el código, `dominio/especies.ts`)

**Opciones:** (a) tabla por empresa con semilla, como `razas`; (b) tabla global del esquema sin `empresa_id`;
(c) **catálogo cerrado en el código**, del que salen los `check` de la base y los parámetros por omisión.
**Recomendación: (c).** El comportamiento de cada especie (cómo se maneja, qué produce, si se reproduce, qué categorías
tiene) es **código**: una especie inventada por el usuario no tendría pantallas ni reglas. (a) dejaría crear especies que
el sistema no sabe manejar; (b) no tiene precedente en los esquemas de módulo (la prueba `politicas-de-los-modulos` exige RLS
en toda tabla y habría que inventar una política de lectura global). Los `check` se generan de las constantes con el
ayudante `enSql` que ya usa Inventarios (`inventarios/infraestructura/persistencia/documentos.reglas.ts`), que GAN-1 sube a
`core/base-datos/restricciones.ts` para no copiarlo otra vez. Lo que sí es de la empresa (qué especies maneja y los
umbrales) es **configuración** (§22.4.2).

| Clave | Nombre | Manejo | Produce | Reproducción en el sistema | Parámetros por omisión (configurables) | Fase |
|---|---|---|---|---|---|---|
| `bovino` | Bovinos | `individual` | leche, carne, crías | Sí | Gestación 283 d; destete 240 d; crías por parto ≤ 4; pastorea | 1 |
| `bubalino` | Búfalos | `individual` | leche, carne, crías | Sí | Gestación 310 d; destete 240 d; ≤ 2; pastorea | 1 |
| `porcino` | Cerdos | `mixta` (madres y verracos por animal; lechones y engorde por lote) | carne, crías | Sí (madres) | Gestación 114 d; destete 28 d; ≤ 25 por camada; entre partos ≥ 135 d; no pastorea | 2 |
| `ovino` | Ovejas | `individual` | carne, lana, leche (poca), crías | Sí | Gestación 150 d; destete 75 d; ≤ 5; pastorea | 2 |
| `caprino` | Cabras | `individual` | leche, carne, crías | Sí | Gestación 150 d; destete 75 d; ≤ 5; pastorea | 2 |
| `ave` | Aves de corral (pollos y gallinas) | `por_lote` (nunca por animal) | carne, huevos | **No** (la incubación queda fuera; las aves entran compradas o como pollitas) | Sin gestación; no pastorea; finalidad del lote `engorde` o `postura` | 2 |
| `equino` | Caballos | `individual` | trabajo | Sí | Gestación 340 d; destete 180 d; ≤ 2; pastorea | 2 |
| `asnal` | Burros | `individual` | trabajo | Sí (el garañón es el padre de la mula) | Gestación 365 d; destete 180 d; ≤ 2; pastorea | 2 (ver GP-17) |
| `mular` | Mulas y machos | `individual` | trabajo | **No** (estériles) | Pastorea | 2 |

Cada entrada del catálogo lleva además: categorías (§22.3), finalidades de lote permitidas, si tiene lactancia que se ordeña
(bovino, bubalino, caprino, ovino), si se esquila (ovino), si se hierra el casco (equino, asnal, mular), el peso típico por
categoría (para la carga animal, §3.5), las crías máximas por parto y el **destino de las crías** (`individual`, salvo
porcino: `lote`, §22.6.1). Los valores agronómicos son los típicos de la literatura y se pueden cambiar por configuración;
`ave` comprende pollos y gallinas porque son la misma especie: la diferencia es la **finalidad del lote**. Un pavo o un pato
serían claves nuevas del catálogo.

`habilitada` por fase: en la fase 1 solo `bovino` y `bubalino`. Una especie de la fase 2 **existe** en las constantes y en
los `check` desde GAN-1, pero el caso de uso la rechaza (`especie_no_habilitada`) hasta que su paso GAN-E la habilite. Así
ningún paso de la fase 2 vuelve a tocar `establecimientos.especies`, `razas.especie`, `lotes.especie` ni `ordenos.especie`.

### 22.3 Categorías por especie

La categoría sigue siendo texto con `check` (§3.2), pero la lista es **por especie** y la valida un `check` de pares sobre
la copia en `animales`: `check ((especie, categoria) in (('bovino','vaca'), …))`, generado del catálogo. El historial
(`categorias_de_animales`) valida la unión de todas las categorías y el par lo revisa el dominio; como cada cambio de
historial actualiza la copia en la misma transacción, el `check` de `animales` atrapa un par imposible. **Se quita** de §3.2
la lista genérica «otras especies: `cria`, `juvenil`, `adulto`»: no sirve para el movimiento del hato de ninguna especie
real.

| Especie | Hembras | Machos | Sin sexo (lotes o crías) |
|---|---|---|---|
| `bovino` | `ternera`, `destete_hembra`, `novilla`, `vaca` | `ternero`, `destete_macho`, `torete`, `novillo`, `toro` | — |
| `bubalino` | las de `bovino` (en pantalla: bucerra, búfala…) | las de `bovino` (bucerro, búfalo…) | — |
| `porcino` | `primeriza`, `cerda` | `verraco` | `lechon`, `destetado` (precebo), `cerdo_de_engorde` |
| `ovino` | `cordera`, `borrega`, `oveja` | `cordero`, `borrego`, `carnero`, `capon` | — |
| `caprino` | `cabrita`, `cabra_de_reemplazo`, `cabra` | `cabrito`, `macho_joven`, `macho_cabrio`, `castrado` | — |
| `ave` | — | — | `pollo_de_engorde`; `pollita`, `polla` (levante), `gallina` (postura); `gallo` |
| `equino` | `potranca`, `yegua` | `potro`, `caballo` (entero o castrado, por `castrado`), `semental` | — |
| `asnal` | `burra` | `burro`, `garanon` | `cria_de_burro` |
| `mular` | `mula` | `macho_mular` | `muleto` |

Las claves son estables; los nombres en pantalla van en el catálogo y se pueden ajustar sin migración. Las categorías de
la fase 2 se **confirman con el usuario y el contador en GAN-E0d** antes de ensanchar el `check` (entran por migración en el
paso de cada especie). Las reglas de `categoria-propuesta.ts` pasan a ser **una tabla de reglas por especie** (evento o
edad → categoría), no `if` por bovino; los umbrales de edad son configuración por especie (§22.4.2).

### 22.4 Lo que entra YA en la primera fase

#### 22.4.1 Cambios por paso (filas de §16)

Las filas de §16 conservan su texto y sus columnas; se les agrega al final «**+ §22.4**». Lo que cada una suma es esto:

| Paso | Qué agrega (además de lo ya escrito en §16) |
|---|---|
| **GAN-1** | `dominio/especies.ts` (§22.2, las 9 claves, solo dos habilitadas) y sus categorías de bovino y búfalo (§22.3); `enSql` en `core/base-datos/restricciones.ts`; `check` de `establecimientos.especies` (`<@` de las 9) y de `razas.especie` (las 9) generados del catálogo; semilla perezosa de razas **por especie habilitada** (la de cerdos, ovejas, aves y caballos llega con su paso GAN-E); configuración por especie como registros (§22.4.2), que **reemplaza** `dias_de_gestacion_bovino`/`_bubalino`, `meses_para_novilla`, `meses_para_toro` y `meses_de_destete`; `ganaderia.especies.habilitadas`; error `especie_no_habilitada` |
| **GAN-2** | `animales.especie`: `check` con las especies de manejo `individual` o `mixta` (todas menos `ave`, que nunca es fila de `animales`); el caso de uso rechaza las no habilitadas. `check` de pares `(especie, categoria)` en `animales` (§22.3). `categoria-propuesta.ts` por tabla de reglas por especie. **Eventos con forma de cabezas**: cada elemento de `ganaderia.animales_dados_de_alta`, `alta_anulada`, `animal_reclasificado` y `animales_trasladados` lleva `especie` y `cabezas` (1 en la fase 1) y `animalId` **opcional** (en la fase 2 el mismo evento lleva `loteId` y `cabezas` > 1), así GA-2 lee un solo formato desde el primer evento. Se renombra el caso de uso `RegistrarHerraje` (§6.2, poner el fierro) a **`RegistrarFierro`**: «herraje» queda para las herraduras de los caballos (§22.6.4) |
| **GAN-3** | `carga-animal.ts` toma el peso típico **por especie y categoría** del catálogo y solo cuenta especies que pastorean (`ave` y `porcino` no) |
| **GAN-4** | `lotes.especie` text not null (`check` de las 9; **una especie por lote**); el dominio rechaza meter un animal de otra especie (`especie_distinta_del_lote`). La lista de `finalidad` sale del catálogo (en la fase 1, la misma de §5.5) |
| **GAN-5** | `pesajes_de_lote.cabezas` se llama **`cabezas_pesadas`**: el promedio sale de las pesadas, que pueden ser todas (bovinos en la manga) o una muestra (100 pollos de un galpón de 10,000) |
| **GAN-6** | `partos.crias_vivas` y `crias_muertas`: `check` 0–30 y el máximo **por especie** en el dominio (`crias_por_parto_fuera_de_rango`); columna `crias_momificadas smallint not null default 0` (`>= 0`; se usa en cerdos, en bovinos queda en 0); `lactancias.vaca_id` se llama **`hembra_id`**; la lactancia se abre solo si la especie tiene lactancia que se ordeña; la cría hereda la especie de la madre (el cruce yegua × garañón → `mular` llega en GAN-E6); `fecha-probable-de-parto.ts`, `estado-reproductivo.ts` e `indicadores-reproductivos.ts` reciben los parámetros de la especie, nunca un número fijo |
| **GAN-7** | `retiro.ts` recibe los **días ya resueltos** (el caso de uso los toma del producto; en GAN-E2 primero de `retiros_por_especie`); nada más cambia |
| **GAN-8** | `ordenos.especie` text not null `default 'bovino'` (`check`: especies con lactancia que se ordeña); único **`(empresa_id, localidad_id, fecha, turno, especie)`** (la leche de cabra y la de vaca van a tanques y compradores distintos); `vacas_ordenadas` se llama **`hembras_ordenadas`**; `controles_lecheros.vaca_id` se llama **`hembra_id`**; balance de leche por especie |
| **GAN-9** | `bajas` queda lista para lotes: `animal_id` **nulo**, `lote_id` uuid nulo (FK compuesta a `lotes (id, empresa_id)`), `cabezas integer not null default 1` (`> 0`), `categoria` text nulo; checks `num_nonnulls(animal_id, lote_id) = 1`, `animal_id is null or cabezas = 1`, `lote_id is null or categoria is not null`. RLS: dos políticas de padre **opcionales** (`politicaPorPadreConAlcance('animales', 'animal_id', true)` y `('lotes', 'lote_id', true)`); las dos son restrictivas, así que valen juntas y el `check` exige que haya exactamente una. Único parcial `(animal_id) where estado = 'vigente'` sin cambio (los nulos no chocan). En la fase 1 el caso de uso solo crea bajas por animal (`lote_id` siempre nulo) |
| **GAN-10** | `suministros` lleva `kilos numeric(12,2)` nulo además de la cantidad en la unidad del artículo (un saco de 46 kg): es la base de la **conversión alimenticia** de la fase 2 |
| **GAN-11** | Los reportes de cabezas (movimiento del hato, existencias, mortalidad, conteo, carga) leen por un puerto `CabezasDelHato` que devuelve filas normalizadas `{ especie, categoria, propiedad, localidadId, loteId?, fecha, tipo, cabezas }`; en la fase 1 su única fuente es `animales` con sus historiales y bajas; en GAN-E1 se suma la fuente de lotes **sin tocar** `movimiento-del-hato.ts`. Columna y filtro de especie en todos |
| **GAN-12** | `lineas_de_conteo` lleva `especie` (not null) y `lote_id` (nulo, FK compuesta); único `(conteo_id, especie, parcela_id, lote_id, categoria, propiedad)` `nulls not distinct`; la foto del sistema sale de `CabezasDelHato` |

Los pasos de pantalla (`…c`) solo agregan el selector de especie donde ya hay un filtro de categoría, y lo ocultan si la
empresa tiene una sola especie habilitada.

**Si un cambio llega tarde.** GAN-1 y GAN-2 pueden estar programándose. No se reescriben: si ya están unidos sin esta
adenda, lo que falte va en dos pasos de ajuste (en §16, después de GAN-2c):

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **GAN-1e** | Solo si GAN-1 se unió sin §22.4: `dominio/especies.ts`, `enSql` al core, `check` de especies ensanchados por migración, configuración por especie (reemplaza las claves viejas; si alguna empresa ya guardó un valor, la migración lo pasa a la clave nueva con su especie) | backend | GAN-1 | — |
| **GAN-2e** (NO APLICA, 2026-12-08: GAN-2 se unió con §22.4) | Solo si GAN-2 se unió sin §22.4: `check` de pares, reglas de categoría por especie, forma de cabezas en los eventos (los ya guardados en `core.registro_de_eventos` se dejan como están y GA-2 los lee con `cabezas = 1` y la especie del animal), renombre a `RegistrarFierro` | backend | GAN-2, GAN-1e | — |

GAN-3 en adelante aún no se programa: sus cambios van **dentro** del paso, sin pasos de ajuste.

#### 22.4.2 Configuración por especie (sustituye filas de §11.4)

Cada umbral es **un registro por especie** (`z.record(z.enum(ESPECIES), …)` parcial, como
`libro-de-ventas.pequeno_contribuyente.limites_anuales`); lo que la empresa no da, lo pone el catálogo. Un lector del dominio,
`parametroDeEspecie(clave, especie)`, junta los dos. Solo niveles empresa e instalación, declarados en `configuracion.ts`.

| Clave | Nivel | Por omisión | Sustituye a |
|---|---|---|---|
| `ganaderia.especies.habilitadas` | empresa, instalación | `['bovino','bubalino']` (el esquema solo acepta las habilitadas por fase) | — (nueva; `publica: true`: el menú oculta Ordeño, Registro diario o Cascos si no aplican) |
| `ganaderia.reproduccion.dias_de_gestacion` | instalación | del catálogo (§22.2) | `dias_de_gestacion_bovino`, `_bubalino` |
| `ganaderia.reproduccion.dias_minimos_entre_partos` | instalación | `{ bovino: 280, bubalino: 300 }` + catálogo | la clave del mismo nombre (escalar) |
| `ganaderia.reproduccion.dias_para_diagnostico` | empresa, instalación | `{ bovino: 45, bubalino: 45 }` + catálogo (cerdas 25) | la clave escalar |
| `ganaderia.reproduccion.dias_antes_del_parto_para_secar` | empresa, instalación | `{ bovino: 60, bubalino: 60 }` (cabras 60) | la clave escalar |
| `ganaderia.categorias.dias_de_destete` | empresa, instalación | `{ bovino: 240, bubalino: 240 }` + catálogo (lechones 28) | `meses_de_destete` (en días porque el lechón se desteta a las pocas semanas) |
| `ganaderia.categorias.meses_hembra_de_reemplazo` | empresa, instalación | `{ bovino: 15, bubalino: 18 }` | `meses_para_novilla` |
| `ganaderia.categorias.meses_macho_reproductor` | empresa, instalación | `{ bovino: 24, bubalino: 30 }` | `meses_para_toro` |

`kg_por_unidad_animal`, las unidades para mostrar y `control_por_vaca` no cambian (el último se lee como «control por
hembra»; la clave se queda, su descripción se ajusta).

### 22.5 Fase 2, el núcleo: lotes con cabezas sin identificar (GP-4 b)

Para cerdos de engorde y aves (y para un engorde bovino grande, si algún día se habilita) un lote puede tener **animales
identificados** (filas de `animales`, como hoy), **cabezas sin identificar** (un número por categoría) o las dos cosas.

**Opciones:** (a) una fila de `animales` por pollo (10,000 filas por galpón, cada 6 semanas); (b) un **saldo de cabezas
por lote y categoría** con su libro de movimientos; (c) solo un número en el lote, sin historia. **Recomendación: (b).**
(a) no se sostiene (un millón de filas al año en una granja mediana, y nadie arete un pollo); (c) pierde el movimiento del
hato que pide el auditor (§3.12, dictamen §7).

**`ganaderia.instalaciones`** (galpones, corrales, maternidades, caballerizas; GP-19):

_Esta tabla y las columnas de instalación de abajo quedaron superadas: lo programado está en «GAN-E-b9 hecho», al
final._

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `localidad_id` | uuid | no | FK compuesta a `empresas.localidades`; alcance |
| `codigo` | text | no | 1–20, `^[A-Z0-9-]+$`; único `(empresa_id, codigo)` |
| `nombre` | text | no | 1–120 |
| `tipo` | text | no | `in ('galpon','corral','maternidad','precebo','aprisco','caballeriza','establo','otro')` |
| `especies` | text[] | no | `<@` las 9 |
| `capacidad_cabezas` | integer | sí | `> 0` |
| `area_m2` | numeric(10,2) | sí | `> 0` (densidad: cabezas/m²) |
| `activo` | boolean | no | `default true` |

Único `instalaciones_id_empresa_localidad_unico (id, empresa_id, localidad_id)`. RLS: empresa + alcance por localidad.
`lotes`, `ubicaciones` y `animales` ganan `instalacion_id` uuid nulo con FK compuesta `(instalacion_id, empresa_id,
localidad_id)` (la instalación es de la finca del animal o del lote, por llave, como el potrero); check: potrero **o**
instalación, no los dos.

**`lotes`** (columnas nuevas): `manejo` text not null `default 'identificado'` `in ('identificado','sin_identificar','mixto')`;
`propiedad`, `propietario_id`, `propietario`, `porcentaje_propio` (las cabezas sin identificar comparten la propiedad del
lote, con los mismos `check` de §5.8); `cabezas_sin_identificar integer not null default 0` (`>= 0`; copia que solo escribe
el servidor); `linea_genetica` text 1–80 (Cobb 500, Ross 308, Hy-Line…; la raza del lote), `fecha_de_alojamiento` date nulo.

**`ganaderia.existencias_de_lote`** (saldo, copia): `lote_id` (FK compuesta, on delete cascade), `categoria`, `cabezas
integer not null` **`check (cabezas >= 0)`**: la base misma impide vender o matar más de lo que hay. Único `(lote_id,
categoria)`. RLS: empresa + padre `lotes`. Solo la escribe el caso de uso que crea el movimiento, en la misma transacción
y con `select … for update` de la fila del lote (dos celulares registrando mortalidad a la vez no dejan el saldo mal).
Prueba de coherencia: el saldo es la suma de los movimientos vigentes (como R-4).

**`ganaderia.movimientos_de_lote`** (el libro de cabezas):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `lote_id` | uuid | no | FK compuesta; índice `(lote_id, fecha)` |
| `fecha` | date | no | No futura; revisa el cierre (§3.11) |
| `tipo` | text | no | Entradas: `alta_inicial`, `nacimiento`, `compra`, `otra_alta`, `recibido_de_tercero`, `traslado_entrada`, `reclasificacion_entrada`; salidas: `mortalidad` (normal, del registro diario), `descarte` (eliminados, del registro diario), `baja` (con fila en `bajas`), `traslado_salida`, `reclasificacion_salida`, `identificacion` (la cabeza pasa a ser un animal: una primeriza elegida del engorde) |
| `categoria` | text | no | Del catálogo de la especie del lote |
| `cabezas` | integer | no | `> 0`; el signo sale del tipo |
| `peso_total_kg` | numeric(10,2) | sí | `> 0` |
| `parto_id`, `compra_id`, `baja_id`, `traslado_id`, `registro_diario_id`, `animal_id` | uuid | sí | FK compuestas; un `check` por tipo exige la suya (`nacimiento` ↔ `parto_id`, `compra` ↔ `compra_id`, `baja` ↔ `baja_id`, `traslado_*` ↔ `traslado_id`, `mortalidad`/`descarte` ↔ `registro_diario_id`, `identificacion` ↔ `animal_id`) |
| `par_id` | uuid | sí | Une la salida y la entrada de una reclasificación o de un paso entre lotes |
| `estado` + anulación completa | | | Nunca se borra |

RLS: empresa + padre `lotes`. Privilegios (§5.20): `sin: ['delete']`, `actualizarSolo: [...ANULACION, ...SELLO]`.

Cómo encaja con lo de la fase 1:
- **Compras, ventas, traslados**: los encabezados ya cuentan `cabezas`. Una compra de 5,000 pollitos crea un movimiento
  `compra`; una venta de 300 cerdos crea **una** baja con `lote_id` y `cabezas = 300` (§22.4.1, GAN-9) y su movimiento
  `baja`; un traslado de cabezas crea el par `traslado_salida`/`traslado_entrada`. Los documentos de respaldo (§5.18) y el
  soporte de la baja (§3.9) funcionan igual.
- **Identificar** una cabeza: movimiento `identificacion` (−1) y animal nuevo con origen nuevo `de_lote` (no es alta del
  hato: el movimiento del hato lo trata como cambio de forma, no como entrada).
- **Reclasificar el lote** (pollitas → pollas, lechones → destetados): un par por categoría, en una operación.
- **Movimiento del hato y existencias**: `CabezasDelHato` (§22.4.1, GAN-11) suma la fuente de lotes; nada más cambia.
- **Conteo** (§3.12): una línea por lote y categoría; el faltante va a baja con `lote_id`.
- **Eventos**: los mismos de §9.2 con `loteId` y `cabezas` (ya previstos en GAN-2).

### 22.6 Fase 2 por especie

#### 22.6.1 Cerdos (`porcino`, manejo mixto)

- **Cerdas, primerizas y verracos**: filas de `animales` (arete o muesca), con servicios, diagnósticos (ecografía a los
  ~25 días) y partos de §5.12 con los parámetros de la especie.
- **Parto = camada.** `partos` gana `lote_de_crias_id` (FK compuesta a `lotes`, nulo) y `peso_de_la_camada_kg`
  numeric(7,2) nulo. Si el destino de las crías de la especie es `lote` (catálogo), los nacidos vivos **no** crean filas de
  `animales`: crean un movimiento `nacimiento` de `lechon` en el lote de maternidad (uno por camada o uno por sala; lo elige
  el usuario). Los nacidos muertos y momificados quedan en el parto (no son nacimientos del hato, como el aborto en §3.6).
- **`ganaderia.destetes_de_camada`**: `parto_id` (FK compuesta; único: una camada se desteta una vez), `fecha`,
  `cabezas_destetadas` integer `>= 0`, `peso_total_kg`, `lote_de_destino_id`. Crea el par de movimientos maternidad →
  precebo con reclasificación `lechon` → `destetado`. Si faltan cabezas (nacidos vivos − destetados − ya registrados como
  mortalidad), la pantalla pide registrarlas como mortalidad antes de guardar: el saldo nunca se ajusta en silencio.
  RLS: empresa + padre `partos`.
- **Engorde por lote** en corrales (`instalaciones`), con registro diario (§22.6.3, la misma tabla) y pesajes por lote.
- **Conversión alimenticia** (`dominio/conversion-alimenticia.ts`): kg de alimento del período (suministros de GAN-10 o el
  registro diario) ÷ kg ganados (peso final − peso inicial del lote + peso de lo que salió vendido o muerto, si se pesó).
- **Indicadores**: partos por cerda al año, nacidos vivos y destetados por camada, lechones destetados por cerda al año,
  mortalidad por fase (maternidad, precebo, engorde), conversión y GDP por lote.
- **Sanidad**: aplicaciones por animal (madres) o por lote (§22.6.3, `aplicaciones_de_lote`).
- Establecimiento: `establecimientos.registro_de_granja` text 1–40 nulo (registro sanitario de granja porcina o avícola ante
  el MAGA; **nombre y obligatoriedad a validar**, V-E8).

#### 22.6.2 Ovejas y cabras (`ovino`, `caprino`, individual)

Funcionan **como bovinos**: arete, categorías propias (§22.3), reproducción con 150 días de gestación y partos de 1 a 3
(máximo 5), pesajes, sanidad, ventas y bajas por animal. Lo nuevo:

- **Leche de cabra (y de oveja)**: el ordeño de §5.14 ya lleva `especie` desde GAN-8; nada que crear. Control por hembra
  igual.
- **`ganaderia.esquilas`** (lana; en Guatemala solo las razas de lana del altiplano, las de pelo como Pelibuey no se
  esquilan): `localidad_id` (alcance), `fecha`, `lote_id` nulo, `cabezas_esquiladas` integer `> 0`, `kg_de_lana`
  numeric(10,2) `> 0`, `destino` `in ('venta','consumo_interno','existencia')`, `observaciones`; opcional
  **`esquilas_de_animales`** (`esquila_id`, `animal_id`, `kg` numeric(5,2)) si se pesa el vellón por animal. RLS: empresa +
  alcance (y padre `animales` en la segunda).

#### 22.6.3 Aves (`ave`, solo por lote)

Nunca hay filas de `animales` de aves (`check` de GAN-2). Todo es por lote, con `finalidad` `engorde` o `postura` (y
`levante` para las pollitas antes de la postura).

- **Engorde** (ciclo de 5 a 7 semanas): el lote se aloja con una compra de pollitos (movimiento `compra`, línea genética,
  instalación, densidad), lleva registro diario, pesajes por muestra semanales y se **cierra** con la venta (bajas con
  `lote_id`) y los días de vacío sanitario del galpón. Indicadores al cierre: viabilidad, mortalidad, peso promedio, GDP en
  gramos, conversión e índice de eficiencia productiva (IEP = viabilidad % × peso kg ÷ (edad días × conversión) × 100).
- **Postura**: pollitas → pollas (levante, ~18 semanas) → gallinas (postura, hasta ~80 semanas) → descarte (venta de
  gallina de desecho). Indicadores: % de postura (huevos ÷ gallinas presentes), huevos por gallina alojada, mortalidad
  acumulada, kg de alimento por docena de huevos.
- **`ganaderia.registros_diarios_de_lote`** (aves y cerdos; la pantalla «Registro diario»):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `lote_id` | uuid | no | FK compuesta; único `(lote_id, fecha)` |
| `fecha` | date | no | No futura |
| `muertes`, `descartes` | integer | no | `default 0`, `>= 0`; crean los movimientos `mortalidad` y `descarte` (por categoría del lote) |
| `alimento_kg` | numeric(12,2) | sí | `>= 0`; si GAN-10 está activo, la pantalla propone el suministro del día |
| `agua_litros` | numeric(12,2) | sí | `>= 0` (alerta temprana de enfermedad) |
| `huevos_buenos`, `huevos_sucios`, `huevos_rotos` | integer | no | `default 0`, `>= 0`; solo en lotes de `postura` (check con el lote: dominio) |
| `clave_de_captura` | uuid | sí | Idempotencia (§12.3) |
| `observaciones` | text | sí | 1–300 |

  RLS: empresa + padre `lotes`. Corregir es editar (auditoría `corregir`, **recurso permanente**: cambia existencias);
  eliminar, con auditoría. Revisa el cierre.
- **Huevos y sus destinos** (como la leche, §3.8): **`ganaderia.producciones_de_huevo`** por finca y fecha: `localidad_id`,
  `fecha`, `huevos_totales` (suma de los registros diarios del día, copia), destinos `huevos_vendidos`, `huevos_consumo_interno`,
  `huevos_descartados` (rotos y en retiro), `huevos_merma` con `check` de suma; **`entregas_de_huevo`** por comprador
  (`comprador_id`, `comprador`, `huevos`, `referencia`). La pantalla muestra cartones (`ganaderia.unidades.huevos_por_carton`,
  instalación, `30`). La clasificación por tamaño y el paso a Inventarios como producto terminado es GP-20.
- **`ganaderia.aplicaciones_de_lote`** (aves, cerdos de engorde y cualquier lote): `lote_id`, `fecha`, `producto_id`,
  `cabezas` integer `> 0`, `via` (las de §5.13 más `agua_de_bebida`, `aspersion`, `ocular`), `dosis`, `unidad_de_dosis`,
  `retiro_de_carne_hasta`, `retiro_de_huevos_hasta` (nuevo), `jornada_id`, `documento_de_inventario_id`, `estado` +
  anulación. Un lote en retiro de carne bloquea su venta (`lote_en_retiro`, mismo forzado de §3.7); un lote en retiro de
  huevos lleva los huevos del día a descarte (aviso, como la leche). RLS: empresa + padre `lotes`.
- **`ganaderia.retiros_por_especie`**: `producto_id` (FK compuesta, on delete cascade), `especie`, `dias_de_retiro_de_leche`,
  `_de_carne`, `_de_huevos` smallint 0–365; único `(producto_id, especie)`. Si no hay fila, valen los días del producto
  (§5.4). La etiqueta de un mismo producto da retiros distintos por especie (la ivermectina no tiene el mismo retiro en
  bovino que en cerdo, y en aves de postura muchos productos están prohibidos). RLS: empresa.
- **Mortalidad diaria y fraude**: registrar 300 «muertes» en lugar de una venta sin factura es el fraude típico de una
  granja. Por eso (a validar, V-E10 y GP-18): si la mortalidad del día supera el umbral
  `ganaderia.lotes.mortalidad_diaria_para_baja` (% por especie, empresa e instalación; `{ ave: 0.5, porcino: 1 }`), el
  registro diario no la acepta como `mortalidad` normal y pide una **baja** con causa y soporte (§3.9). El reporte
  «Mortalidad por lote» compara con la curva esperada.

#### 22.6.4 Caballos, burros y mulas (`equino`, `asnal`, `mular`, individual, trabajo)

- Filas de `animales` con propósito `trabajo` (ya existe), `reproductor` o `cria`; arete opcional para estas especies (en la
  migración de GAN-E6 el `check` de `arete` de §5.7 pasa a `arete is not null or origen = 'nacimiento' or especie in
  ('equino','asnal','mular')`, y para esas especies se exige `nombre` o `arete`: a un caballo se le conoce por su nombre;
  `medio_de_identificacion` text nulo `in ('arete','microchip','fierro','marca','otro')` para el microchip).
- **Sin producción**: no hay leche, huevos ni lana. Sanidad igual (vacunas, desparasitación).
- **`ganaderia.cuidados_de_cascos`** (el **herraje**): `animal_id` (FK compuesta), `fecha`, `tipo` `in
  ('herraje_completo','manos','patas','recorte','cambio_de_herraduras')`, `herrador` text 1–120, `proximo` date nulo
  (propuesto con `ganaderia.cascos.dias_entre_herrajes`, empresa e instalación, `45`), `observaciones`, `jornada_id`,
  `clave_de_captura`. RLS: empresa + padre `animales`. Pendientes: «Herraje vencido».
- **Reproducción**: yeguas y burras con los parámetros de su especie; la mula no se reproduce (el caso de uso rechaza un
  servicio en `mular`). **Cruce**: la cría de una yegua servida por un garañón (o un padre externo marcado `asnal`) nace
  `mular`; la de una burra con un caballo, también (`burdégano`, mismo `mular`). Regla del catálogo `especieDeLaCria(madre,
  padre)`; `partos` no cambia.
- **Activos fijos**: un caballo o una mula de trabajo es «semoviente de trabajo» en Activos fijos (AF-P9 b). Para no
  contarlo dos veces, en estas especies la liga `activo_fijo_id` (GP-9 b, hasta hoy solo para reproductores de raza) pasa a
  ser la forma normal: GAN-E6 agrega `activos-fijos` a `usaTablasDe` y la llave compuesta de §5.7; el reporte de
  Existencias los muestra aparte, como §10.4. A validar (V-E6).

### 22.7 Pantallas para el celular (fase 2)

| Pantalla | Para quién | Forma |
|---|---|---|
| **Registro diario** | Galponero, encargado de la porqueriza | Elegir lote (los abiertos de su finca, con su edad en días) → muertes, descartes (botones +/−), alimento (sacos o kg), huevos buenos/sucios/rotos (solo postura) → Guardar. Meta: **menos de 10 segundos por galpón**. Arriba: % de postura de ayer, mortalidad acumulada, días del lote. Avisa el umbral de mortalidad y el retiro de huevos |
| **Camada** | Encargado de maternidad | Desde la ficha de la cerda: nacidos vivos, muertos, momificados, peso de la camada, lote de maternidad → Guardar; «Destetar camada» con cabezas, peso y lote de destino |
| **Ficha del lote** | Todos | Existencias por categoría, línea de tiempo de movimientos, curva de peso (muestras), indicadores de la especie (conversión, IEP, % postura), «Reclasificar lote», «Mover cabezas», «Vender», «Cerrar lote» |
| **Huevos del día** | Encargado | Como el Ordeño del día: total del día (de los registros), destinos con la merma calculada, entregas por comprador, en cartones |
| **Esquila** | Encargado | Finca, lote, cabezas, kg de lana, destino |
| **Herraje** | Caballerango | Desde la Manga (por nombre o arete) o la ficha: tipo y herrador, en dos toques; Pendientes «Herraje vencido» |
| **Manga** | Igual que hoy | Sirve sin cambios para cerdas, ovejas, cabras y caballos (pesaje, sanidad, palpación, conteo) |

Mismas reglas de §12.2 (48 px, teclado numérico, nunca fecha futura) y de §12.3 (clave de captura en el registro diario,
la camada y el herraje).

### 22.8 Permisos, auditoría, privilegios y Excel (fase 2)

| Recurso | Permisos |
|---|---|
| Instalaciones | `ganaderia.instalaciones.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Cabezas de lote | Altas de cabezas: `ganaderia.animales.crear`; reclasificar, mover e identificar: `ganaderia.lotes.editar`; bajas: `ganaderia.bajas.crear`; anular un movimiento: **`ganaderia.lotes.anular`** (nuevo) |
| Registro diario | `ganaderia.registros-diarios.ver`, `.crear`, `.editar`, `.eliminar` |
| Huevos y lana | `ganaderia.produccion.ver`, `.crear`, `.editar`, `.eliminar` (la leche sigue en `ganaderia.leche`) |
| Sanidad de lote, retiros por especie | Los de `ganaderia.sanidad` y `ganaderia.productos-sanitarios` |
| Camadas y destetes | Los de `ganaderia.reproduccion` |
| Cascos | `ganaderia.cascos.ver`, `.crear`, `.editar`, `.eliminar` |

Auditoría: anular un movimiento de lote (`ganaderia.lotes`, `anular`), corregir o eliminar un registro diario
(`ganaderia.registros-diarios`, `corregir`/`eliminar`), corregir o eliminar huevos y esquilas (`ganaderia.produccion`),
eliminar cuidados de cascos (`ganaderia.cascos`). **Permanentes** nuevos: `ganaderia.lotes` y `ganaderia.registros-diarios`
(cambian existencias). Privilegios (§5.20): `movimientos_de_lote` como en §22.5; `existencias_de_lote` queda en `null`
(el caso de uso la inserta y actualiza; su defensa es el `check (cabezas >= 0)` y la prueba de coherencia); las demás
tablas nuevas, `null`.

Excel: **Administración → Instalaciones** importa y exporta; **Administración → Lotes** suma columnas opcionales
«categoría» y «cabezas» para el **inventario inicial de lotes** (una fila por lote y categoría; crea movimientos
`alta_inicial`; todo o nada, el mismo caso de uso); **Administración → Productos sanitarios** suma la hoja de retiros por
especie. Registro diario, camadas, huevos, esquilas y herrajes son Operación: no importan ni exportan; van en Reportes.

Reportes nuevos (imprimir y exportar): **Lote de engorde** (cierre con indicadores), **Postura** (% por semana contra la
curva de la línea), **Productividad de cerdas**, **Mortalidad por lote y fase**, **Conversión alimenticia**, **Balance de
huevos** (por comprador y período, como la leche), **Lana**, **Herrajes**. Los de §13 ganan la fuente de lotes por
`CabezasDelHato` y el filtro de especie.

### 22.9 Pasos de la fase 2 (un commit cada uno)

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **GAN-E0d** | Validación de §22.10 con el contador; categorías de cada especie confirmadas; adenda de Inventarios si GP-20 = b | arquitecto + contador | GAN-11 | GP-17 a GP-20 |
| **GAN-E5** | Ovejas y cabras: habilitar `ovino` y `caprino` (catálogo, `check` de pares, semilla de razas), parámetros, `esquilas` (+ por animal), ordeño de cabras, permisos `produccion.*` | backend | GAN-E0d, GAN-8 | — |
| GAN-E5c | Selector de especie en el Hato y la Manga; Esquila; Ordeño por especie | frontend | GAN-E5 | — |
| **GAN-E6** | Caballos, burros y mulas: habilitar, `check` de arete/nombre, `medio_de_identificacion`, `cuidados_de_cascos`, cruce `mular`, `usaTablasDe` + `activos-fijos` y la llave `activo_fijo_id` | backend | GAN-E0d, GAN-9 | GP-17 |
| GAN-E6c | Herraje, Pendientes «Herraje vencido», liga con Activos fijos | frontend | GAN-E6 | — |
| **GAN-E1** | Núcleo de lotes: `instalaciones`, columnas de `lotes`, `existencias_de_lote`, `movimientos_de_lote`, bajas con `lote_id`, compras/ventas/traslados de cabezas, identificar, reclasificar lote, conteo por lote, fuente de lotes en `CabezasDelHato`; `RESTRICCIONES_DE_GANADERIA` ampliadas; prueba de saldo nunca negativo con dos transacciones a la vez y de aislamiento por finca. Pendiente de GAN-12d (revisión del arquitecto de datos, observación baja): la coherencia entre `conteos.alcance` y `parcela_id` la vigila solo el dominio; si este paso o una importación escribe líneas por otro camino, reforzarla en la base | backend | GAN-E0d, GAN-12 | GP-19 |
| GAN-E1c | Instalaciones (catálogo), Ficha del lote, Mover cabezas, inventario inicial de lotes por Excel | frontend | GAN-E1 | — |
| **GAN-E2** | `registros_diarios_de_lote`, `aplicaciones_de_lote`, `retiros_por_especie`, `retiro_de_huevos_hasta`, umbral de mortalidad, `conversion-alimenticia.ts` | backend | GAN-E1, GAN-10 | GP-18 |
| GAN-E2c | Registro diario, sanidad por lote | frontend | GAN-E2 | — |
| **GAN-E3** | Cerdos: habilitar `porcino`, partos con camada a lote, `destetes_de_camada`, indicadores de cerdas, `registro_de_granja` | backend | GAN-E2 | — |
| GAN-E3c | Camada, destete de camada, Productividad de cerdas | frontend | GAN-E3 | — |
| **GAN-E4** | Aves: habilitar `ave`, finalidades `engorde`/`levante`/`postura`, cierre de lote de engorde con IEP, `producciones_de_huevo`, `entregas_de_huevo`, cartones | backend | GAN-E2 | GP-20 |
| GAN-E4c | Huevos del día, Ficha del lote de aves, reportes de engorde y postura | frontend | GAN-E4 | — |
| **GAN-E7** | Reportes de §22.8 (consultas, exportar, límites de solicitudes) | backend | GAN-E3, GAN-E4, GAN-E5, GAN-E6 | — |
| GAN-E7c | Pantallas de reportes | frontend | GAN-E7 | — |
| GAN-EQA | Punta a punta en el celular: galpón de 5,000 pollitos con registro diario 6 semanas, vacuna en agua y venta bloqueada por retiro; cerda con camada de 12, destete de 11 y uno a mortalidad; cabras con ordeño; caballo con herraje; conteo por lote con faltante; usuario de una sola finca | pruebas-qa | todo lo anterior | — |
| **ALTA-GANADO** (hecho, 2026-12-27) | Textos y reglas para cargar el hato y para el uso diario de la primera finca (detalle al final del documento) | backend y frontend | GAN-LABOR | Visto bueno del agrónomo a la ayuda de «En una siembra» |

Orden recomendado (GP-17): **primero GAN-E5 y GAN-E6** (especies por animal: casi todo ya existe, son pasos pequeños) y
después el núcleo de lotes con cerdos y aves (GAN-E1 a GAN-E4), que es el trabajo grande. GA-2 (GAV) puede ir antes, en
medio o después: los eventos ya traen especie y cabezas.

### 22.10 Contable y fiscal por especie (**todo a validar por el contador** en GAN-E0d)

Ganadería sigue sin calcular impuestos (§0). Lo que sigue cambia **GA-2** (valoración) y algunos avisos; no cambia las
tablas de la fase 1.

| # | Punto | Propuesta del arquitecto |
|---|---|---|
| V-E1 | **Activos biológicos por lote** | NIIF Pymes 34 permite reconocer y medir **grupos** de animales; el lote (con su saldo por categoría) es la unidad de costo de cerdos de engorde y aves. El informe de inventarios a la SAT al 30-06 y 31-12 se da en cabezas por categoría y lote (¿basta así para aves y cerdos?) |
| V-E2 | **Pollos de engorde (corta vida)** | Activo biológico consumible **corriente** al costo acumulado del lote (pollito, alimento, vacunas, mano de obra, gas, cama), sin depreciación; al vender el lote, costo de ventas. Un lote que empieza y termina entre dos fechas de informe no aparece en ninguna existencia: ¿está bien? |
| V-E3 | **Gallinas de postura** | Activo biológico **productor**: el costo de la pollita y del levante se acumula hasta el inicio de la postura y se deprecia durante el ciclo (≈ 60 semanas) hasta el valor de la gallina de descarte. ¿Método (línea recta o por huevos producidos)? |
| V-E4 | **Huevos, leche (de vaca, búfala y cabra) y lana** | Producto agrícola **en el punto de cosecha** (NIIF Pymes 34): pasa a inventario (Sección 13) al costo o a valor razonable menos costos de venta; Ganadería solo da cantidades por destino. Huevos rotos y descartados: merma normal. ¿El consumo interno de huevos en régimen general es retiro gravado como la leche (Ley del IVA art. 3 num. 6)? |
| V-E5 | **Cerdos** | Cerdas y verracos, productores; lechones, precebo y engorde, consumibles. ¿Los nacidos muertos y momificados quedan fuera del hato (como el aborto, V-5)? |
| V-E6 | **Caballos, burros y mulas de trabajo** | Propiedad, planta y equipo (Sección 17), no activo biológico; en Activos fijos como «semoviente de trabajo» con depreciación fiscal (Decreto 10-2012, porcentaje de semovientes del art. 28, **por confirmar**); fuera de las existencias de ganado. ¿Y el potro que se cría para trabajo, antes de empezar a trabajar? |
| V-E7 | **Régimen pecuario y ventas** | ¿El régimen pecuario (GP-10) alcanza a la avicultura y la porcicultura, o solo al ganado mayor? ¿Hay tratamiento propio del IVA para huevos, aves o cerdos vivos? (Ganadería solo avisaría; lo aplican Ventas y cobros y Libro de compras) |
| V-E8 | **Registros sanitarios** | Registro de granjas avícolas y porcinas ante el MAGA, guía de movilización de cerdos y aves, programas oficiales (peste porcina clásica, Newcastle, influenza aviar): nombre exacto del registro para `registro_de_granja` y si la guía es la misma de §5.9 |
| V-E9 | **Sacrificio sanitario de aves o cerdos** | La orden del MAGA (`orden_o_acta_del_maga`) como soporte suficiente de una baja masiva por lote (§3.9), con su posible indemnización en el detalle |
| V-E10 | **Mortalidad normal sin acta** | La mortalidad diaria normal de aves y lechones se absorbe en el costo del lote (no es pérdida separada ni pide acta notarial); solo la que pasa el umbral es baja con soporte. ¿Es deducible así para el ISR y no causa IVA por faltante (art. 3 num. 7)? |

### 22.11 Preguntas para el usuario

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| GP-17 | ¿En qué orden entran las especies de la fase 2, y sumamos **burros**? | a) Ovejas y cabras, y caballos, mulas y burros primero (por animal, pasos pequeños); después cerdos y aves (necesitan el núcleo de lotes); b) cerdos y aves primero; c) según el primer cliente que lo pida | **a**, con burros incluidos: el garañón es el padre de la mula y el burro de carga es común en las fincas; agregarlo cuesta una entrada del catálogo |
| GP-18 | ¿Cómo se registra la **mortalidad diaria** de aves y lechones? | a) En el registro diario, sin soporte, solo con el reporte contra la curva esperada; b) cada muerte como una baja con causa y soporte, como un bovino; c) a, pero si la mortalidad del día pasa un umbral configurable exige una baja con causa y soporte | **c**: la mortalidad normal de una granja es diaria y en cientos (b no es práctico), y el umbral frena el fraude de esconder ventas como muertes (sujeto a V-E10) |
| GP-19 | ¿Dónde viven los **galpones y corrales**? | a) Catálogo propio «Instalaciones» en Ganadería (código, tipo, capacidad, m²); b) como parcelas de Parcelas con un uso «instalación» | **a**: un galpón no es un terreno con usos y contratos; Parcelas queda para potreros y siembras, y la densidad (cabezas/m²) es un dato ganadero |
| GP-20 | ¿Qué se hace con los **huevos** después de recogerlos? | a) Ganadería registra la producción diaria, los destinos y las entregas por comprador (como la leche), y la venta se factura en Ventas y cobros; b) a, más clasificación por tamaño y entrada a Inventarios como producto terminado (cartones) para vender desde la bodega | **a** en GAN-E4; **b** como paso posterior si un cliente vende por tamaño desde bodega (pide una adenda de Inventarios) |

### 22.12 Respuestas del usuario (2026-12-02)

- **GP-17 = a:** primero ovejas y cabras, y caballos, mulas y **burros** (se confirman los burros); después el núcleo de lotes con
  cerdos y aves.
- **GP-18 = c:** mortalidad diaria de aves y lechones en el registro diario; si pasa el umbral configurable del día, se exige una
  baja con causa y soporte (sujeto a V-E10 del contador).
- **GP-19 = a:** catálogo propio «Instalaciones» (galpones y corrales) en Ganadería, dentro de una finca de Parcelas.
- **GP-20 = a:** huevos como la leche (producción diaria, destinos y entregas por comprador; factura en Ventas y cobros). La
  clasificación por tamaño y la entrada a bodega, después, si un cliente la pide.

## INV-GA hecho (2026-12-14, migración `inventarios/0028_inv_ga_salida_para_otro_modulo`)

Lo que quedó en Inventarios para que GAN-10 descargue medicinas y alimento:

- **Orden `inventarios.registrar_salida_para_otro_modulo`**: `origen` (`modulo` y `documentoId`), `bodegaId`, `fecha`, `observaciones`,
  `conceptoDeGastoId`, `localidadId`, `departamentoId` y `renglones`. Responde igual que la salida por venta (documento, número, costo
  y costo por línea). Corre en la transacción de quien la pide, con su operador y sin permiso propio; la ruta de Ganadería exige el suyo.
  Es una `salida_por_consumo` con destino `otro_modulo`, al costo del método, que publica `inventarios.salida_registrada`
  **dentro de la transacción** (CT-0a3) con `moduloDeDestino` y `referenciaDeDestino`.
- **Decisión 1: sin columnas nuevas.** `modulo_de_destino` y `referencia_de_destino` del diseño son `modulo_de_origen` y
  `documento_de_origen_id` del documento (en la orden, `origen.modulo` y `origen.documentoId`): así la idempotencia (único parcial de
  VCJ-3 por empresa, clase, módulo y documento, solo vigentes) y la regla «un documento con origen solo se anula desde él» valen sin
  tocar nada. La migración solo cambia tres `check` de `documentos`: `destino` admite `otro_modulo`; `origen_segun_clase` exige
  origen en las clases con origen **o** en una salida por consumo con destino `otro_modulo`; `concepto_segun_destino` deja el
  concepto opcional en ese destino.
- **Decisión 2: el concepto de gasto es opcional.** En GA-1 Ganadería lo envía y Contabilidad lleva la salida a gasto (V-6); sin él,
  la salida no va a gasto y el módulo la capitaliza (GA-2), sin cambiar el contrato. Si se envía, debe existir (`no_encontrado`).
- **Anular:** `inventarios.anular_documento_de_origen` admite la clase `salida_por_consumo`. La ruta de Inventarios la rechaza
  (`documento_de_otro_modulo`, 422). La anulación deja su auditoría en `inventarios.salidas` y publica `documento_anulado`.
- **`otro_modulo` no se ofrece a mano:** `DESTINOS_DE_SALIDA` (los de la ventana y la API) no lo trae; `DESTINOS_GUARDADOS` sí. La salida
  manual con ese destino se rechaza con 400. Un `error_de_registro` de un ajuste tampoco corrige una salida de otro módulo
  (`error_de_registro_de_otro_modulo`): se anula desde su origen.
- **Código:** `dominio/salida-para-otro-modulo.ts`, `aplicacion/casos-uso/otros-modulos/registrar-salida-para-otro-modulo.ts` (sobre
  `RegistroConOrigen`, que ganó los ganchos `revisarOrden` y `eventosDelDocumento`) y `composicion/otros-modulos.ts`. Los contratos de
  órdenes pasaron a `core/contratos/inventarios-ordenes.contratos.ts` (se re-exportan desde `inventarios.contratos.ts`) por el tope de
  200 líneas.
- **Pendiente:** (1) la adenda en `diseno-inventarios.md` §3.7 y §9 que GAN-0d anunciaba no estaba escrita: se agregó en este paso.
  (2) El cliente de Inventarios ya conoce el destino `otro_modulo` (etiqueta «Otro módulo (lo ordena su módulo)»), no ofrece «Anular»
  en la ficha de un documento con `moduloDeOrigen` y no lista esas salidas entre las corregibles de un ajuste; si GAN-10c quiere
  mostrar la referencia (el lote o la aplicación), el DTO ya trae `moduloDeOrigen` y `documentoDeOrigenId`. (3) Contabilidad todavía no escucha
  `salida_registrada` con ese destino: lo hará con su rol de enlace en GA-2. (4) GAN-10 debe tomar el concepto de gasto del
  producto sanitario o del alimento y enviar como `origen.documentoId` el id de la aplicación o del suministro.

## GAN-10 hecho (2026-12-14, migración `ganaderia/0015_gan10_suministros`)

Descarga de medicinas y alimento desde Inventarios:

- **Aplicación con descarga.** La solicitud de `POST /ganaderia/aplicaciones` (y cada fila de la serie) admite `descarga`
  (`bodegaId`, `cantidad` en la unidad base del artículo y `conceptoDeGastoId` opcional). Si viene, el producto debe estar ligado
  a un artículo (`producto_sanitario_sin_articulo`, 422): se registra la aplicación, se ordena la salida
  `inventarios.registrar_salida_para_otro_modulo` con `origen = { modulo: 'ganaderia', documentoId: id de la aplicación }` y la
  finca del animal, y se guarda `documento_de_inventario_id`, todo en la misma transacción (si Inventarios rechaza, por ejemplo
  `existencia_negativa`, no queda nada; con Inventarios apagado en la cuenta, el mediador responde que el módulo no está
  disponible). **Anular** una aplicación con descarga anula también su salida (`anular_documento_de_origen`, clase
  `salida_por_consumo`) en la misma transacción. Reintentar con la misma clave de captura no descarga dos veces.
- **Suministros de alimento** (`ganaderia.suministros`, migración `0015`): lote, fecha, artículo (llave compuesta a
  `inventarios.articulos`), bodega (sin llave: la valida Inventarios), `cantidad numeric(14,3)`, `kilos numeric(12,2)` nulo
  (§22.4), observaciones, `documento_de_inventario_id` (obligatorio: un suministro siempre descarga) y anulación completa.
  RLS por empresa y por la finca del lote (política de padre). Privilegios: sin `delete` y solo las columnas de la anulación.
  Rutas: `POST /ganaderia/lotes/:loteId/suministros`, `GET /ganaderia/suministros` (filtros `loteId`, `articuloId`, `desde`,
  `hasta`), `GET /ganaderia/suministros/:id` y `POST /ganaderia/suministros/:id/anulacion`. Permisos
  `ganaderia.suministros.ver`, `.crear` y `.anular` (no hay `.eliminar`: nunca se borra, se anula con auditoría
  `ganaderia.suministros`). Reglas: lote abierto, fecha no futura ni anterior al inicio del lote, cantidad y kilos positivos.
- **Decisiones.** (1) `ganaderia.aplicaciones` suma `documento_de_inventario_id` a las columnas actualizables (se escribe tras
  descargar). (2) El concepto de gasto llega en la solicitud y es
  opcional; si falta, Inventarios usa el que propone el artículo (`inventarios.articulos.concepto_de_gasto_id`, INV-A10) y, si
  el artículo tampoco lo tiene, rechaza la descarga (`documento_invalido`): la orden de Ganadería envía
  `exigirConceptoDeGasto` porque en GA-1 la salida va a gasto y GA-2 (capitalizar al costo acumulado) aún no existe. (3) La cantidad descargada no se guarda en la aplicación (vive en el documento de
  Inventarios); el suministro sí la guarda. (4) Un producto ligado a un artículo no descarga solo: la descarga es una decisión
  de quien aplica. (5) Ni la aplicación ni el suministro revisan el cierre de Ganadería (no cambian existencias de animales).
- **Pendiente.** (1) Unidad distinta de la base en la descarga (`unidadId` del renglón de la orden): hoy solo la unidad base.
  (2) Al llegar GA-2, quitar `exigirConceptoDeGasto` para lo que se capitaliza. (3) GAN-10c (cliente): bodega y cantidad en la
  aplicación, Suministro de alimento, y mostrar la referencia de la salida. (4) Excel de suministros: no se hizo. (5) Un
  suministro no se corrige: se anula y se vuelve a registrar. (6) La conversión alimenticia (fase 2) leerá `suministros.kilos`.

## GAN-10c hecho (2026-12-14, cliente)

- **Aplicación con descuento.** En la ventana de aplicar de la ficha del animal y en la Manga de sanidad, si el producto está
  ligado a un artículo y el usuario puede ver bodegas, aparece «Descontar de Inventarios (opcional)»: bodega y cantidad por
  animal (en la unidad base del artículo; si puede ver existencias, dice cuánto hay en la bodega y la unidad). Sin bodega solo
  se anota. Bodega y cantidad van juntas (error por campo). «Aplicar a todo el lote» suma al resumen de confirmación
  «Se descontarán N unidad de la bodega X de Inventarios» (cantidad por animal x animales a aplicar). Al cambiar de producto
  se conserva la bodega y se pide la cantidad de nuevo; con un producto sin artículo se limpia.
- **Suministro de alimento.** Pantalla `Alimento` (`/ganaderia/alimento`, Operación, sin Excel, permiso `ganaderia.suministros.ver`):
  lista con filtro por lote (acepta `?loteId=`), tarjetas con fecha, cantidad, kilos y bodega, y anulación con motivo que
  explica que lo descontado vuelve a la bodega. «Dar alimento» (`.crear`): lote abierto, fecha, bodega, alimento elegido de lo que
  hay en esa bodega (artículo y lote de inventario), cantidad, kilos totales opcionales y observaciones; antes de guardar muestra
  una frase con qué se da, a qué lote y de qué bodega sale. La ficha del lote tiene el botón «Alimento del lote».
- **Servidor (cambio mínimo).** `GET /ganaderia/catalogos` devuelve `articuloId` en cada producto sanitario, para saber en el
  cliente si ofrecer el descuento sin adivinar reglas.
- **Decisiones.** (1) Las bodegas y existencias se leen de `/inventarios/bodegas` y `/inventarios/existencias` (como Cultivos),
  con sus permisos: sin ellos no se ofrece el descuento y la ventana de alimento explica qué permiso falta. (2) El concepto
  de gasto no se pide en pantalla: lo propone el artículo y, si no lo tiene, el servidor rechaza con su mensaje. (3) Un
  suministro no se corrige: se anula y se vuelve a registrar (se dice en la ventana de anular).
- **Pendiente.** (1) Un catálogo de bodegas y existencias propio de Ganadería (como `GET /ganaderia/catalogos`) para quien no
  tiene permisos de Inventarios. (2) Mostrar en la sanidad del animal y en la lista de la manga la bodega y la cantidad
  descontadas (hoy solo se sabe que hubo descarga). (3) Elegir el concepto de gasto en pantalla si GA-2 lo exige. (4) Pruebas
  de componentes y de navegador de las pantallas nuevas (solo hay pruebas de la lógica pura).

### GAN-10c, corrección de la revisión (2026-12-14)

El descuento de Inventarios al aplicar ya maneja artículos con lotes: si el artículo tiene lotes en la bodega elegida, aparece «Lote de inventario» (obligatorio, con lo que hay en cada uno), se manda `loteId` y «hay N» cuenta solo el lote elegido. El aviso de confirmación nombra el lote.

## GAN-12 hecho (2026-12-14, migración `ganaderia/0019_gan12_conteos`)

Conteo físico (§3.12, §5.22, §22.4), servidor:

- **Tablas.** `conteos` (finca, fecha, responsable, `jornada_id`, `estado` abierto/cerrado/anulado, `cerrado_en` y la anulación
  completa; RLS por empresa y por la finca), `lineas_de_conteo` (`conteo_id` con cascade, `localidad_id`, `parcela_id`,
  `especie`, `lote_id` nulo con llave compuesta, `categoria`, `propiedad`, `cabezas_contadas`, `cabezas_en_sistema`; único
  `(conteo_id, especie, parcela_id, lote_id, categoria, propiedad)` con `nulls not distinct`; el par especie-categoría es un
  `check` generado del catálogo; RLS por empresa y por el conteo padre) y `animales_contados` (único `(conteo_id, animal_id)`;
  mismo RLS). Privilegios: `conteos` sin `delete` y solo actualiza `cerrado_en`, las columnas de la anulación y, desde GAN-12d, `alcance`; las líneas y los
  animales vistos se reemplazan mientras el conteo está abierto (lo vigila el dominio), sin restricción.
- **Rutas** (`/ganaderia/conteos`): `GET` (filtros finca, estado, fechas), `GET /:id` (con líneas, foto y diferencia),
  `POST` abrir, `PUT /:id/lineas` y `PUT /:id/animales` (reemplazan todo lo contado), `POST /:id/cierre`, `GET /:id/faltantes`,
  `POST /:id/faltantes` (confirma un faltante como baja) y `POST /:id/anulacion`. Permisos `ganaderia.conteos.ver`, `.crear`
  (abrir, contar, cerrar y confirmar faltante) y `.anular`; el faltante pide además `ganaderia.bajas.crear`.
- **Errores nuevos:** `conteo_invalido` (400), `conteo_cerrado`, `conteo_sin_cerrar`, `faltante_no_corresponde` y
  `jornada_con_conteos` (422).
- **Puerto `CabezasDelHato`** (`deLaFinca`, `animalesDeLaFinca`; implementación `cabezas-del-hato.drizzle.ts`): la foto del
  sistema sale de `animales` y sus historiales a la fecha del conteo. GAN-11 lo reutiliza y en GAN-E1 se le suma la fuente de
  lotes sin tocar a quien lo usa.
- **Decisiones.**
  1. *Un animal estaba en el hato un día* si ya tenía alta y su baja vigente, si la tiene, es **posterior** a ese día
     (una baja del mismo día ya no cuenta; el conteo es al final del día).
  2. *Finca o potrero, no mezclados:* una línea sin potrero cuenta la finca entera, y con potreros cada línea se compara con
     el suyo, así que un conteo es todo por finca o todo por potrero (`conteo_invalido` si se mezclan). **Corrección de la revisión:** al cerrar, los cortes del
     hato que nadie contó entran como líneas con 0 contadas y su foto (en un conteo por finca, todos los de la finca; por
     potrero, los de los potreros contados), así el conteo cerrado cuadra todo el hato de su alcance y la diferencia total es
     la del auditor, con la foto fijada al cierre y no recalculada al consultar el reporte de GAN-11.
  3. *Faltantes por arete:* solo hay lista de faltantes si se vio al menos un animal (`PUT /animales`); son los animales del
     hato ese día que no se vieron. Confirmar un faltante exige el conteo cerrado y llama a `RegistrarBaja` (extravío o robo)
     con la **fecha del conteo** y, si no se da, el detalle «Faltante en el conteo del <fecha>»; con la baja hecha el animal sale
     de la lista. Los sobrantes no se dan de alta solos: se registran como alta.
  4. *Cierre de Ganadería:* cerrar y anular un conteo **cerrado** exigen que su fecha esté fuera del cierre (§3.11); abrir,
     contar y anular uno abierto, no.
  5. *Jornada:* el conteo puede ligarse a una jornada de actividad `conteo` o `mixta` de su finca. Un conteo no se elimina, así
     que una jornada con conteos no se elimina (`jornada_con_conteos`); se anulan los conteos y la jornada se queda.
  6. *Un animal visto en un conteo ya tiene historia:* no se elimina (`animal_con_historia`), igual que con una aplicación o un
     control lechero.
  7. *Fase 1:* `lote_id` de las líneas es siempre nulo y la solicitud no lo acepta; las especies de las líneas deben estar
     habilitadas (`especie_no_habilitada`). Anular un conteo deja auditoría `anular` (`ganaderia.conteos`) con el conteo y sus
     líneas; el recurso no se agregó a los permanentes (no figura en §11.2).
  8. *Concurrencia y la Manga (revisión de GAN-12):* todo caso de uso que cambia un conteo (contar, animales, cerrar, anular,
     faltante) lo lee con `buscarParaActualizar` (`for update`): cerrar y contar, o cerrar y anular, se turnan y el segundo ve el
     estado nuevo. Para la Manga, `PUT /:id/animales/:animalId` anota un animal visto y `DELETE` lo quita; ambos son
     idempotentes (repetir no cambia nada, el único `(conteo_id, animal_id)` con `on conflict do nothing`) y validan un solo
     animal por toque. `PUT /:id/animales` sigue para cargar la lista entera. Solo con el conteo abierto, permiso `.crear`.
     No se agregó `clave_de_captura` a `animales_contados`: la propia clave natural del animal ya hace idempotente el toque.
  9. *La foto no depende de quién cierra (revisión de GAN-12, migración `0020`):* se calcula con la función `security
     definer` `ganaderia.animales_del_hato(finca, fecha)` (empresa de `app.empresa_id`, sin permiso para `public`), no con la
     RLS de `animales`, que limita por la finca donde está el animal **hoy**: un encargado de la finca A no veía los animales
     trasladados de A a B después de la fecha del conteo y mostraba un sobrante falso. La función no revisa que se vea la
     finca: quien la usa (`CabezasDelHato`) lo hace después de leer el conteo o la finca con su RLS (GAN-11 debe exigir la
     finca visible antes de llamarla). Elegida la opción de la función y no la de rechazar el cierre pasado, por ser más simple
     y dar la misma cifra a todos. Decisiones tomadas por quien programó, sin consulta al contador ni al representante; queda
     para su revisión.
- **Pendiente.** (1) GAN-12c: pantalla Conteo y Manga de conteo (por arete). GAN-12c usa las rutas animal por animal. (2) El reporte «Conteo contra el sistema» (§13) y
  su exportación llegan con GAN-11. (3) Excel de conteos: no se hizo. (4) Los sobrantes (alta `otra` o `recibido_de_tercero`)
  se registran a mano. (5) Contar por lote (fase 2, GAN-E1) usará `lote_id` y la fuente de lotes de `CabezasDelHato`.
  (6) Un conteo abierto no se edita (fecha, finca, responsable): se anula y se abre otro.

### GAN-12c, corrección de la revisión (2026-12-14)

En un conteo por potrero, la lista de faltantes y la confirmación del faltante como baja se limitan a los animales de los potreros contados (`faltantesDelConteo` filtra por `parcelaId`), igual que la foto del sistema. Un conteo de toda la finca (alguna línea sin potrero) sigue cubriendo la finca entera.

## GAN-12c hecho (2026-12-14, cliente)

- **Pantallas (Operación, sin Excel).** `Conteo` (`/ganaderia/conteos`, permiso `.ver`): lista con filtros (finca, estado, fechas), «Abrir un
  conteo» en ventana (finca, fecha de hoy, responsable = el usuario, observaciones; con una sola finca queda elegida) que lleva
  directo a la ficha. Ficha (`/ganaderia/conteos/:id`): con el conteo **abierto**, lo contado por corte en filas (potrero si se cuenta
  por potrero, especie si hay más de una habilitada, categoría, de quién es, cabezas), con «Contar por potrero», total y «Guardar lo
  contado»; con el conteo **cerrado**, cada corte con lo contado, lo del sistema y la diferencia (faltan/sobran primero) y una
  frase de resumen; los **animales que no se vieron** con «Dar de baja» (extravío o robo, con la fecha del conteo; pide
  `ganaderia.bajas.crear`). Cada fila de corte es una tarjeta, sin desplazamiento horizontal en el celular.
- **Manga de conteo** (`/ganaderia/conteos/:id/manga`, `.crear`): se escribe el arete o DIIO y Intro. Solo un arete exacto cuenta solo;
  con parecidos se toca el correcto (en un conteo no se adivina). Busca solo en el hato de la finca del conteo. Cada toque va al
  servidor (`PUT /:id/animales/:animalId`, idempotente); «Deshacer» lo quita. Repetir un arete avisa «ya estaba contado».
  «Terminar la manga» arma las cuentas por categoría con lo visto (con «Separar por potrero» opcional) y las guarda; así el
  conteo ya se puede cerrar y los animales no vistos salen como faltantes.
- **Cerrar** pide confirmar con un resumen («N cabezas en M cortes… ya no se podrá cambiar, solo anular… no da de alta ni de baja por
  sí solo») y queda deshabilitado, con la instrucción, mientras haya cambios sin guardar o no haya nada contado. **Anular** pide el
  motivo (ventana común de anulación) y avisa que las bajas por faltantes no se deshacen solas.
- **Decisiones de interfaz.** (1) Los errores de las filas solo se ven después de intentar guardar. (2) Un mismo corte en dos filas se
  avisa en pantalla antes de que el servidor lo rechace. (3) Acciones por permiso (`v-permiso`) y por estado del conteo; las reglas de
  fondo (cierre de Ganadería, fecha futura) las dice el servidor. (4) Sin lógica de negocio en el cliente: la diferencia, la foto y los
  faltantes vienen del servidor. (5) Lógica pura con pruebas: `edicion-de-conteo`, `edicion-de-lineas`, `edicion-de-faltante`,
  `manga-de-conteo`, `textos-de-conteos`.
- **Pendiente.** (1) Resuelto en la corrección de la segunda revisión (abajo). (2) El conteo no se liga a una jornada de actividad
  `conteo` desde la pantalla (`jornadaId` va nulo). (3) Los sobrantes (animal que no está en el sistema) se dan de alta a mano desde
  Hato; no hay botón desde el conteo. (4) Reporte «Conteo contra el sistema» y su impresión: GAN-11. (5) Pruebas de componentes y de
  navegador (solo hay pruebas de la lógica pura). (6) Contar por lote queda para GAN-E1. (7) El enlace al conteo desde Pendientes («conteo
  abierto») no se agregó.

### GAN-12c, corrección de la segunda revisión (2026-12-15)

- **Vistos que sobreviven a una recarga.** Nueva ruta `GET /ganaderia/conteos/:id/animales` (permiso `.crear`, el mismo de la Manga) que
  devuelve los animales ya anotados con categoría, propiedad y potrero **de la fecha del conteo** (`animales_del_hato`) y los
  cortes del hato de la finca ese día **sin cantidades** (el conteo abierto sigue sin enseñar lo del sistema). La Manga los trae al
  abrir, así recargar, perder señal o volver de la ficha no obliga a escribir las cabezas a mano. Un animal visto que no estaba en el
  hato de la finca ese día (conteo con fecha pasada) no sale en la lista; si falta alguno, la Manga manda a la ficha como antes.
- **«Separar por potrero» ya no esconde potreros.** Cada potrero con hato en el sistema donde no se vio ningún animal entra al conteo
  con una línea en 0, así el cierre lo muestra como faltante. La pantalla lo avisa con los nombres y dice que el ganado sin potrero
  queda fuera de esa comparación. Pendiente: contar el ganado sin potrero en un conteo por potrero (hoy una línea sin potrero vuelve
  el conteo de toda la finca).

### GAN-12c, respuesta del representante del usuario (2026-12-15)

**Por qué se pregunta.** La segunda revisión encontró un error en `manga-de-conteo.ts`. Con «Separar por potrero», un animal visto que no tiene potrero crea una línea sin potrero junto a las que sí tienen. El servidor rechaza la mezcla (`conteo_invalido`), así que una finca con parte del ganado fuera de los potreros no puede guardar lo contado. Además, el diseño dejaba pendiente cómo se cuenta el ganado sin potrero en un conteo por potrero.

**Dictamen del experto-ganadero (resumen).** Correcto, con ajustes:
- En la finca, «sin potrero» es un lugar normal, no un error: terneros en la ternerera, vacas de ordeño en el establo, toros y animales enfermos en el corral, bestias de trabajo, ganado recién comprado.
- Quien cuenta por potrero quiere cuadrar el hato entero por lugar.
- La obligación oficial (SINAT-GT, AM 24-2014; SINART, AM 119-2026) se refiere al establecimiento, es decir a la finca, y no al potrero. El potrero es control interno.
- El defecto de fondo es que `parcela_id` nulo significa dos cosas: «toda la finca» y «ganado sin potrero».
- Recomienda: B (solo en el cliente) ya, para unir sin el error, y A (el alcance del conteo y el corte «Sin potrero» en el servidor) como paso propio. La C (apagar el interruptor) no la recomienda.
- Nada de esto cambia lo contable: la diferencia de la finca y las bajas por faltante siguen igual.

**Decisiones.**

1. **Ahora, la B en GAN-12c.**
   - Con «Separar por potrero», los animales vistos sin potrero no se mandan en las líneas.
   - La Manga avisa: «N animales vistos sin potrero no entran en este conteo», con sus aretes. Aclara que el ganado sin potrero que no se vio tampoco se revisa como faltante y ofrece «Contar por finca».
   - El interruptor arranca apagado (conteo por finca).
   - Se agrega a `manga-de-conteo.prueba.ts` una prueba con un animal visto sin potrero en el modo por potrero.

2. **Después, la A en un paso nuevo, GAN-12d** (servidor; el arquitecto-de-datos revisa la migración). Debe estar hecho antes de dar por terminado el conteo por potrero.
   - El conteo guarda su **alcance**: `finca` o `potrero`.
   - En un conteo por potrero, la línea con `parcela_id` nulo es un corte más, «Sin potrero». Se compara con el ganado de la finca que ese día no tenía potrero, y sus faltantes entran en la lista y se pueden dar de baja.
   - Al cerrar, ese corte entra con 0 si nadie lo contó.
   - Cambian `exigirLineasValidas`, la foto, `faltantesDelConteo` y el corte en 0 del cierre.
   - En los conteos ya guardados, el alcance se deduce de sus líneas. Los cerrados conservan la foto que fijaron al cerrar; no se recalcula nada ya cerrado.
   - El reporte «Conteo contra el sistema» de GAN-11 muestra el corte «Sin potrero».
   - Nueva configuración `ganaderia.conteos.alcance_predeterminado` (`finca` | `potrero`), por empresa, con `finca` por omisión.
   - Cuando llegue GAN-E1, el corte «Sin potrero» podrá abrirse por instalación.

3. **`ganaderia.ubicacion.potrero_obligatorio`** (sí/no), por empresa, con `no` por omisión. Se pide en el alta y en los traslados. Va en un paso aparte (GAN-12e) y no frena GAN-12c.
   - Ajuste al dictamen: los corrales y galpones **no** se registran como parcelas de uso «corral». El dueño ya decidió (GP-19 = a) que viven en el catálogo «Instalaciones» de Ganadería (GAN-E1). Con GAN-E1, la opción dice «potrero o instalación obligatorio».

4. **Origen de cada tanda en la Manga** («¿de qué potrero o instalación viene este grupo?»). Entra en la fase 2, junto con GAN-E1 y el conteo por lote. Es optativo.
   - Cada animal guarda dónde se vio. Si no coincide con el lugar que tiene en el sistema, sale como «visto en otro lugar» y se puede registrar el traslado ahí mismo.

5. **Fijo, sin configuración:**
   - El nombre del corte, «Sin potrero».
   - En un conteo por potrero, los faltantes sin potrero sí entran en la lista (desde GAN-12d). Encontrar faltantes es la razón del conteo.

**Por qué.** Seguí la recomendación del especialista, con sus argumentos. No se frena un paso porque todavía no hay clientes. Lo correcto llega en un paso propio con revisión de la migración y sin tocar conteos cerrados. El valor por omisión es lo más común (contar por finca), y la empresa que rota potreros puede configurar otra cosa. Se respeta lo que el dueño ya decidió sobre corrales e instalaciones (GP-19 = a). No se escala nada al dueño: no hay dinero, no hay riesgo legal, no hay nada irreversible y no se cambia ninguna decisión suya.

**Hecho en GAN-12c (2026-12-15).** `lineasDeLosVistos` deja fuera a los vistos sin potrero en el modo por potrero; `CuentasDeLaManga` los avisa con sus aretes y ofrece «Contar por finca» (si no queda ninguna línea, no deja guardar). Prueba nueva en `manga-de-conteo.prueba.ts`. Pendientes: GAN-12d, GAN-12e y el origen de la tanda (fase 2).

## GAN-9c hecho (2026-12-14, cliente)

- **Pantallas (Operación, sin Excel).** `Compras`, `Ventas` y `Bajas` (`/ganaderia/compras`, `/ventas`, `/bajas`): lista con
  filtros (finca, estado, fechas; abren con las vigentes), formulario en página y ficha. Las ventas aceptan `?sinDocumento=1` y
  las bajas `?sinSoporte=1`. La ficha del animal en hato tiene «Vender» y «Dar de baja» (llevan `?animalId=`).
- **Compra.** Datos, vendedor (tercero o nombre), peso y precio (con IVA obligatorio si hay precio), y las filas de animales
  (se agregan de a varias por sexo, hasta 1,000; aretes repetidos se avisan en pantalla). Antes de guardar, un resumen. Los avisos
  fiscales que devuelve el servidor se muestran en una ventana que hay que cerrar. La factura del Libro de compras se liga desde
  la ficha (`FacturasDeLaCompra`).
- **Venta.** Se marcan animales (de una sola finca), comprador, guía, peso y precio informativos. Si el servidor responde
  `animal_en_retiro` y el usuario tiene `ganaderia.retiros.forzar`, se explica y se pide el motivo (10 a 300 letras); sin el
  permiso solo se explica. La ficha destaca el documento: ligar (Libro de ventas o Ventas y cobros), ir a él o desligar.
- **Baja.** Tipo, causa (muerte), detalle (según el tipo), peso en la unidad de la empresa y el mismo forzado del retiro. En la
  ficha, la ayuda dice qué papel conviene agregar según el soporte que calcula el servidor.
- **Papeles de respaldo.** Se agregan y se quitan (con confirmación) desde la ficha de las tres; sin archivos (GAN-ARc).
- **Pendientes del hato.** Dos tarjetas nuevas: ventas sin documento (rojo si pasó el plazo, «Ligar documento» en la fila) y
  bajas sin soporte («Agregar papel» en la fila).
- **Servidor (cambios mínimos).** `GET /ganaderia/compras/lineas-del-libro` (permiso `compras.editar`): las líneas vigentes
  del Libro de compras que aún no están ligadas, para poder ligarlas (la API del libro no daba el id de la línea). Y los
  catálogos (`/ganaderia/catalogos`) llegan también a quien solo tiene permisos de compras, ventas o bajas.
- **Decisiones.** (1) Todo texto de confirmación dice qué pasará (alta de animales, salida del hato, qué vuelve al anular).
  (2) Nada de reglas de negocio en el cliente: el estado del documento, el soporte y el plazo vienen del servidor. (3) El peso
  se escribe en la unidad de la empresa y viaja en kilos.
- **Revisión de Opus (2026-12-14).** (a) El filtro de líneas del libro ahora es `terceroId` (el tercero de la compra,
  `compras.proveedor_id`): el servidor lo traduce al papel de proveedor (`terceros.proveedores.tercero_id`) porque
  `documentos.proveedor_id` guarda el papel, no el tercero; antes el interruptor «Solo facturas del vendedor» nunca
  encontraba nada. (b) `GET /ganaderia/compras/lineas-del-libro` exige `ganaderia.compras.editar`, `ganaderia.compras.ver`
  y `libro-de-compras.documentos.ver` (con el módulo activo): muestra proveedor y total de cualquier factura. Decisión
  tomada aquí por ser una cuestión de seguridad de la propia ruta; `seguridad` puede objetarla. (c) Pendientes agrega la
  tarjeta «Cierre de Ganadería» (`ganaderia.periodos.ver`): sugiere cerrar hasta el último 30-06 o 31-12 ya pasado si es
  posterior al cierre vigente (`cierre-sugerido.ts`), con el botón «Cerrar al …» (`periodos.cerrar`, con confirmación que
  explica el efecto). Es solo una sugerencia; el servidor decide si procede.
- **Corrección de la revisión (2026-12-14, segunda).** La ventana de ligar facturas ahora tiene «Emitidas desde / hasta»
  (el servidor ya aceptaba `desde`/`hasta`); abre con la fecha de la compra más y menos 30 días (`filtros-de-lineas-del-libro.ts`),
  se puede vaciar o cambiar, y al cambiar un filtro se vuelve a buscar y se sueltan las líneas marcadas que ya no aparecen.
  Falta la búsqueda por texto del proveedor: el servidor corta en las 100 más recientes; queda como pendiente de un paso
  futuro (**GAN-9d**, junto con el filtro de texto en el servidor; hecho 2026-12-22).
- **Pendiente.** (1) ~~Revisión de `seguridad` del endpoint de líneas del libro~~ (hecha la corrección arriba). (2) Una línea ligada por una compra de una finca que el operador no ve aparece como libre; el índice único lo
  rechaza al ligar. (3) Excel no aplica (Operación). (4) Ligar facturas en el mismo formulario de compra (hoy desde la ficha).
  (5) Compras de cientos de animales: el formulario es de filas, sin carga desde hoja. (6) GP-16 «Permuta» no se hizo.
  (7) Archivos de los papeles (GAN-ARc). (8) Pruebas de componentes y de navegador (solo hay pruebas de la lógica pura). (9) La pantalla de Administración «Cierre de Ganadería» (historial, reabrir con motivo, §12) no existe todavía: hoy solo se cierra desde Pendientes; pasa a **GAN-9d** (hecho 2026-12-22).

## GAN-9d hecho (2026-12-22, cliente; filtro de texto en el servidor)

- **Pantalla (Administración, sin Excel).** `Cierre de Ganadería` (`/ganaderia/cierre`, `ganaderia.periodos.ver`): la fecha
  vigente, el historial (cierre o reapertura, hasta cuándo quedó, cuándo se hizo y el motivo) y los botones «Cerrar»
  (`periodos.cerrar`) y «Reabrir» (`periodos.reabrir`, solo si hay algo cerrado). Pendientes enlaza al historial.
- **Decisiones.** (1) La ventana es la confirmación: dice qué va a pasar con la fecha escogida, antes del botón; no hay una
  segunda pregunta. (2) Al cerrar se propone el último 30-06 o 31-12 sin cerrar (la misma sugerencia de Pendientes) y el
  calendario no pasa de hoy; al reabrir la fecha empieza vacía y llega hasta el día antes del cierre vigente. (3) El
  cliente solo exige fecha y motivo de 10 a 300 letras; lo demás lo decide el servidor y sale como aviso. (4) El
  historial no lleva Excel: §14 no lo incluye. (5) El texto del efecto es uno solo para la pantalla y para Pendientes.
- **Facturas del libro (pendiente de GAN-9c).** `GET /ganaderia/compras/lineas-del-libro` acepta `texto` (parte del nombre
  del emisor, sin comodines; mismos permisos de antes). La ventana muestra el campo cuando no se limita al vendedor de la
  compra y busca 300 ms después de dejar de escribir; una respuesta atrasada no pisa a la última.
- **Pendiente.** (1) El historial no dice **quién** cerró o reabrió: la API solo da el id del usuario (`creadoPor`) y falta
  que devuelva el nombre (está en la auditoría). (2) La búsqueda por proveedor distingue tildes. (3) Sin pruebas de
  componentes ni de navegador (solo de la lógica pura y de la API). (4) Revisión de `seguridad` del filtro `texto`, junto
  con la del endpoint.

## GAN-AR hecho (2026-12-14, migración `ganaderia/0018_gan_ar_archivos`)

Archivos de Ganadería, todos por `DocumentosProtegidos` (revisión por contenido, qpdf para PDF, fotos a WebP sin EXIF ni GPS
con `OptimizadorSharp`, `limitarSubidas`, tope de tamaño y de páginas del core):

- **Fierros.** `ganaderia.fierros` suma `imagen_archivo_id` y `documento_archivo_id` (FK a `core.archivos`, únicos parciales).
  Los dos archivos son de `recurso_dueno = 'ganaderia.fierros'` y no salen por `/api/archivos`. Rutas
  `POST|GET|DELETE /ganaderia/fierros/:fierroId/imagen` y `.../documento`: subir y quitar con `ganaderia.fierros.editar`, abrir con
  `.ver`. Subir de nuevo reemplaza y borra el anterior (auditoría `adjuntar` con `habiaArchivo`); quitar borra el archivo y deja
  `quitar` en `ganaderia.fierros` con el fierro como estaba (`quitado: 'imagen' | 'documento'`); eliminar el fierro borra sus dos
  archivos en la misma transacción. El DTO del fierro devuelve `imagenArchivoId` y `documentoArchivoId`; el formulario y el Excel
  no los llevan (el esquema sigue siendo `strict`).
- **Documentos de respaldo.** `documentos_de_respaldo.archivo_id` ya existía; ahora es único parcial y es de
  `ganaderia.documentos`. Rutas bajo cada dueño (`bajas`, `compras`, `ventas`, `traslados`):
  `POST|GET /ganaderia/<dueño>/:id/documentos/:documentoId/archivo`. Se sube con el permiso de escritura del dueño y se abre con
  el `.ver` del dueño; el documento debe ser de ese dueño (si no, 404). La lectura corre dentro de la unidad de trabajo, así
  que la RLS (documento, baja, animal, finca) decide: con el permiso pero sin acceso a la finca del animal, es 404.
  Quitar el documento borra su archivo (auditoría `quitar` permanente, como antes). No hay ruta para quitar solo el archivo: se
  reemplaza o se quita el documento.
- **`enviar-documento.ts` (core).** `Content-Disposition` usa `filename="…"` tal cual si el nombre es seguro
  (`[A-Za-z0-9._-]`) y, si no, suma `filename*=UTF-8''…` (RFC 5987) con un respaldo ASCII; los nombres los arma el servidor, así
  que hoy siempre son seguros. Lo que no es PDF se sirve además con `Content-Security-Policy` más `sandbox` (se suma a la de
  helmet); `X-Content-Type-Options: nosniff` lo pone el servidor en todas las respuestas (hay pruebas). Prueba unitaria propia.
- **Pruebas.** Unitarias de los casos de uso de fierros y de documentos (dobles en memoria nuevos:
  `pruebas/dobles-de-documentos-de-respaldo.ts`) y de API: `ganaderia-archivos-de-fierros` y `ganaderia-archivos-de-documentos`
  (cabeceras, reemplazo, borrado, auditoría, texto rechazado, permisos, alcance por finca y otra cuenta).
- **Decisiones.** (1) La imagen del fierro va como documento (se vuelve WebP) y se sirve solo por la ruta del módulo, como
  pedía el diseño. (2) Los PDF no llevan `sandbox`: el visor del navegador no abre un PDF en un documento aislado, y qpdf ya les
  quita JavaScript, archivos incrustados y acciones; las fotos sí lo llevan. (3) Un fierro inactivo también recibe archivos.
  (4) Un documento de una baja anulada también recibe archivo (igual que ya podía agregarse documento).
- **Pendiente.** (1) GAN-ARc (cliente): subir y ver la imagen y el documento del fierro, y el archivo de cada documento de
  respaldo (mostrar `archivoId` en las listas, abrir por la ruta del dueño). (2) Revisión de `seguridad` del paso (marcada en
  la tabla). (3) La foto del animal (v2) y los documentos de otros recursos no se tocaron. (4) Prueba con una foto que traiga
  EXIF/GPS real (R-15) en la API de Ganadería: hoy la garantiza el optimizador del core, que tiene sus propias pruebas.

## GAN-ARc hecho (2026-12-26, cliente)

- **Fierros.** La tarjeta dice qué archivos tiene, muestra la marca en miniatura y «Archivos» abre una ventana con la imagen y
  el documento del registro: ver, subir o reemplazar, tomar foto y quitar (con confirmación).
- **Papeles de respaldo** (compra, venta, baja y traslado). Cada papel tiene «Ver el archivo», subir o reemplazar y tomar
  foto. Al agregar un papel se puede elegir o fotografiar su archivo en la misma ventana. Los traslados no mostraban sus
  papeles: ahora su tarjeta tiene «Papeles».
- **Decisiones.** (1) Se usan las piezas comunes (`BotonesDeDocumento`, `usarSubidaDeDocumento`); «Tomar foto» es propio de
  Ganadería y solo aparece en pantallas táctiles (`capture="environment"`). (2) La imagen del fierro solo admite fotos en
  pantalla. (3) En un registro anulado el archivo solo se ve, igual que los papeles (el servidor sí lo admite). (4) Ver pide
  el `.ver` del dueño; subir y quitar, su permiso de escritura. (5) Reemplazar no pide confirmación, como en los demás
  módulos. (6) Si falla la subida al agregar un papel, el papel queda guardado y el archivo se sube desde la lista. Sin
  cambios en el servidor.
- **Pendiente.** (1) Probar en un celular real (cámara y visor de PDF). (2) Reducir en el teléfono las fotos de más de 15 MB
  (hoy se avisa). (3) Siguen abiertos la revisión de `seguridad` y la prueba de EXIF de GAN-AR.

## GAN-11 hecho (2026-12-14, migraciones `ganaderia/0021_gan11_reportes`, `0022_gan11_revision_de_cierre` y `0023_gan11_correcciones_de_reportes`)

Reportes de §13, límites de §6.3, revisión del cierre de la carga (§8) y precios (§11.1), servidor:

- **Rutas** (`/ganaderia/reportes/<ruta>`, todas `GET` y cada una con `/exportar` a Excel): `movimiento-del-hato`,
  `existencias`, `kardex/:animalId`, `conteo-contra-el-sistema`, `mortalidad`, `carga-animal`, `ganado-ajeno`,
  `ganancia-de-peso`, `indicadores-reproductivos`, `guias-de-movilizacion`, `compras-y-ventas`, `bajas-con-soporte`,
  `retiros-vigentes` y `balance-de-leche` (reutiliza `ConsultarBalanceDeLeche`). Permisos `ganaderia.reportes.ver` y
  `ganaderia.reportes.exportar` (ver un reporte no da derecho a llevárselo en Excel). Los que reciben un período piden
  `desde` y `hasta` y aceptan hasta 366 días (`ReporteInvalido`, `reporte_invalido`); la finca y la especie son opcionales.
- **Cabezas.** `0021` agrega tres funciones `security definer` (empresa de `app.empresa_id`, `search_path` vacío, sin
  `execute` para `public`): `hato_en_fecha(fecha)`, `movimientos_del_hato(desde, hasta)` y `ganado_ajeno(desde, hasta)`. Un
  reporte histórico no puede depender del RLS por la finca actual del animal (un animal trasladado dejaría de verse en su
  finca de antes), así que las funciones leen todo y el servidor filtra por las fincas que el operador ve
  (`LocalidadesVisibles`); con alcance limitado el reporte lo dice (`soloFincasAsignadas`). Se leen por el puerto
  `CabezasDelHato` (extendido con `existenciasEn`, `cortesEn` y `movimientosEntre`).
- **Cuadre.** Inicial + movimientos = final por categoría y por finca. Un animal que cambia varias cosas el mismo día cuenta
  como una sola salida y una sola entrada, con prioridad traslado, luego propiedad, luego categoría; así la suma siempre
  cuadra. Las filas que no cuadran salen con `cuadra: false` para que se revise el dato. El traslado entre fincas se ve al
  elegir una finca y se anula entre todas.
- **Precios.** Los precios de compras y ventas los quita el servidor en el reporte de compras y ventas, en el kárdex y en
  el Excel a quien no tiene `ganaderia.compras.ver` o `ganaderia.ventas.ver` (la columna sale vacía). El kárdex pide además
  `ganaderia.animales.ver`.
- **Límites.** Las consultas pesadas (movimiento del hato, existencias, kárdex y conteo) 30 por minuto por usuario y todas las
  exportaciones 10 por minuto (`DemasiadosReportes`, 429). Extendí el 30 por minuto a las consultas pesadas por mi lectura de
  §6.3. Para eso el core de intercambio ganó la opción `guardiasDeExportar` en `rutasDeIntercambio`. Los filtros de compras,
  ventas y bajas ganaron un `limite` opcional (500 por omisión; los reportes piden 2,000 y el de ganancia de peso tope de
  20,000 pesajes).
- **Revisión del cierre.** `0022` agrega `ganaderia.cabezas_sin_peso_al_alta(corte)`; Ganadería responde
  `empresas.revisar_cierre_de_carga` con la cifra «Cabezas en el hato al corte» (todas las fincas, al día anterior al inicio) y
  dos avisos, nunca pide motivo: animales sin pesaje el día de su alta y animales con una categoría que no corresponde a su
  edad (ver «Correcciones de la revisión»). Sin cabezas no responde.
- **Pruebas.** Unitarias del dominio (movimiento, existencias, mortalidad, indicadores, ganancia de peso, período) y del caso
  de uso de la revisión; de API `ganaderia-reportes-del-hato`, `ganaderia-reportes-de-operacion` (permisos, precios,
  kárdex, 429 y Excel), `ganaderia-reportes-correcciones` y `ganaderia-revision-de-cierre`.
- **Decisiones sin consultar al contador ni al representante.** (1) Un animal de una finca ajena propio de la empresa se
  cuenta en el movimiento como propio y en las existencias aparte («en finca ajena»). (2) La «hembra reproductiva» de los
  indicadores es la vaca o la que tiene algún servicio, diagnóstico o parto; los promedios son por hembra. (Ambas quedaron
  validadas y cambiadas en GAN-11v, ver abajo.) (3) (Corregida:
  la carga animal ya lee por `CabezasDelHato`, ver abajo.) (4) El asistente de Excel de reportes (`http/excel-de-reportes.ts`) es una copia local del
  patrón de Activos fijos, porque los módulos no se importan. (5) (Corregida: la revisión del cierre ya valida la categoría
  contra la edad.)
- **Pendiente.** (1) (Hecho en GAN-11c, 2026-12-15: pantallas de reportes.) (2) (Hecho: el kárdex trae la compra del alta.) (3) «Reproductores ligados a Activos fijos» en las existencias: no hay vínculo en
  `animales`. (4) (Corregido: los reportes rechazan con `reporte_invalido` lo que pasa de sus topes; ver abajo.)
  (5) (Hecho.) (6) (Hecho: la revisión de `seguridad` se hizo y se corrigió; ver «Correcciones de la revisión de GAN-11».)

### Correcciones de la revisión de GAN-11 (2026-12-15, migración `ganaderia/0023_gan11_correcciones_de_reportes`)

Lo que dejó la revisión de Opus y de seguridad, ya corregido; cada punto tiene su prueba:

- **Revisión del cierre (§8).** `ganaderia.animales_del_corte(corte)` (todas las fincas) devuelve los animales del hato al corte
  con fecha de nacimiento, su categoría y propósito de ese día y sus partos. El dominio (`categoria-contra-la-edad.ts`) compara
  la categoría con la que le tocaría por edad con los umbrales de su especie (`umbralesDeLaEspecie`, configuración o catálogo, los
  mismos de `ProponerCategoria`): avisa `categoria_no_corresponde_a_la_edad`. Una novilla en edad de parir puede estar como vaca
  aunque no tenga partos registrados (en una carga inicial rara vez se conoce esa historia). Sin fecha de nacimiento o sin
  reglas para la especie no se juzga. Hoy solo bovinos y búfalos tienen reglas; las demás especies las traen en su paso.
- **Kárdex.** Trae la compra del alta (`compra`: la compra, sus líneas del libro y sus documentos de respaldo) leída con el
  `compra_id` del animal; sin `ganaderia.compras.ver` la sección sale vacía (la compra y sus precios son de ese permiso). Cada
  sección (pesajes, sanidad, reproducción, bajas, compra) se arma solo si el operador tiene el `.ver` de su recurso, porque los
  documentos heredan el permiso de su dueño (§11.1); las que quedan cerradas salen vacías y se nombran en `seccionesSinPermiso`.
  El permiso de entrada sigue siendo `animales.ver` más `reportes.ver`.
- **Carga animal.** Lee por `CabezasDelHato.cabezasPorPotreroEn(fecha)` (función `ganaderia.hato_por_potrero_en_fecha`, con el
  peso del último pesaje hasta esa fecha), como los demás reportes de cabezas: la ubicación es la de ese día y no depende de la
  finca donde el animal está hoy, y en GAN-E1 los lotes se suman a esa fuente sin tocar el reporte. Gana el filtro `especie` y
  la columna «Especies» (por potrero y por finca, también en el Excel).
- **Indicadores reproductivos.** `ganaderia.historia_reproductiva(desde, hasta)` devuelve las hembras que estuvieron en el hato
  en algún día del período (también las vendidas o muertas después) con la categoría que tenían al final del período o el día de
  su baja, las fincas donde estuvieron y su historia hasta el fin del período. El servidor deja las fincas que el operador ve y la
  que pidió. Así el informe de 2025 es el de 2025 y no el del hato de hoy.
- **Listas sin cortar.** Compras y ventas (2,000 por clase), guías, bajas (5,000) y ganancia de peso (20,000 pesajes) piden una
  fila más que su tope; si llega, rechazan el pedido con `reporte_invalido` («pida un período más corto o una sola finca») en
  vez de entregar una lista cortada con cifras que parecen completas. El filtro por proveedor o cliente se hace en la consulta
  (`proveedorId`, `clienteId`), no sobre la lista ya cortada.
- **Límite de solicitudes (CWE-770, §6.3).** Mortalidad, ganado ajeno, indicadores, ganancia de peso y carga animal también son
  consultas pesadas: 30 por minuto por usuario en el mismo contador que movimiento, existencias, kárdex y conteo. Solo
  quedan sin él los reportes que leen una tabla con índice y filtro (guías, compras y ventas, bajas, retiros, balance de leche).
- **Balance de leche como reporte.** Pide solo `ganaderia.reportes.ver` (§13 lo incluye entre los reportes), mientras que su
  pantalla original pide `ganaderia.leche.ver`. Decisión anotada: el reporte no lleva precios y quien tiene `reportes.ver`
  ya ve las existencias y los movimientos de todo el hato; si el dueño prefiere pedir también `leche.ver`, es un cambio de una línea
  en `composicion/reportes.ts`.

### GAN-11v hecho (2026-12-15)

#### Respuesta del representante del usuario (2026-12-15) — GAN-11v y hallazgos de la revisión de GAN-11

**Dictamen del experto-ganadero (resumen).** Veredicto: correcto con ajustes.
- **Finca ajena:** en el movimiento del hato está bien. En las existencias el total del inventario propio queda corto.
- **Natalidad:** el denominador sale corto porque con monta natural no se anotan los servicios, y entran las de pastaje, las de descarte y las vendidas en enero, así que la cifra engaña.
- **Categoría contra la edad:** saca avisos de más por el destete variable, la edad estimada por la dentadura, los machos enteros de engorde a los que la finca llama «toros», los novillos sin la marca de castrado y las vacas jóvenes con partos.
- **Cabezas-día:** la convención de contar la entrada y no la salida es correcta.
- **Fuentes:** NIIF para las pymes 34.3 (control del activo biológico) y buena práctica de FAO, INTA y CATIE. No hay norma del MAGA ni del VISAR sobre indicadores ni sobre categorías por edad.

Con este dictamen queda cumplida la validación que pedía GAN-11v.

**1. Animal propio en finca ajena (decisión (1)).**
- Decidida: el total de las cabezas propias en «Existencias de ganado a una fecha» es lo que está en las fincas de la empresa más lo que está en fincas ajenas, con el subtotal «de ellas, en finca ajena: N». Así cuadra con el saldo final del movimiento del hato.
- En sociedad, ajeno en la finca y reproductores de Activos fijos siguen en sus grupos aparte.
- Regla fija, no configurable: el inventario son los activos que la empresa controla, estén donde estén (NIIF pymes 34.3, §3.10).
- Se corrige la fila de §13, que decía «aparte».

**2. Vientres y natalidad (decisión (2)).** Decidida:
- **Vientres:**
  - Son vientres las vacas, y las novillas que tienen al menos `meses_hembra_de_reemplazo` + N meses o que tienen algún servicio, diagnóstico o parto hasta el fin del período.
  - N es configurable: `ganaderia.indicadores.meses_extra_para_vientre`, niveles empresa → cuenta → instalación, 6 por omisión.
  - Se quitan las hembras con propósito engorde, descarte o trabajo al cierre del período o el día de su baja.
  - Se quitan siempre las de pastaje (`de_tercero`) en `historia_reproductiva`: su reproducción es del dueño del animal.
- **Denominador:** el promedio de vientres (hembra-días ÷ días del período), el mismo criterio de la mortalidad de §13.
- **Rótulo:** en bovinos y búfalos, «parición con cría viva» (partos con cría viva ÷ vientres promedio). En las especies de §22, crías vivas ÷ vientres y aparte la prolificidad (en GAN-E).
- **Promedios** (intervalo entre partos, días abiertos, servicios por concepción, edad al primer parto): cada uno trae al lado cuántas hembras lo dieron.
- **Período menor de 12 meses:** se pone la nota «la natalidad se interpreta sobre 12 meses». La cifra no se anualiza.
- Lo demás queda fijo para que el indicador se pueda comparar.
- Por qué: es la recomendación del especialista y da cifras que no engañan en una finca con monta natural.

**3. Ganado en sociedad en los indicadores.**
- Decidida: entra, porque la finca lo maneja.
- Configurable: `ganaderia.indicadores.incluir_en_sociedad`, niveles empresa → cuenta → instalación, sí por omisión. Las dos prácticas existen y el dueño prefiere soportar ambas.

**4. Categoría contra la edad en la revisión del cierre.** Decidida:
- **Tolerancia** de edad en todos los umbrales: `ganaderia.cierre.tolerancia_de_edad_meses`, niveles empresa → cuenta → instalación, 3 por omisión. Con `nacimiento_estimado` se aplica el doble.
- **Toro y torete** valen lo mismo en un macho entero, en las dos direcciones, como novilla y vaca.
- **Partos:** `categoriaDeAlta` usa los partos reales de `animales_del_corte`; con un parto se espera «vaca».
- **Castración:** no se avisa porque la castración no coincida. Sale el aviso aparte «novillo sin marcar castrado».
- **Qué sí se avisa:** una cría registrada como adulta, un adulto registrado como cría y un cambio de sexo de la categoría, con el arete y la finca.
- **La novilla como vaca** se queda como está.
- Nunca bloquea el cierre ni pide motivo: un error de carga es de riesgo bajo, así que va aviso y no bloqueo.

**5. Cabezas-día del pastaje («Ganado ajeno en la finca»).** Decidida:
- **Conteo:** se cuenta el día de entrada y no el de salida (la baja con fecha − 1).
- **Traslado dentro del período:** los días se reparten por finca, sin contar dos veces el día del cambio.
- **El reporte trae:**
  - cabezas-día y cabezas-mes (÷ 30);
  - desglose por categoría;
  - la columna «crías al pie», separada para que no se cobre la cría hasta el destete si así se pactó;
  - el detalle por animal, con su entrada y su salida.
- Ganadería no lleva configuración nueva: la tarifa la aplica Ventas y cobros según el contrato.

**Hallazgos técnicos** (no son de producto, pero son condición para dar el paso por hecho):
- **Hallazgo 2:** prueba de aislamiento con una segunda empresa de la misma cuenta y otra de otra cuenta, con animales, en las 7 funciones `security definer`: `hato_en_fecha`, `movimientos_del_hato`, `ganado_ajeno`, `cabezas_sin_peso_al_alta`, `hato_por_potrero_en_fecha`, `historia_reproductiva` y `animales_del_corte`. Debe revisar el movimiento, las existencias, la carga, el ganado ajeno, los indicadores y la cifra y los avisos del cierre.
- **Hallazgo 3:** pruebas de contenido de:
  - cabezas-día: traslado entre fincas y baja a medio período, filtro por propietario y `totalDeCabezasDia`;
  - «Bajas con su soporte»: `posibleIvaPorFaltante` según el régimen. Si cambia esa regla, la valida contador-guatemala;
  - un conteo con cortes y faltantes.

**Cambios en el código:**
- Se cambian `existencias-del-hato.ts`, `indicadores-del-hato.ts`, `categoria-contra-la-edad.ts` y el filtro de propiedad y propósito de `historia_reproductiva`.
- Ese filtro se corrige editando `0023_gan11_correcciones_de_reportes`, porque la migración no se ha unido ni aplicado en producción. Si ya se aplicó, va en una migración nueva.
- Las tres claves se declaran con `definirConfiguracion` en Ganadería.

Con esto se cierra GAN-11v. El dueño puede revisar y cambiar cualquiera de estas respuestas.

#### Lo que se programó

- **Existencias.** `propias` incluye las de finca ajena; `totales.enFincaAjena` y la lista `enFincaAjena` son el subtotal «de ellas» y no se suman otra vez. El Excel lo muestra tras «TOTAL PROPIAS».
- **Indicadores.** `armarIndicadoresDelHato` filtra los vientres (`esVientre`), promedia por hembra-días (los días salen por finca de `tramos` de `historia_reproductiva`, que cuenta el día de entrada y no el de la baja; ver «Hallazgos de la revisión de GAN-11v») y devuelve `vientres`, `vientresPromedio`, `rotuloDeNatalidad`, los promedios con su `hembrasCon…` y la `notaDeNatalidad`. Antes `hembras` era la cuenta de «hembras en edad reproductiva». La función SQL ya deja fuera engorde, descarte, trabajo y pastaje y devuelve el propósito y la propiedad al fin del período o de la baja; el caso de uso suma `meses_hembra_de_reemplazo` + `meses_extra_para_vientre` por especie.
- **Categoría contra la edad.** `revisarCategoriaContraLaEdad` compara etapas (cría, destete, en desarrollo o adulto) en el rango de edad más o menos la tolerancia (el doble con nacimiento estimado). Cuatro avisos, cada uno con el arete y la finca de hasta cinco animales: `cria_registrada_como_adulta`, `adulto_registrado_como_cria`, `categoria_de_otro_sexo` y `novillo_sin_marcar_castrado` (reemplazan al antiguo `categoria_no_corresponde_a_la_edad`). `animales_del_corte` devuelve ahora arete, finca y `nacimiento_estimado`.
- **Ganado ajeno.** `ganaderia.ganado_ajeno` se vuelve a definir en `0023` (con `DROP FUNCTION`, porque cambia lo que devuelve) por animal y tramo, con categoría, entrada y salida; `armarGanadoAjeno` (dominio) agrupa por finca y propietario y calcula cabezas-mes, crías al pie (ternera y ternero en bovinos y búfalos), desglose por categoría y detalle por animal. El total trae `totalDeCabezasMes` y `totalDeCriasAlPie`. La salida del tramo es el primer día que ya no está.
- **Configuración.** `ganaderia.indicadores.meses_extra_para_vientre` (6), `ganaderia.indicadores.incluir_en_sociedad` (sí) y `ganaderia.cierre.tolerancia_de_edad_meses` (3), todas con niveles empresa, cuenta e instalación (corregido tras la revisión: primero se declararon sin `cuenta` y `resolverValor` salta los niveles no declarados).
- **Pruebas.** Unitarias de indicadores, categoría, ganado ajeno y «Bajas con su soporte» (el régimen general y el que no lo es); de API `ganaderia-reportes-aislamiento` (otra empresa de la cuenta y otra cuenta) y `ganaderia-reportes-contenido` (cabezas-día con traslado, baja, filtro, crías al pie y total; conteo con cortes y faltantes).
- **Decisión técnica.** `posibleIvaPorFaltante` no se prueba por API porque el régimen sale de Libro de compras (mediador): se prueba en el caso de uso con el régimen fijo. La regla no cambió.
- **Pendiente.** Las pantallas (GAN-11c) y las demás especies (GAN-E), anotados en la tabla de pasos.

#### Respuesta del representante del usuario (2026-12-15) — hallazgos de la revisión de GAN-11v

**Dictamen del experto-ganadero (resumen).**
- **Hallazgo 1:** correcto con ajustes. Hace falta el nivel cuenta: es común que un dueño tenga una sociedad por finca (engorde, cría, lechería) dentro de la misma cuenta y quiera el mismo criterio en todas para compararlas. Los predeterminados no cambian.
- **Hallazgo 2:** incorrecto tal como está con el filtro de finca. Las fincas de maternidad, la recría en otra finca y el pastaje alquilado hacen que la natalidad por finca salga inflada y que la suma de las fincas supere el total de la empresa. Pasa a correcto si cada dato se atribuye por tramo de ubicación.
- **Fuentes:** no hay norma del MAGA ni del VISAR sobre indicadores reproductivos. Se apoya en la buena práctica de registros de hato (FAO, INTA, CATIE) y en NIIF pymes 34.3 para la finca ajena. El resto es opinión del experto, marcada como tal.

**1. Niveles de las tres claves de GAN-11v.** Decidida.
- `ganaderia.indicadores.meses_extra_para_vientre` (6), `ganaderia.indicadores.incluir_en_sociedad` (sí) y `ganaderia.cierre.tolerancia_de_edad_meses` (3; el doble con nacimiento estimado) se declaran con `niveles: ['empresa', 'cuenta', 'instalacion']`. Eso es lo que ya pedía la respuesta anterior (§2, §3 y §4).
- No es una decisión nueva: el código no cumplía la que ya estaba tomada. `resolverValor` salta los niveles que no estén declarados.
- Se corrige en «Lo que se programó» la frase «la cadena empresa → cuenta → instalación la resuelve el lector».

**2. Indicadores reproductivos por finca.** Decidida: cada dato se atribuye a la finca donde estaba la hembra, por tramo de ubicación.

| Dato | Finca a la que se atribuye |
|---|---|
| Hembra-días (denominador) | La de cada tramo. Se cuenta el día de entrada y no el de salida, como las cabezas-día (decisión 5), así el traslado no se cuenta dos veces |
| Condición de vientre | Se evalúa una vez, como hoy (fin del período o día de la baja), y se aplica a los días de cada finca |
| Parto, cría viva, aborto | La finca donde estaba en la fecha del evento |
| Servicio y diagnóstico (servicios por concepción) | La finca donde estaba en la fecha del servicio |
| Intervalo entre partos y días abiertos | La finca del parto que cierra el intervalo |
| Edad al primer parto | La finca de ese parto |
| Varias fincas elegidas | Se suman los días y los partos y después se divide; nunca se promedian porcentajes |
| Sin filtro | Todos los tramos, también los de finca ajena (decisión 1); la suma de las fincas da el total de la empresa |

- **Fijo, no configurable.** Es la corrección de un cálculo erróneo, y §2 ya dejó fijos los indicadores para que se puedan comparar.
- **Por qué no las otras opciones.** Atribuir a la finca del fin del período vuelve a inflar la finca de destino. Una «finca de asignación» pide un dato que las fincas no llevan.
- **Cómo se programa.**
  - `historia_reproductiva` (o una función hermana) devuelve los días y los eventos por finca o por tramo.
  - El caso de uso suma solo los de las fincas elegidas.
  - Se corrige editando `0023_gan11_correcciones_de_reportes`, que no se ha unido ni aplicado. Si ya se aplicó, va en una migración nueva.
- **Prueba obligatoria.** Una vaca pasa 1 mes en la finca A y 11 en la B, y pare en la B.
  - Filtro A: unos 31 hembra-días y 0 partos.
  - Filtro B: unos 334 y 1 parto.
  - Sin filtro: 365 y 1 parto.
  - A + B debe dar lo mismo que la empresa.
- **Esto se corrige dentro de GAN-11v,** no queda como «Pendiente». Se quita esa línea de «Lo que se programó».
- **Para GAN-11c.** Cuando hubo traslados, el reporte por finca lleva la nota «hubo N hembras trasladadas entre fincas en el período; lea la natalidad por finca junto con la de la empresa».

Nada se escala al dueño, que puede revisar y cambiar cualquiera de estas respuestas.

#### Hallazgos de la revisión de GAN-11v (corregidos)

- **Niveles.** Las tres claves llevan `cuenta` (prueba en `configuracion.prueba.ts`).
- **Indicadores por finca.** `0023` se editó (no estaba unida): `historia_reproductiva` ya no devuelve `dias_en_el_hato` ni `localidad_ids`, sino `tramos` (finca y días, por tramo de ubicación) y la finca (`localidadId`) de cada servicio, diagnóstico y parto. El caso de uso pasa al dominio las fincas elegidas (`fincas`) y `indicadores-por-finca.ts` atribuye cada dato: los hembra-días y los partos, a la finca del tramo o del evento; el intervalo, a la finca del parto que lo cierra; los días abiertos, a la del último parto; los servicios por concepción, a las de los servicios y diagnósticos; la edad al primer parto, a la de ese parto. Una hembra cuenta como vientre de una finca solo si tuvo días en ella. Pruebas: unitarias de `indicadores-del-hato` y de API `ganaderia-reportes-indicadores-por-finca` (31 + 334 = 365 hembra-días y un solo parto).
- **Decisión técnica.** Un evento sin ubicación ese día (`localidadId` nula) no se atribuye a ninguna finca. Los días abiertos van a la finca del último parto (el diseño solo decía «del parto que cierra el intervalo»).

#### Hallazgos de la revisión de GAN-11 (corregidos, 2026-12-15)

**Respuesta del representante del usuario (2026-12-15) — hallazgos de la revisión de GAN-11**

Dictamen del experto ganadero (resumen): los dos hallazgos tienen razón. (1) Un aborto no abre ni cierra un intervalo entre partos. Los días abiertos se cuentan desde el último parto que cuenta como parto, y la novilla que aborta sigue siendo novilla. Los abortos se cuentan aparte porque sirven de alerta sanitaria: abortos repetidos en una finca hacen pensar en brucelosis, leptospirosis o neosporosis. nacido_muerto sí cuenta como parto (ICAR: 260 días de gestación o más). (2) N tiene que salir del servidor, porque el DTO no trae los tramos de cada hembra. El experto propone cómo definir N y pide una ayuda en pantalla para separar aborto de nacido muerto. No hay norma del MAGA ni del VISAR sobre esto: es buena práctica.

1. **Abortos en los indicadores (decidido, fijo).** `indicadoresEnLasFincas` filtra con `cuentaComoParto` antes de calcular el intervalo entre partos, los días abiertos y la edad al primer parto. Los abortos se siguen contando aparte, en la finca donde estaba la hembra en la fecha del evento. Esto no es una decisión nueva: es cumplir `reglas-del-parto.ts` y la ficha de GAN-6. No se configura, porque §2 fija los indicadores para que se puedan comparar. Pruebas: (a) partos el 2024-01-01 y el 2025-01-01 y un aborto el 2024-08-01: el intervalo da 366 días y los abortos dan 1; (b) una novilla que aborta y después pare: la edad al primer parto sale del parto, y el aborto solo aparece en el conteo de abortos.

2. **N de hembras trasladadas (decidido, fijo; corrección dentro de GAN-11, a cargo de backend).** El DTO de indicadores trae `hembrasTrasladadas` (N), para que se cumpla el punto 2 de la respuesta del 2026-12-15. Definición:
   - Se cuentan solo los vientres que entran al denominador (con hembra-días en el período). Terneras y hembras de engorde no se cuentan.
   - Cuenta la hembra que tiene días dentro de las fincas elegidas **y** días fuera de ellas dentro del período.
   - La finca ajena (pastaje alquilado) cuenta como otra finca. Un cambio de potrero o de lote dentro de la misma finca no cuenta.
   - Cada hembra cuenta 1, aunque vaya y vuelva varias veces.
   - Sin filtro de finca, N = 0.
   - GAN-11c muestra la nota «hubo N hembras trasladadas entre fincas en el período» solo si N > 0.
   Prueba: una vaca pasa 1 mes en A y 11 en B. Con filtro A, N = 1; con filtro B, N = 1; con A y B juntas, N = 0; sin filtro, no hay nota.

3. **Ayuda entre aborto y nacido muerto (decidido).** El selector del tipo de parto lleva este texto corto: «Aborto: la cría muere antes de ~260 días de preñez (unos 8.5 meses en bovinos). Si la preñez llegó a término, anote nacido muerto». Va en la pantalla de partos o en GAN-11c. Es un aviso y no bloquea nada. Los días de otras especies van en GAN-E/§22 como dato de la especie, no escritos en el código.

Por qué: se acepta lo que recomienda el especialista, que viene con argumentos; se cumplen reglas del dominio y decisiones ya tomadas sin cambiar registros, y en la captura se avisa en vez de bloquear. No hay nada que escalar al dueño.

**Lo programado.** `indicadores-por-finca.ts` filtra los abortos con `cuentaComoParto` y exporta `estuvoEnOtraFinca`; `armarIndicadoresDelHato` recibe `filtraPorFinca` (el caso de uso lo fija si hay `localidadId`) y devuelve `hembrasTrasladadas`. Pruebas: `indicadores-del-hato-abortos-y-traslados.prueba.ts` y la de API `ganaderia-reportes-indicadores-por-finca`. **Pendiente (GAN-11c):** la nota con N y el aviso del selector de tipo de parto. **Pendiente (GAN-E):** los días de preñez de cada especie para el aviso, como dato de la especie.

### Correcciones de la revisión de GAN-11 (indicadores del período y bajos, 2026-12-15, migración `ganaderia/0024_gan11_indicadores_del_periodo`)

#### Respuesta del representante del usuario (2026-12-15) — hallazgos de la revisión de GAN-11 (indicadores del período y bajos)

**Dictamen del experto-ganadero (resumen).** Veredicto: correcto con ajustes.
- **Hallazgo medio:** tiene razón. Si la edad al primer parto, el intervalo entre partos, los días abiertos y los servicios por concepción arrastran toda la vida de la vaca, la cifra casi no cambia de un año a otro y no muestra si el manejo mejoró. Programas como DairyComp y VAMPP los calculan con los eventos del período.
- **Ganancia de peso:** debe leerse por el lote y la categoría que el animal tenía al pesarse.
- **Cifra del cierre:** debe separar lo propio de lo de terceros (NIIF pymes 34.3).
- **Conteo:** se hace por corral y especie, así que conviene el filtro de especie.
- **Aretes de otras fincas en el cierre:** es aceptable, porque cierra el administrador.
- **Fuentes:** no hay norma del MAGA ni del VISAR. Es buena práctica de registros de hato (FAO, INTA, CATIE, ICAR); los topes son opinión del experto.

1. **Indicadores reproductivos por eventos del período.** Decidido. La regla es fija; los topes son configurables.

| Indicador | Qué entra en el período | Finca (ya decidido) |
|---|---|---|
| Intervalo entre partos | Solo el intervalo que cierra un parto del período (el parto anterior puede ser previo). El aborto no abre ni cierra | La del parto que cierra |
| Edad al primer parto | Solo las hembras cuyo primer parto ocurrió en el período | La de ese parto |
| Días abiertos (a) | Las concepciones del período: del parto a la concepción confirmada por diagnóstico positivo, o por el parto siguiente menos la gestación de la especie | La del parto que abre el intervalo |
| Servicios por concepción | Las concepciones del período: se cuentan los servicios desde el parto o el diagnóstico vacío anterior hasta el que concibió, aunque alguno caiga antes del período | Las de los servicios |
| Natalidad y abortos | Sin cambio | Sin cambio |

- **Atípicos.** Un intervalo de más de `ganaderia.indicadores.dias_maximos_de_intervalo` (1,095), o días abiertos de más de `ganaderia.indicadores.dias_maximos_abiertos` (730), no entran al promedio. Salen aparte como «intervalos atípicos: N» o «días abiertos atípicos: N». Las dos claves llevan niveles empresa → cuenta → instalación.
- **Pruebas obligatorias** (informe de 2025):
  - primer parto en 2018 y otro en 2025: no aporta a la edad al primer parto; su intervalo cae en atípicos;
  - partos en 2023, 2024 y 2025: solo cuenta el intervalo 2024-2025;
  - dos servicios en noviembre de 2024 y la concepción en enero de 2025: da 3 servicios por concepción en 2025.
- **Por qué:** el informe de 2025 es el de 2025, y §2 dejó fijos los indicadores para poder compararlos. Se sigue al especialista.

2. **Días abiertos en dos cifras.** Decidido. El servidor las da en GAN-11:
   - (a) el promedio de las concepciones del período;
   - (b) «vacas vacías con más de X días» al cierre, como conteo de alerta (no se promedia), en la finca donde está la vaca al cierre.
   X es `ganaderia.indicadores.dias_abiertos_alerta` (150; niveles empresa → cuenta → instalación). GAN-11c solo la muestra.

3. **Ganancia de peso por lote y categoría históricos.** Decidido, fijo.
   - La categoría sale del historial de categorías a la fecha del pesaje.
   - El lote sale del historial de lotes que ya existe (`pertenencias-a-lotes`, `animales_en_lotes`, con sus fechas); sin lote ese día sale «sin lote».
   - No se agrega columna a los pesajes ni se toca ningún pesaje ya hecho: el historial ya da lo que el experto buscaba al proponer guardar el lote.

4. **Cifra del cierre de carga.** Decidido, fijo. Sale «Propias: N (de ellas en sociedad: M) · De terceros en la finca: P». El pastaje no es de la empresa (§3.10). Un cierre que ya haya guardado su cifra no se recalcula.

5. **`hembrasTrasladadas` con alcance limitado.** Decidido, fijo. Si el reporte se recorta a las fincas visibles del operador, eso cuenta como filtro: N se calcula contra esas fincas. «Sin filtro, N = 0» vale solo para quien ve todas las fincas. Prueba: un operador que solo ve la finca A, con una vaca que pasó 1 mes en A y 11 en B, da N = 1.

6. **Conteo contra el sistema.**
   - Lleva filtro de especie; si no se pide, toma la especie de la ficha del conteo (§22.4).
   - Exige también `ganaderia.conteos.ver` (CWE-285), igual que el kárdex exige el `.ver` de cada sección, porque entrega la ficha del conteo y los aretes que faltaron. El balance de leche sigue como se anotó.

7. **`soloFincasAsignadas`.** Lo traen también compras y ventas, guías, bajas, retiros y ganancia de peso, para que GAN-11c ponga «Solo las fincas asignadas» (§13).

8. **Guías de movilización.** Los traslados se piden con tope (2,000, como compras y ventas) y una fila de más; si pasa del tope, se rechaza con `reporte_invalido`. Es la regla de «listas sin cortar».

9. **Aretes de otras fincas en los avisos del cierre.** Se acepta como fuga menor: ya estaba decidido avisar con el arete y la finca de todas las fincas, y quien cierra es el administrador.

10. **Documentación.**
   - En «GAN-11 hecho», el pendiente «(6) Revisión de seguridad» se marca como hecho y remite a «Correcciones de la revisión de GAN-11».
   - En las snapshots 0018-0020, el cambio de solo formato se deshace si es fácil; si no, se anota que es solo Prettier.

Por qué: se sigue al especialista, que trae argumentos; se cumplen decisiones ya tomadas (§2, «listas sin cortar», §13, §22.4, permisos por acción); no se cambian registros ni cierres ya hechos; lo que es criterio de la finca (topes y días de alerta) queda configurable, con estos valores como predeterminados. No se escala nada al dueño, que puede revisar y cambiar cualquiera de estas respuestas.

**Lo programado.**
- **Indicadores.** `concepciones.ts` (dominio) recorre la historia de la hembra en orden y saca sus concepciones (diagnóstico positivo menos los días de gestación que traía, o el parto sin diagnóstico menos la gestación de la especie); un parto, un aborto o un diagnóstico vacío cierran el ciclo de servicios. `indicadores-por-finca.ts` deja solo lo del período; `armarIndicadoresDelHato` recibe `topes` y `gestacionPorEspecie` y el DTO trae `intervalosAtipicos`, `diasAbiertosAtipicos`, `vacasVaciasEnAlerta` y `topes`. La migración `0024` agrega `localidad_al_cierre` a `ganaderia.historia_reproductiva` (la finca del último día del período; nula si ya no estaba en el hato).
- **Configuración.** `dias_maximos_de_intervalo`, `dias_maximos_abiertos` y `dias_abiertos_alerta` en `configuracion-de-indicadores.ts` (empresa, cuenta e instalación).
- **Ganancia de peso.** `pesajesDelPeriodo` cruza `categorias_de_animales` y `animales_en_lotes` por la fecha del pesaje; el filtro por lote y categoría también es el de ese día.
- **Cierre de carga.** Tres cifras: `cabezas_en_el_hato` (propias, en sociedad incluidas), `cabezas_en_sociedad` y `cabezas_de_terceros`; el resumen dice «Propias: N (de ellas en sociedad: M) · De terceros en la finca: P al DD/MM/AAAA».
- **Reportes.** `conteo-contra-el-sistema` pide `ganaderia.conteos.ver` y filtra por especie (la ruta acepta `especie`; sin ella salen todas las especies del conteo y de sus faltantes, ya que la ficha reúne las líneas de cada especie contada); `soloFincasAsignadas` en cinco reportes más; guías de movilización con tope en traslados (`FiltroDeTraslados.limite`).
- **Decisiones técnicas sin consultar.** (1) Para los servicios por concepción, un aborto también cierra el ciclo (como el parto y el diagnóstico vacío), para no contar dos veces los servicios de una preñez que terminó en aborto. (2) Los servicios de una concepción son los posteriores a ese cierre y hasta el día en que se confirmó (el diagnóstico positivo, o el parto). (3) Sin días de gestación de la especie no se infiere la concepción de un parto sin diagnóstico. (4) «Vacía al cierre» es la hembra con algún parto, en el hato el último día del período, sin preñez confirmada abierta (un aborto o un diagnóstico vacío la dejan vacía de nuevo). (5) Los snapshots 0018 a 0020 se devolvieron a como estaban en la base (el cambio era solo de Prettier).
- **Pendiente (GAN-11c).** (Hecho 2026-12-15: ver «GAN-11c hecho».) Mostrar lo nuevo del DTO.

### Correcciones del Excel de reportes de operación (GAN-11, 2026-12-15)

**Respuesta del representante del usuario (2026-12-15) — GAN-11, Excel de reportes de operación**

Hallazgos de la revisión:
- (a) Al Excel de «Indicadores reproductivos» le faltan cinco cosas:
  - los intervalos atípicos y los días abiertos atípicos;
  - las vacas vacías en alerta;
  - las hembras trasladadas;
  - los topes usados y la nota de alcance.
- (b) Ningún Excel de `reportes-de-operacion.columnas.ts` usa `conNotaDeAlcance`. Por eso un archivo recortado a algunas fincas no dice que lo está.

Dictamen del experto ganadero: los dos hallazgos tienen razón. El Excel de indicadores es el que se manda al dueño, al banco, a la asociación o al asesor, y casi nunca se lee junto con la pantalla.
- Un promedio sin los atípicos tiene que decir cuántos se quitaron y con qué tope (buena práctica tipo ICAR o DairyComp, no norma del MAGA ni del VISAR).
- Las vacías en alerta son la cifra con la que se actúa en la finca (descarte o revisión con el veterinario).
- Un Excel recortado que no lo avisa se toma por el total del hato y descuadra el inventario y la mortalidad.
- Recomienda poner todo en filas de nota o en el encabezado, no en columnas, y hacerlo en GAN-11.
- No hay regla nueva ni nada configurable nuevo.

Decisión (decidida, no se escala): se hace dentro de GAN-11, no en GAN-11c.
- §13 pide «imprimir y exportar», el archivo de columnas es del servidor y de este paso, y el DTO ya trae los datos.
- GAN-11c sigue siendo solo de pantallas.

1. **Excel de «Indicadores reproductivos».** Lleva estas filas de nota:
   - Encabezado, solo si aplica: «Solo las fincas asignadas».
   - Junto al intervalo entre partos: «Intervalos atípicos (más de {tope} d): N, fuera del promedio».
   - Junto a los días abiertos: «Días abiertos atípicos (más de {tope} d): N, fuera del promedio».
   - Fila propia, como conteo: «Vacas vacías con más de {tope} días al cierre: N».
   - Solo si N > 0: «Hubo N hembras trasladadas entre fincas en el período».
   - {tope} es el valor efectivo configurado para la empresa (por omisión 1,095, 730 y 150), nunca un número fijo en el código.
2. **Nota de alcance en todos los reportes de operación.** Compras y ventas, guías, bajas, retiros, ganancia de peso e indicadores usan `conNotaDeAlcance` con `soloFincasAsignadas`, igual que los de reportes-del-hato.
3. **Pruebas del contenido del Excel.** Comprueban que:
   - salen las notas con su N y con el tope configurado (también con un tope distinto del de omisión);
   - con un operador que tiene fincas asignadas, sale «Solo las fincas asignadas» en cada reporte de operación.
4. **Configuración.** No se crea nada nuevo: los tres topes ya se configuran por empresa, cuenta e instalación. Las notas y el aviso de alcance son fijos y no se apagan, porque son control: el archivo debe decir cómo se calculó y si está recortado.
5. **Pendiente para más adelante (no bloquea):** la lista de aretes de las vacías en alerta.

Por qué: cumple lo ya decidido en §13 y en la revisión del período (atípicos «aparte como intervalos atípicos: N»; vacías en alerta «el servidor las da en GAN-11»). Sigue el criterio del dueño de aceptar la recomendación del especialista y de que los reportes no engañen a quien los lee fuera de la pantalla.

**Lo programado.** `reportes-de-indicadores.columnas.ts` (nuevo, sale de `reportes-de-operacion.columnas.ts` por el tope de 200 líneas) arma las notas por especie, con los topes del DTO; los demás reportes de operación pasan sus filas por `conNotaDeAlcance`. Las notas van al final de la hoja (como en los reportes del hato), no en el encabezado. Pruebas en `ganaderia-reportes-de-operacion` y `ganaderia-reportes-indicadores-del-periodo`.

## GAN-11c hecho (2026-12-15, cliente)

Pantallas de los reportes de §13 (sección **Reportes** del menú: imprimir y exportar, sin importar). Todo es lectura: las cifras, los
avisos y las marcas salen del servidor; el cliente solo ordena y da formato.

- **Pantallas.** Una página única `ReporteDeGanaderia` arma cualquiera de los trece reportes por su dirección
  (`/ganaderia/reportes/<ruta>`, las mismas del servidor): movimiento del hato, existencias de ganado, conteo contra el sistema,
  mortalidad, carga animal, ganado ajeno en la finca, ganancia de peso, indicadores reproductivos, guías de movilización, compras y
  ventas de ganado, bajas con su soporte, retiros vigentes y balance de leche. El **kárdex del animal**
  (`/ganaderia/reportes/kardex/:animalId`) es una página aparte que se abre con el botón «Kárdex» de la ficha del animal (con
  `ganaderia.reportes.ver`). Cada reporte tiene filtros, «Ver reporte», «Imprimir» (encabezado de papel con la empresa, el título y
  los filtros con su nombre) y «Exportar» (con `ganaderia.reportes.exportar`; sale con los filtros del reporte que está a la vista).
- **Forma del código.** El servidor da catorce formas distintas; cada una se traduce en un archivo puro (`vista-de-*.ts`) a una
  `VistaDeReporte` (avisos, cifras y secciones de tabla) y un solo componente `SeccionDeReporte` las pinta: tabla en pantalla ancha y
  en papel, tarjetas en el celular (sin desplazamiento horizontal de la página). `vistas-de-reportes.ts` elige la vista por clave.
  Los filtros, sus reglas y la consulta están en `definiciones-de-reportes.ts` y `filtros-de-reportes.ts`.
- **Lo pendiente de GAN-11v y de las revisiones, hecho.**
  - Existencias: subtotal «De ellas, en finca ajena», la finca ajena señalada en cada fila, lo en sociedad con su porcentaje, lo
    ajeno aparte y el aviso del valor.
  - Indicadores: al lado de cada promedio, las hembras que lo dieron y los atípicos que se dejaron fuera; «Vacas vacías con más de X
    días» (con `topes.diasDeAlerta`) marcada para revisar; el rótulo de la natalidad; la nota de 12 meses; que los promedios son de los
    eventos del período; los topes de intervalo y de días abiertos; y la nota «hubo N hembras trasladadas entre fincas en el período;
    lea la natalidad por finca junto con la de la empresa» solo si N > 0.
  - Ganado ajeno: cabezas-día, cabezas-mes, crías al pie aparte, detalle por animal con su entrada y su salida («Sigue en la finca»), y
    la regla de que cuenta el día de entrada y no el de salida.
  - Ganancia de peso: «Sin lote» cuando el lote viene nulo y la explicación de la ganancia diaria vacía.
  - «Solo las fincas asignadas» en todos los reportes que lo traen (también compras y ventas, guías, bajas, retiros y ganancia de peso).
  - Conteo contra el sistema: filtro de especie (solo si la empresa maneja más de una), cortes con su diferencia y los animales que
    faltaron con su arete y nombre.
  - Aviso del aborto en la ventana del parto: «Aborto: la cría muere antes de ~260 días de preñez (unos 8.5 meses en bovinos). Si la
    preñez llegó a término, anote nacido muerto.» Es un aviso, no bloquea nada; el dato por especie queda para GAN-E.
  - Cierre de la carga («Propias: N (de ellas en sociedad: M) · De terceros en la finca: P»): lo dice el servidor al cerrar y la
    pantalla de cierre ya muestra el texto del servidor; este paso no lo cambia.
- **Decisiones de interfaz.**
  1. Abre con el año en curso hasta hoy y se arma solo; cuatro botones (este mes, mes anterior, este año, año anterior) llenan el
     período de un toque. Los errores de los filtros dicen cómo corregir y solo salen después de intentar; el tope de un año lo dice
     el cliente igual que el servidor para no gastar una petición.
  2. Un filtro de selector se muestra solo si el usuario puede llenarlo (fincas, terceros, lotes, conteos) y el de especie solo si la
     empresa maneja más de una (§22). Los selectores van ordenados por nombre.
  3. El reporte del conteo abre con el conteo cerrado más reciente; sin conteos cerrados, o sin permiso para verlos, lo dice con qué
     hacer.
  4. Las filas que el servidor marca (no cuadra, sin guía, sin soporte, sin documento fiscal, diferencia en el conteo, vacas en alerta)
     van resaltadas **y** con su texto («No», «Sin soporte», «Faltan»): el color nunca es lo único que lo dice.
  5. Sin permiso para ver precios el servidor no manda los precios y sus columnas no se muestran; la columna de IVA por faltante solo
     sale si alguna baja lo tiene; en el movimiento del hato las columnas en cero de todo el reporte no se muestran (el inicial y el
     final siempre).
  6. La carga animal muestra la superficie en hectáreas (el servidor la da en m²).
- **Pruebas.** 70 pruebas nuevas (en la carpeta de Ganadería del cliente: 75 archivos y 431 pruebas, todas en verde): `definiciones-de-reportes`,
  `vistas-de-cabezas`, `vistas-de-conteo-y-carga`, `vistas-de-peso-y-reproduccion`, `vistas-de-operacion`,
  `vistas-de-leche-y-kardex`, `formato-y-opciones` y `reportes` (menú, rutas y el aviso del aborto).
- **Pendiente.**
  1. (Hecho 2026-12-15: ver «Hallazgos de la revisión de GAN-11c».) **Fincas y terceros para quien solo tiene `reportes.ver`.** `GET /ganaderia/catalogos` pide algún permiso de crear o ver otros
     recursos; con solo `reportes.ver` el servidor lo niega y los filtros de finca, proveedor o cliente y comprador no se ofrecen (el
     reporte sale de todas las fincas que el operador ve). Para ofrecerlos, el servidor debe aceptar `ganaderia.reportes.ver` en
     `PERMISOS_DE_UBICACIONES` y `PERMISOS_DE_LECHE`; el cliente no lo pedía con solo `reportes.ver`: hacía falta el cambio en el servidor (hecho) **y** agregar
     `ganaderia.reportes.ver` a `PERMISOS_DEL_CATALOGO` en el cliente (hecho en la segunda revisión de GAN-11c).
  2. (Hecho 2026-12-15.) **Balance de leche sin el nombre de la finca.** El servidor manda la finca solo por su id (también en su Excel); la pantalla la
     traduce con el catálogo y, sin catálogo, dice «Otra finca». Falta que el servidor mande `localidadNombre`.
  3. **Lista de aretes de las vacas vacías en alerta** (ya anotado; hoy solo se muestra el número por especie).
  4. **Reproductores ligados a Activos fijos** en las existencias (ya anotado en GAN-11: no hay vínculo en `animales`).
  5. El conteo contra el sistema no se abre desde la ficha del conteo (hay que ir a Reportes); un enlace «Ver contra el sistema»
     desde la ficha lo acercaría.
  6. Pruebas de componentes y de navegador (solo hay pruebas de la lógica pura, como en los demás pasos de cliente).
  7. El kárdex del animal no muestra las fotos ni los archivos de los documentos de respaldo, solo cuántos hay.

### Hallazgos de la revisión de GAN-11c

#### Respuesta del representante del usuario (2026-12-15) — Hallazgos de la revisión de GAN-11c

**Dictamen del experto-ganadero (resumen).**
- **Hallazgo 1 (incorrecto como está):** «Vientres al cierre» rotula `vientres`, que son las hembras distintas que pasaron por el período, también las vendidas, las muertas y las trasladadas. Sale entre 15 % y 25 % más alta que la existencia real, y esa es la cifra que piden el banco y el dueño. Queda correcto solo con cambiar el rótulo, en la pantalla y en el Excel. El cálculo no cambia.
- **Hallazgo 2 (correcto con ajustes):** los roles de consulta (dueño, contador, administrador) necesitan filtrar por finca, proveedor y comprador. El riesgo es bajo si `reportes.ver` solo da el id y el nombre, respetando el alcance por finca. Que una finca propia salga como «Otra finca» en el balance de leche es un error de práctica. Hay que arreglarlo antes de unir.
- **Fuente:** buena práctica de registro reproductivo (la natalidad se calcula sobre los vientres promedio o expuestos). No hay norma del MAGA ni del VISAR.

Con este dictamen queda cumplida la validación de especie que pedía el paso.

**1. Rótulo de los vientres en Indicadores reproductivos.** Decidida.
- `vientresPromedio` va primero, con el rótulo «Vientres promedio del período (base de la natalidad)».
- `vientres` pasa a ser «Hembras de vientre que pasaron por el período».
- Los rótulos son iguales en la pantalla, en lo impreso y en el Excel (`reportes-de-indicadores.columnas.ts`; hoy dice solo «Vientres»).
- El cálculo no cambia (decisión 2 de GAN-11v). La prueba va en `vistas-de-peso-y-reproduccion.prueba.ts` y en las columnas del Excel.
- Es fijo y no se puede configurar: es una definición técnica, no una preferencia. Cambiar un encabezado no toca datos ni reportes ya entregados.

**2. Fincas y terceros para quien solo tiene `ganaderia.reportes.ver` (Pendientes 1 y 2 de «GAN-11c hecho»).** Decidida: se hace en este paso, antes de unir GAN-11 y GAN-11c.
- `GET /ganaderia/catalogos` acepta `ganaderia.reportes.ver` en `PERMISOS_DE_UBICACIONES` y `PERMISOS_DE_LECHE`, y en la condición de terceros de `obtener-catalogos.ts`. La condición de terceros también acepta `compras.ver` y `ventas.ver`.
- Con solo esos permisos de lectura, el catálogo da únicamente el id y el nombre de las fincas y de los terceros: sin NIT, teléfonos, precios ni saldos.
- Respeta el alcance por finca (`soloFincasAsignadas`): quien tiene algunas fincas asignadas ve solo esas en el filtro.
- El balance de leche manda `localidadNombre` desde el servidor, en la pantalla y en el Excel. Así no depende del catálogo y una finca propia nunca sale como «Otra finca».
- Pruebas de API para un usuario con solo `reportes.ver`, con fincas asignadas y sin ellas, y para un usuario con `compras.ver` o `ventas.ver` en el filtro de tercero.
- El especialista de seguridad confirma el permiso exacto y los campos en la revisión antes de unir.
- Va por permisos, no por configuración: cada empresa lo maneja con sus roles.

**3. Existencia de vientres al cierre en Indicadores.** Decidida: no se agrega.
- El reporte lleva la nota «La existencia al cierre por categoría está en Existencias de ganado a una fecha».
- Si un cliente la pide, se calcula de verdad con los animales al fin del período. Nunca se rotula así otra cifra.

Quedan para después, sin cambios: los Pendientes 3 a 7 de «GAN-11c hecho».

**Lo programado.** Cliente: `vista-de-indicadores.ts` (rótulos y nota), `vista-de-leche.ts` (usa `localidadNombre`; se quitó el contexto `nombreDeFinca` de las vistas). Servidor: `catalogos.rutas.ts` (`ganaderia.reportes.ver` en ubicaciones y leche; nueva condición `tercerosParaFiltrar` con `reportes.ver`, `compras.ver` y `ventas.ver`, que da solo id y nombre), `balance-de-leche.ts` (`localidadNombre` en el resumen y en el control contra tanque, leído de `localidades` en la misma transacción), columnas del Excel de indicadores y de leche (se agregó la columna «Finca»). Pruebas: las de vistas del cliente, `ganaderia-catalogos-de-leche`, `ganaderia-leche` e `ganaderia-reportes-indicadores-del-periodo`.

### Segunda revisión de GAN-11c

#### Respuesta del representante del usuario (2026-12-15) — Segunda revisión de GAN-11c

**Dictamen del experto-ganadero (resumen).**
- **Hallazgo 1:** es un error de código y de permisos. En la práctica, quienes consultan sin registrar nada son el dueño que está lejos, el contador y el asesor, y casi siempre consultan por finca. Sin los filtros de Finca, Proveedor o cliente y Comprador, el reporte no les sirve. Apoya arreglarlo antes de unir.
- **Hallazgo 2:** ya lo decidió el diseño (§11.4). El ganado en pie se negocia por libra, y si la Manga muestra lb y el reporte kg, el dueño y el caporal comparan cifras que no cuadran. En lecherías pequeñas se entrega y se paga por botella. La ganancia diaria va en lb/día o kg/día según la empresa, con la unidad en el encabezado. Lo guardado sigue en kg y litros. El Excel dice la unidad de forma explícita. Sugiere que el factor de botella sea por empresa más adelante, sin que eso bloquee este paso.
- **Fuente:** §11.4 del diseño y la práctica de campo (libra, quintal y botella como unidades de trato). No hay norma del MAGA que obligue a usar una unidad en los registros internos.
- **Veredicto:** correcto con ajustes. No queda nada abierto de práctica.

**1. Filtros de finca y terceros para quien solo tiene `ganaderia.reportes.ver`.** Decidida: se hace en este paso, antes de unir GAN-11 y GAN-11c, como ya decía la decisión 2 de la respuesta anterior (2026-12-15).
- El cliente agrega `ganaderia.reportes.ver` a `PERMISOS_DEL_CATALOGO` (`usar-referencias-de-reportes.ts` / `usarCatalogos`), así que pide `GET /ganaderia/catalogos` también con solo ese permiso.
- Se quita `nombreDeFinca`, que quedó sin uso en ese composable.
- Se corrige el Pendiente 1 de «GAN-11c hecho»: decía por error que «el cliente ya pide el catálogo con los permisos de hoy». Hacía falta el cambio en el servidor (ya hecho) **y** este en el cliente.
- Prueba: un usuario con solo `reportes.ver` ve los filtros de Finca, Proveedor o cliente y Comprador. Con fincas asignadas, solo ve esas fincas.
- Va por permisos, no por configuración: cada empresa lo maneja con sus roles.

**2. Unidades de peso y de leche en los reportes.** Decidida, porque ya lo decidió el diseño (§11.4: `ganaderia.unidades.peso_para_mostrar`, `lb` por omisión, y `ganaderia.unidades.leche_para_mostrar`, `litro` por omisión, ambos por empresa e instalación; GAN-2c y GAN-5d: «todo en la unidad de peso de la empresa»).
- En pantalla y en lo impreso, los reportes muestran el peso en la unidad de la empresa (`pesoParaMostrar` y `unidadDePesoValida`, o `usarUnidadDePeso`):
  - Ganancia de peso: peso promedio, peso inicial y final, y ganancia diaria en lb/día o kg/día.
  - Kárdex del animal.
  - Compras y ventas: peso total.
- Cada encabezado lleva su unidad («Peso promedio (lb)», «Ganancia diaria (kg/día)»). La ganancia diaria va con 2 decimales en las dos unidades.
- Balance de leche: litros o botellas según `leche_para_mostrar`, con el factor `litros_por_botella`, y la unidad en el encabezado.
- Lo guardado no cambia (kg y litros) y el servidor no cambia: solo cambia cómo se muestra.
- El Excel sigue en la unidad guardada (kg y L), con la unidad escrita en cada encabezado («Peso (kg)»). Así no se mezclan archivos de empresas con configuraciones distintas y no cambian los archivos ya exportados.
- Pruebas en `vistas-de-peso-y-reproduccion`, `vistas-de-operacion` y `vistas-de-leche-y-kardex`, con lb, con kg, con litro y con botella.

**Queda para después, sin bloquear este paso:** que `ganaderia.unidades.litros_por_botella` se pueda configurar también por empresa (hoy es solo de instalación, 0.75), porque cada acopio puede usar una botella distinta. Se anota como pendiente de Ganadería.

Nada se escala al dueño.

**Lo programado.** `unidades-de-reporte.ts` (tipo `UnidadesDeReporte` y conversiones puras) y `usar-unidades-de-reporte.ts` (lee la configuración de la empresa); `vistaDe` y las vistas de ganancia de peso, kárdex, compras y ventas y balance de leche reciben las unidades; `usar-referencias-de-reportes.prueba.ts` prueba que solo con `reportes.ver` se piden las listas y se ofrecen los filtros. **Pendiente (Ganadería):** `litros_por_botella` por empresa.

## GAN-12d hecho (2026-12-22, migraciones `ganaderia/0025_gan12d_alcance_del_conteo` y `0026_gan12d_alcance_de_los_conteos_guardados`)

Alcance del conteo y corte «Sin potrero», servidor (respuesta del representante del usuario del 2026-12-15).

- **Tabla.** `conteos.alcance` (`finca` | `potrero`, `not null`, `finca` por omisión, con `check`). La aplicación puede
  actualizarla (se suma a las columnas de `RESTRICCIONES_DE_GANADERIA`). La `0026` deduce el de los conteos guardados: `potrero`
  si alguna línea lleva potrero. No toca líneas ni fotos.
- **API.** `POST /ganaderia/conteos` acepta `alcance` (sin él, el de `ganaderia.conteos.alcance_predeterminado`). `PUT /:id/lineas`
  acepta `alcance` para cambiarlo mientras el conteo está abierto (sin él, sigue el que tenía). La lista y la ficha devuelven
  `alcance`. El reporte «Conteo contra el sistema» devuelve en cada corte `parcelaId` y `potrero` (nulos por finca; «Sin potrero»
  al final) y su Excel suma la columna «Potrero», también en las filas de los que faltaron.
- **Decisiones.**
  1. *El alcance se puede cambiar con el conteo abierto*, junto con las líneas que lo reemplazan: la pantalla de GAN-12c ya deja
     pasar de finca a potrero en un conteo abierto, y así no hay que anular y abrir otro.
  2. *Por finca, una línea con potrero se rechaza* (`conteo_invalido`). Antes el modo se deducía de las líneas.
  3. *Por potrero,* «Sin potrero» entra al cerrar (con 0) solo si ese día había ganado sin potrero. Los potreros que nadie contó
     siguen fuera, como en GAN-12: los agrega la pantalla con 0 si quiere revisarlos.
  4. *Faltantes:* por potrero son los de los potreros de las líneas, con «Sin potrero» si está entre ellas. Así un conteo cerrado
     antes de GAN-12d, cuya foto no tiene ese corte, no gana faltantes nuevos.
  5. La configuración es `publica: true` para que la ventana de abrir el conteo muestre el valor elegido.
- **Pendiente.**
  1. Cliente: hecho (abajo, «GAN-12d, cliente»).
  2. GAN-E1 podrá abrir «Sin potrero» por instalación. GAN-12e (`potrero_obligatorio`): ver «GAN-12e hecho».

### GAN-12d, cliente (2026-12-22)

- *Abrir un conteo:* selector «Cómo se cuenta» (por finca o por potrero) con `ganaderia.conteos.alcance_predeterminado`.
- *Ficha:* «Contar por potrero» sale del alcance del conteo (no de las líneas) y se guarda con lo contado. «Sin potrero» es una
  opción del potrero que se elige a propósito (una fila sin elegir sigue siendo un error). El resultado y los faltantes dicen el
  potrero, y la confirmación del cierre explica qué se compara.
- *Manga:* «Separar por potrero» arranca según el alcance; los vistos sin potrero forman el corte «Sin potrero» (se quitaron el
  aviso y la exclusión de GAN-12c) y, si el sistema tiene ganado sin potrero y no se vio ninguno, entra en 0.
- *Reporte «Conteo contra el sistema»:* columna «Potrero» en cortes y faltantes cuando el conteo fue por potrero.

### GAN-12d, respuesta del representante del usuario (2026-12-22)

**Por qué se pregunta.** La revisión encontró dos faltas: no consta la revisión de las migraciones `0025` y `0026` por el `arquitecto-de-datos`, aunque la fila se marcó HECHO, y la `0026`, que deduce el alcance de los conteos guardados, no tiene prueba.

**Dictamen del experto-ganadero (resumen).** Correcto con ajustes:
- La regla de la `0026` calza con la práctica y no cambia: quien anotó potreros contó por potrero; sin líneas, o solo con líneas sin potrero, el conteo es por finca.
- Un conteo cerrado no gana faltantes ni cortes nuevos: es la constancia de lo que se vio ese día.
- Si la deducción fallara, saldrían como faltantes, con opción de darlos de baja, animales de potreros que nadie visitó. Acepta la gravedad «medio».
- Los conteos por potrero abiertos al migrar siguen la regla nueva, sin excepción.
- El conteo por potrero es control interno; según lo ya recogido en este diseño, la obligación oficial se refiere al establecimiento (no lo volvió a verificar).
- Su dictamen no sustituye la revisión del `arquitecto-de-datos`.

**Revisión del arquitecto de datos (2026-12-22).** Aprobadas las migraciones `ganaderia/0025_gan12d_alcance_del_conteo` y `0026_gan12d_alcance_de_los_conteos_guardados`, sin cambios. La `0025` agrega `alcance` con valor por omisión constante, `not null` y check, sin reescribir la tabla. La `0026` deduce `potrero` de las líneas con potrero; no es ambigua, porque desde GAN-12 el dominio rechazaba mezclar líneas con y sin potrero, y los conteos cerrados conservan sus líneas, su foto y el mismo criterio de faltantes. El dueño de la base la corre sin que la RLS lo filtre, así que cubre todas las empresas. Las políticas no cambian, `alcance` está entre las columnas que la aplicación puede actualizar, no hacen falta índices y el journal y los snapshots concuerdan. Fue por lectura del código y consulta de la base de desarrollo, que no tiene conteos: no ejecutó las migraciones ni las pruebas. Observación baja: la coherencia entre `alcance` y `parcela_id` la vigila solo el dominio; si un paso futuro (GAN-E1 o una importación) escribe líneas por otro camino, hay que reforzarla en la base. `parcela_id` nulo significa toda la finca en un conteo por finca y «Sin potrero» en uno por potrero.

**Decisiones.**

1. **La revisión del `arquitecto-de-datos` se hace antes de unir a main** y su resultado se anota en «GAN-12d hecho». Mientras falte esa revisión o la prueba de la decisión 2, la fila GAN-12d dice «programado; falta la revisión de migraciones y la prueba de la 0026», no HECHO.

2. **La `0026` lleva prueba en este paso.** Es una prueba de API que ejecuta el archivo SQL real como propietario, con la forma de `bancos-migracion-de-numeracion.api.prueba.ts`: crea los conteos, pone su alcance en `finca`, corre la migración y revisa:
   - **Cerrado por potrero, con aretes vistos**, un animal no visto en un potrero contado, otro en un potrero no contado y otro sin potrero: queda en `potrero` y solo falta el del potrero contado.
   - **Cerrado por finca, con aretes vistos**: queda en `finca` y faltan todos los no vistos, tengan potrero o no.
   - **Sin líneas**: queda en `finca`.
   - **Abierto por potrero, con ganado sin potrero**: queda en `potrero` y, al cerrarlo, «Sin potrero» entra con 0 contadas y las cabezas del sistema.
   - **En los cerrados**: líneas, cabezas contadas y foto idénticas antes y después de migrar.
   - *Cuidados.* El cierre actual ya agrega la línea «Sin potrero» en 0. Para imitar un conteo cerrado antes de GAN-12d, la prueba quita esa línea como propietario antes de tomar la comparación; si no, no comprueba la decisión 4 de «GAN-12d hecho». Debe haber aretes vistos, porque sin ellos la lista de faltantes sale vacía. No se registran movimientos con fecha atrasada entre las dos comparaciones, porque los faltantes se calculan al consultarlos.

3. **Conteos por potrero abiertos al migrar: sin excepción.** Al cerrarlos, «Sin potrero» entra con 0 si ese día había ganado sin potrero y nadie lo contó. La confirmación del cierre ya lo avisa, y el encargado puede contarlo antes o pasar el conteo a «por finca».

4. **Configurable:** `ganaderia.conteos.alcance_predeterminado` (`finca` por omisión, o `potrero`), que ya existe. Rige solo para conteos nuevos y la migración no la usa. **Fijo:** la deducción de los conteos guardados, la foto de los cerrados y el nombre «Sin potrero», porque son constancia de lo que ya se hizo y no una preferencia de la empresa. `potrero_obligatorio` sigue en GAN-12e, con `no` por omisión, y no frena este paso.

**Por qué.** Se mantiene lo decidido el 2026-12-15 (el arquitecto revisa la migración; no se recalcula nada cerrado) y el criterio del dueño de no cambiar registros ya hechos. Se sigue la recomendación del especialista. En los conteos abiertos el riesgo es bajo, así que basta el aviso, y todavía no hay clientes. No se escala nada al dueño: no hay dinero, riesgo legal ni cambio de una decisión suya.

**Para cerrar el paso.** Al cumplirse las decisiones 1 y 2, se quitan los pendientes 2 y 3 de «GAN-12d hecho» y la fila vuelve a HECHO.

## GAN-12e hecho (2026-12-22, servidor; sin migración)

`ganaderia.ubicacion.potrero_obligatorio` (respuesta del representante del usuario del 2026-12-15, decisión 3).

- **Configuración.** Sí/no, niveles empresa e instalación, `false` por omisión, `publica: true`.
- **Regla** (`dominio/potrero-obligatorio.ts`). Con la opción encendida, sin potrero se rechaza con `potrero_obligatorio`
  (400) y `detalles.campo`: `parcelaId` en el alta (formulario, Excel y compra) y `parcelaDeDestinoId` en el traslado, de
  animales sueltos o de un lote. En el Excel sale como error de la columna «Potrero».
- **Decisiones** (tomadas por quien programó, para lo que el diseño no dice).
  1. *El parto no se bloquea:* la cría hereda el potrero de la madre, aunque la madre no tenga. El nacimiento es un hecho que
     no se puede rechazar y el registro del parto no pide potrero.
  2. *No se toca lo ya registrado:* los animales que no tienen potrero siguen igual, y anular un traslado los devuelve a su
     ubicación anterior aunque fuera sin potrero.
- **Pendiente.**
  1. Con GAN-E1 la opción dirá «potrero o instalación obligatorio».

### GAN-12e, cliente (2026-12-22)

- *Un solo selector* (`componentes/potreros/CampoDePotrero.vue`) para el alta, «Mover» y la compra: con la opción encendida se
  marca como requerido, la opción vacía dice «Elija un potrero» y, si la finca no tiene potreros, explica que hay que crearlos.
- *Alta y compra:* sin potrero no se envía; el error sale en el campo y en un aviso (en el celular el botón queda lejos).
- *Mover:* el botón sigue deshabilitado y dice «Elija el potrero de destino».
- *Compra:* un solo «Potrero que los recibe» para todos los animales (opcional si la empresa no lo pide), que se manda como
  `parcelaId` en cada uno y sale en el resumen de confirmación. Repartirlos en varios potreros se hace después con «Mover».
- *Compra, avisos (revisión):* un aviso igual en varios animales (el potrero sin pastoreo) sale una sola vez en «Compra registrada».

## Respuesta del representante del usuario (2026-12-26): archivos de los papeles de respaldo (DETALLES-6)

Cambia la decisión 5 de «GAN-ARc hecho» **solo para los papeles de respaldo** (compra, venta, baja y traslado); los
archivos del fierro y los demás módulos siguen igual.

- Reemplazar, o tomar otra foto, con un archivo ya guardado pide confirmar: «Este papel ya tiene un archivo. Si lo
  reemplaza, el anterior se borra y no se puede recuperar.», con el botón «Reemplazar». El primer archivo se sube sin
  preguntar.
- Quitar un papel que tiene archivo agrega: «También se borra su foto o PDF, y no se puede recuperar.»
- **Caso raro anotado:** si se elige un segundo archivo mientras el primero del mismo papel todavía se envía, no pregunta
  (la lista aún no lo muestra); queda el último.

El dueño puede cambiarlas.

## GAN-Ea hecho (2026-12-27)

Plan: `docs/modulos/planes-2026-12-26/GAN-E.md`.

**Respuesta del representante del usuario (2026-12-26), GAN-E.** Primera entrega: ovejas, cabras, caballos, burros y
mulas por animal (E-a). Después, el núcleo de lotes (E-b1 a E-b8, con instalaciones al final) y luego cerdos y aves
(E-c); huevos y camadas van a continuación. Queda en «Después» de la lista de la primera finca: no le quita turno ni
espera a que un cliente lo pida. Ovejas, cabras y cerdos se llevan con arete o por cabezas, a elegir por lote; las
aves, siempre por cabezas. Tope diario de muertes y descartes sin causa: el mayor entre 0.5 % y 3 cabezas (aves), 1 %
y 2 (cerdos), y 0 (ovejas y cabras); se cambia por empresa, con motivo y auditoría. Si se pasa, toda la captura pide
causa. Quien anota muertes puede guardar también esas, pero solo muerte y eutanasia. Caballos, burros y mulas llevan
nombre o arete, y el cruce de caballo y burro nace mula. No se ofrece para granjas de postura hasta tener huevos. Fuera
de bovinos y búfalos se confirman los días de retiro de la etiqueta, también los de leche. La empresa que no cambia su
configuración sigue viendo solo bovinos y búfalos. Los reportes de lotes respetan las fincas del usuario. Sustituye de
§22.5 el lote «mixto» y la tabla `existencias_de_lote`. Nada se escaló al dueño, que puede cambiar cualquiera de estos
puntos.

Lo hecho:

- Catálogo: se manejan siete especies; por omisión, bovinos y búfalos. Categorías, destete (ovejas y cabras), edad de
  adulto de caballos, burros y mulas (`ganaderia.categorias.meses_de_adulto`), pesos típicos y razas (se siembran al
  habilitar la especie; no hay razas de mulas). Las migraciones de los pasos siguientes empiezan en `0029`.
- Reproducción: el padre es de la especie de la madre (a la yegua también la sirve un burro y la cría nace mula, que no
  queda en el lote de la madre); las mulas no se reproducen.
  La ventana de parto propone el último servicio posterior al parto anterior (se puede cambiar o quitar; con machos
  distintos elige la persona). El parto no exige ver al padre aunque esté en otra finca (su especie la da
  `ganaderia.especie_del_toro_del_servicio`, migración `0028`), y un aborto o un nacido muerto no exige manejar mulas.
- Compras: en caballos, burros y mulas cada renglón lleva también el nombre (arete o nombre).
- Sanidad: fuera de bovinos y búfalos se escriben los días de retiro de carne y, en ovejas y cabras, los de leche.
- Caballos, burros y mulas pueden ir solo con nombre; en listas y reportes sale el nombre donde iría el arete.
- Excel: la plantilla y la importación ofrecen solo las especies habilitadas.
- Pantallas: los textos de bovinos no cambian; con otras especies se nombran el padre y las crías según la especie.

Pendientes:

- Contador: V-E10 (muerte sin acta), faltante al cerrar un lote y V-E6 (caballo como activo fijo). No frenan.
- Los pesos típicos y las razas son estimaciones por cotejar y los pesos no se configuran por empresa.
- Con el padre escrito a mano (burro ajeno) la cría sale de la especie de la madre: no se puede marcar que es asnal.
- El destete de caballos y burros no cambia la categoría: se anota en observaciones.
- Siguen con palabras de bovino: el reporte de leche («A terneros»), el destino «Terneros» del control por animal, el
  secado, Pendientes («vacas») y el mensaje de la Manga cuando se eligen dos padres.
- El reporte de ganado ajeno (función de la base) no pone el nombre en lugar del arete.
- Una especie que no sea bovina y a la que se le borren todas las razas las vuelve a sembrar.

## GAN-Eb1 hecho (2026-12-27)

Servidor de E-b1 a E-b4 del plan `planes-2026-12-26/GAN-E.md` (manda sobre §22.5, que queda como historia).

Lo esencial:

- El lote dice cómo se lleva (`manejo`: por animal o por cabezas), de quién son las cabezas (`propiedad`, propietario y
  porcentaje) y su `linea_genetica`. Ovejas, cabras y cerdos a elegir; aves solo por cabezas; los demás, por animal. Con
  cabezas anotadas (aunque estén anuladas) ya no cambian el manejo ni la propiedad.
- `ganaderia.movimientos_de_lote` es el libro: el saldo se calcula y ningún día puede quedar negativo (dominio, bloqueo
  del lote y disparador diferido). No se borra: se anula. Cada línea guarda la finca de ese día.
- Muertes y descartes sin causa hasta el mayor entre un porcentaje y un mínimo de cabezas (aves 0.5 % y 3; cerdos 1 % y
  2; ovejas y cabras 0). Si se pasa, toda la captura va como baja con causa y los descartes en otra, con eutanasia. Los
  topes se cambian por empresa o instalación, con motivo y auditoría permanente.
- Las muertes sin causa, las entradas y los pasos se anulan en el lote; lo que es de una compra, venta o baja, en su
  documento. Un lote cerrado no admite movimientos: para anular se reabre.
- El retiro de carne es de todo el lote y viaja con las cabezas que se pasan a otro. Fuera de bovinos y búfalos se piden
  los días de la etiqueta. Vías nuevas: agua de bebida, aspersión y ocular.
- Compra, venta y baja van por líneas de lote o por animales, nunca los dos. La compra solo entra a lotes propios de su
  finca; la venta deja una baja por línea.
- Las funciones `cabezas_de_lotes_en_fecha` y `movimientos_de_lotes` devuelven toda la empresa: quien las lee cruza las
  fincas que el usuario ve (`CabezasDeLotesDrizzle`), con su prueba.

Cómo quedó oculto: `ganaderia.muertes.crear`, `ganaderia.lotes.anular` y las dos variables de topes llevan
`enPreparacion` (core): no salen en los roles que se arman ni en la configuración. Los roles con acceso total (dueño y
soporte) sí los tienen ya por la API, porque `permisosDe` no los filtra; nadie más puede recibirlos. No
hay menús ni pantallas. Las demás rutas usan permisos que ya existían: por la API se puede crear un lote por cabezas, y
solo en una empresa que haya habilitado ovejas o cabras.

Decisiones tomadas al programar:

- Las muertes con causa escrita salen como baja aunque no pasen el tope.
- Entradas a mano con `ganaderia.animales.crear`; pasar cabezas con `lotes.editar`; sanidad y bajas con sus permisos.
- Se pasan cabezas entre lotes de la misma finca, especie, propiedad, propietario y porcentaje.
- Un lote con movimientos no se elimina (se cierra); con cabezas no se cierra.
- El lote por cabezas todavía no se traslada de finca.
- Anular una aplicación no quita el retiro que ya se llevaron las cabezas pasadas: queda del lado seguro.
- Una fecha atrasada no deja atrás el retiro (revisión de GAN-Eb1): no se pasan cabezas con fecha anterior a una
  aplicación si el día de esta ya no habría en el lote las tratadas (`paso_antes_de_una_aplicacion`; la del mismo día
  viaja con ellas), y no se anota una aplicación con retiro de carne, ni llega uno con un paso, a un lote del que ya
  salieron cabezas mientras dura (`paso_sin_retiro`: se anula ese paso y se repite).
- Compra y venta de cabezas exigen `claveDeCaptura`, guardada en cada renglón del libro: repetirla devuelve el documento
  ya guardado. El reintento se reconoce por lote, fecha, categoría, cabezas y usuario, no por precio ni comprador.
  Con animales de arete no hace falta.

Pendientes:

- Al publicar (con las pantallas): quitar `enPreparacion`, dar `muertes.crear` a quien tenga `bajas.crear` y
  `lotes.anular` a quien tenga `bajas.anular` (en roles y en permisos directos) y textos de las variables.
- Columnas de manejo, propiedad y línea genética en Excel (E-b7).
- Cliente: la lista «En retiro», las aplicaciones y las fichas de compra, venta y baja deben mostrar el lote (llegan con
  `animalId` nulo); el reporte de retiros todavía no pone el código del lote donde iría el arete.
- E-b5 (conteo y traslado de lotes) y E-b6 (reportes, con la prueba de fincas de las dos funciones).
- Las migraciones de Ganadería de los pasos siguientes empiezan en `0032`.

## Compra de ganado: «Qué es» cada animal (2026-12-27)

El recorrido en navegador encontró que la pantalla no podía registrar ninguna compra: no pedía la categoría ni la fecha de
nacimiento, y el servidor exige una. Ahora cada renglón lleva «Qué es» (vaca, novilla, toro, novillo…), que ya dice el sexo;
«Agregar varios» la pone de golpe y Enter la repite. Novillo, capón y macho cabrío castrado se mandan ya como castrados. Al
cambiar de especie se elige de nuevo.

## GAN-Eb5 hecho (2026-12-27)

Servidor de E-b5, E-b6 y E-b7 del plan `planes-2026-12-26/GAN-E.md` y lo pendiente de `restos/GAN-Eb1.md`. Sin
migración (el libro ya tenía `traslado_id` y `conteo_id`, y las líneas de conteo su lote) y sin permisos nuevos.

Lo que se cerró de GAN-Eb1:

- Anular un paso (o una parte trasladada) se rechaza si las cabezas hacen falta para una aplicación del lote que las
  recibió, desde el día en que llegaron (`anulacion_sin_retiro`).
- Venta, consumo y donación de cabezas con fecha anterior a una aplicación que las necesitaba se rechazan
  (`salida_antes_de_una_aplicacion`). Con arete, no se sale antes de una aplicación vigente del animal
  (`baja_anterior_a_un_movimiento`). No se fuerza.
- Las tandas del mismo producto y día cuentan juntas.
- La baja de cabezas exige `claveDeCaptura`; la clave de una venta no sirve de reintento de una baja.
- Editar el lote lo bloquea antes de leer su historia.
- Cambiar de categoría dentro del lote no copia el retiro, y un paso ya protegido por un retiro igual o más largo no
  obliga a anularlo.

Traslado (E-b5):

- Solo entre fincas; dentro de la finca se pasan cabezas. Sin potrero; la guía que falta es un aviso. Clave obligatoria.
- Completo: cambia la finca del lote; la fecha no puede ser anterior a su último movimiento. En parte: `lineas` y
  `loteDeDestinoId` (lote por cabezas, abierto, de la finca de destino y del mismo dueño); se lleva el retiro.
- Después de un traslado completo no se anotan ni anulan movimientos de fecha anterior (`anterior_a_un_traslado`). El
  completo solo se anula si es lo último del lote (`traslado_no_es_el_ultimo`).

Conteo por lote (E-b5):

- La línea lleva `loteId`, sin potrero. El lote que no se cuenta aparece con 0 al cerrar.
- El faltante se confirma como baja y el sobrante (`POST /conteos/:id/sobrantes`, pide además `animales.crear`) como
  otra alta, ambos con `conteo_id`. No pasan de lo que falta o sobra, tampoco si ya se anotó por otro camino.

Reportes (E-b6) y ficha (E-b7):

- Existencias, movimiento, mortalidad, conteo y cierre de carga suman los lotes de las fincas visibles. La finalidad
  del lote hace de propósito (engorde, ordeño como leche, descarte; lo demás, cría). El descarte cuenta como muerte, las
  entradas a mano como otra alta y los pasos como reclasificación.
- Carga animal no suma los lotes (no tienen potrero): dice cuántas cabezas que pastan quedaron fuera. Ganado ajeno
  avisa que no incluye los lotes. «Retiros vigentes» escribe `Lote <código>` donde iría el arete.
- La ficha del lote trae `mortalidad`: muertes y descartes, más bajas por muerte, sobre lo que entró (sin los pasos
  dentro del mismo lote).
- El Excel de lotes lleva «Manejo», «Propiedad» y «Línea genética» solo si la empresa maneja especies que admiten
  cabezas.

Pendientes:

- Pantallas (E-b7 y E-b8) y, con ellas, publicar `muertes.crear`, `lotes.anular` y las variables de topes (con el
  reparto descrito en «GAN-Eb1 hecho»).
- En las pantallas: explicar la aplicación del mismo día que un paso y la del período cerrado, avisar de las tandas en
  días distintos, usar una clave nueva en cada captura y mostrar el estado del documento devuelto.
- El Excel no trae propietario ni porcentaje: un lote ajeno o en sociedad se crea en la pantalla.
- El reintento de compra o venta sigue sin comparar precio ni comprador (decidido en GAN-Eb1).

## GAN-Eb8 hecho (2026-12-27)

Pantallas de E-b7 y E-b8 del plan `planes-2026-12-26/GAN-E.md`. Se publican `ganaderia.muertes.crear`,
`ganaderia.lotes.anular` y las variables de topes; la migración `0032_gan_eb8_permisos_de_lotes` da los permisos, en
roles y en permisos directos, a quien tenía `bajas.crear` y `bajas.anular`. La siguiente de Ganadería es la `0033`.

Lo que se decidió:

- «Muertes del día» tiene ruta y menú propios: tocar el lote, escribir los números y guardar, sin confirmación y con el
  resumen a la vista. La causa se pide solo cuando el servidor dice que se pasó el tope. El menú no sale en una empresa
  sin especies de cabezas.
- Cada captura lleva una clave nueva; reintentar lo mismo (se cayó la señal) repite la clave.
- La ficha de un lote por cabezas cambia los botones de animales y pesos por saldos, mortalidad, libro con anular,
  entrada, pasar, aplicar, vender, dar de baja y llevar a otra finca.
- Compra, venta y baja ofrecen «Cabezas de lotes» solo si hay lotes por cabezas. La manga no los ofrece.
- El conteo deja contar por lote y confirmar cada faltante (baja) o sobrante (alta).
- El menú puede mirar una variable de la sesión (`FiltroMenu.config`, en el core del cliente).
- (Corrección de la revisión) La ficha de un lote por cabezas muestra «En retiro» y las aplicaciones del lote, con
  anular o eliminar según permiso (`GET /ganaderia/aplicaciones?loteId=`), y los pesos del lote: se pesa una muestra,
  así que la casilla de cabezas pesadas queda vacía.
- (Corrección de la revisión) «Muertes del día» vacía el formulario solo al cambiar de lote y después de guardar; el
  saldo que llega tarde solo propone la categoría si hay una sola.
- Se corrigió en el servidor un fallo de GAN-Eb5: anular un traslado de animales ya movidos respondía
  `lote_fuera_de_la_vista` en vez de `traslado_no_es_el_ultimo`.

Pendientes:

- Eliminar o anular la aplicación de un lote no quita el retiro que ya se llevaron las cabezas pasadas a otro lote:
  hay que anular ese paso y anotarlo de nuevo (las confirmaciones de eliminar y de anular lo dicen).
- «Muertes del día» pide además `ganaderia.lotes.ver`; la migración no lo reparte. Quien tenía `bajas.crear` sin ver
  lotes no ve el menú.
- El Excel sigue sin propietario ni porcentaje.
- Falta la prueba de punta a punta en el celular (GAN-EQA) y que el agrónomo y el ganadero vean las pantallas.
- E-b9 (instalaciones) se hizo después: ver «GAN-E-b9 hecho».

## GAN-E-b9 hecho (2026-12-27)

E-b9 del plan `planes-2026-12-26/GAN-E.md` (manda sobre la tabla `instalaciones` de §22.5: sin código, especies ni
área, como pidió el dictamen: «solo finca, nombre, tipo y capacidad, ligadas al lote»). Migración
`0033_gan_eb9_instalaciones`; la siguiente de Ganadería es la `0034`.

Lo esencial:

- `ganaderia.instalaciones`: finca, nombre (no se repite en la finca), tipo (corral, galpón, porqueriza, maternidad de
  cerdas, precebo de lechones, aprisco, caballeriza, establo, otro), capacidad opcional (máximo 1,000,000) y activa. RLS por empresa y por finca, como potreros.
- Permisos `ganaderia.instalaciones.{ver,crear,editar,eliminar,importar,exportar}`: ninguno se reparte; los tiene el
  acceso total. Soporte crea, edita, elimina e importa (es configuración). Excel del generador.
- `lotes.instalacion_id`, con llave compuesta (instalación, empresa, finca). Se elige en el formulario del lote y se ve
  en su ficha y en la lista. Si la finca no tiene instalaciones, el formulario no muestra el campo.
- Pasarse de la capacidad solo avisa (formulario del lote, ficha y lista de instalaciones). Se cuentan las cabezas de
  los lotes abiertos.
- Al trasladar de finca un lote completo (con animales o por cabezas), la instalación se vacía y queda en la auditoría
  del traslado (`ganaderia.traslados`, `quitar`). Trasladar una parte no la toca.

Decisiones tomadas al programar:

- Con lotes abiertos no se elimina ni cambia de finca (`instalacion_con_lotes_abiertos`); tampoco si la usó un lote que
  ya se cerró (`instalacion_con_historia`): es historia y la llave lo impide. En ambos casos se puede inactivar.
- Solo se elige una activa de la finca del lote; el lote que ya la tenía la conserva aunque se inactive.
- Quien registra o corrige lotes la elige desde los catálogos de Ganadería, sin `instalaciones.ver`.
- Anular un traslado entre fincas devuelve el lote sin instalación (no se restaura la de antes: se vuelve a elegir).
  Si en la finca de destino le habían puesto una, se quita y queda anotada. La ventana de anular lo dice cuando el lote
  la tiene o la dejó, y «Mover» avisa que la deja. Anular un traslado dentro de la finca no la toca.
- **«Potrero obligatorio» no cambia.** «GAN-12e hecho» decía que con instalaciones la opción sería «potrero o
  instalación obligatorio», pero eso suponía la instalación en el animal (§22.5). Aquí solo la lleva el lote, y el
  alta y el traslado de animales no tienen dónde decirla.
- La confirmación de anular la aplicación de un lote dice lo mismo que la de eliminar sobre las cabezas ya pasadas; la
  de un animal ya no habla de otros lotes.

Pendientes:

- Instalación del animal (`animales.instalacion_id`) y, con ella, «potrero o instalación obligatorio» y el conteo por
  instalación. No tienen paso.
- El Excel de lotes no trae la instalación: se elige en la pantalla.
- El lote que se mueve a un potrero de la misma finca conserva la instalación.
- No hay historia de en qué instalación estuvo un lote: solo la actual y, en la auditoría del traslado, la que dejó.
- Falta verlo en el celular (GAN-EQA) y que el ganadero y el agrónomo revisen los tipos.

## GAN-E-c1 hecho (2026-12-27)

E-c1 del plan `planes-2026-12-26/GAN-E.md`. Sin migración (los `check` ya admitían las nueve especies) ni permisos
nuevos.

Lo esencial:

- «Cerdos» y «Aves» se marcan en Configuración, con «todavía sin reproducción» y «todavía sin huevos ni su retiro» al
  lado. Ninguna empresa las trae marcadas: quien no las marca no ve nada nuevo.
- Cerdos: con arete o por cabezas, a elegir por lote. Con arete las categorías son primeriza, cerda y verraco, y se
  proponen solas (cerda si ya parió; el castrado no se propone). Lechón, destetado y cerdo de engorde, solo por
  cabezas. Aves: solo por cabezas (`especie_sin_animales` si se intenta registrar una).
- Cerdas: servicio, diagnóstico, parto, secado y destete se rechazan con `especie_sin_reproduccion` (o el del destete)
  y el mensaje dice que los lechones se anotan en su lote. La pantalla no ofrece la pestaña Reproducción ni las
  actividades de reproducción de la manga si ninguna especie de la empresa la lleva.
- Topes, saldos, muertes, compra, venta, traslado, conteo y reportes son los de los lotes (GAN-Eb1 a Eb8). Los valores
  de los topes no cambian; la base del tope diario cuenta de los pasos y traslados solo lo que entró neto ese día, para
  que trasladar el lote o ir y volver entre lotes no suba el cupo sin causa.
- Razas iniciales de cerdos (por cotejar); las aves no llevan raza (el lote dice la línea genética).

Decisiones tomadas al programar:

- No se agregaron pesos típicos de cerdos ni de aves: solo sirven para la carga del potrero y ninguno pastorea. La
  carga lo lee del catálogo, ya no de una lista propia.
- Fuera de las especies que se ordeñan no queda retiro de leche, aunque el producto del catálogo lo traiga (también en
  caballos, burros y mulas) y la pantalla no lo pregunta.
- Un lote de ordeño, solo de una especie que se ordeña. El propósito «Leche» y «Doble propósito» tampoco se ofrecen en
  las demás (en animales solo lo cuida la pantalla).
- El menú mira las especies de la empresa: sin ninguna que se ordeñe no salen el ordeño ni el balance de leche; sin
  ninguna con animales (solo aves), el hato, los animales, razas, fierros, las mangas y Pendientes; sin ninguna que
  pastoree, Potreros y Carga animal; sin reproducción, los indicadores reproductivos.
- El Excel de lotes importa un lote de aves aunque no diga el manejo, y el de razas ofrece las especies de la empresa
  (antes solo bovinos y búfalos).
- No hay concepto de ingreso ni supuesto de FEL atado a bovinos en la venta de Ganadería: solo se liga a la factura del
  Libro de ventas. Impuestos y retenciones no se tocaron.

Pendientes:

- Huevos y su retiro (registro diario) y camadas de cerda: no se ofrece para postura ni como manejo reproductivo de
  cerdas.
- Un cerdo de engorde o un castrado con arete no tiene categoría propia: llévelo por cabezas.
- «Potrero obligatorio», si la empresa lo enciende, también lo pide al cerdo con arete.
- La pantalla Pendientes conserva sus listas y palabras de hato aunque la empresa solo tenga cerdos.
- Contador (GA-2): V-E10 y el faltante al cerrar un lote; los avisos fiscales de las bajas son los generales.
- Que el ganadero coteje razas de cerdo y vea las pantallas; falta el recorrido en celular (GAN-E-c2).

## Huevos y camadas: decisión (2026-12-27)

Plan completo en `docs/modulos/planes-2026-12-26/GAN-HC.md`.

> **Respuesta del representante del usuario (2026-12-27), huevos y camadas.** Primero huevos y después camadas de cerda, apoyados en `movimientos_de_lote`; sustituye lo de §22.6 sobre registro diario, producción y entregas de huevo, retiros por especie y destete. No son para la primera finca: antes va el precio escrito al vender, y lo que falte del Bono 14 va antes de las camadas. «Muertes del día» pasa a «Registro del día» solo si la empresa tiene aves o cerdos. Los huevos llevan existencia por finca, con venta por cartón, docena, unidad o caja, casa, regalo, quebrados y conteo; así se cumple GP-20 = a con otra forma de guardarlo. Vender más de lo anotado avisa. En retiro, y hasta 30 días después (configurable, con motivo), se bloquea lo que pase de lo libre, también un sobrante de conteo, y solo se fuerza con permiso y motivo. Los huevos ajenos van aparte. El galponero anota casa y quebrados sin ver precios. Una aplicación atrasada se acepta aunque el mes esté cerrado, y el balance lo avisa. El alimento de bodega sigue en Suministros. La liga con la factura y los eventos esperan a GA-2. En cerdas entran servicio, diagnóstico, parto a un lote existente, destete de una cerda por captura, anulaciones, pendientes y tres cifras en la ficha. El destete no se cuadra por camada: manda el saldo del lote y nada se ajusta solo. Los lechones no llevan tope propio por ahora. Quien no tenga estas especies no ve cambios. Nada se escaló al dueño, que puede cambiar cualquiera de estos puntos.

## DETALLES-10 hecho (2026-12-27)

Hallazgos del recorrido en celular (GAN-E-c2). Migración `ganaderia/0034_razas_sembradas`; sin permisos ni rutas nuevos.

Decisiones:

- **Mortalidad (sustituye el «promedio de cabezas» de §13):** muertes entre las cabezas que había al empezar el período
  más las que entraron en él, para lotes y para el hato con arete, con la misma función que la ficha del lote
  (`porcentajeDeMortalidad`). No pasa de 100 %. Lo que el mismo día sale y entra en el mismo corte (de un lote a otro,
  de una finca a otra) no cuenta como cabezas nuevas; una ida y vuelta en días distintos sí cuenta las dos veces y baja
  un poco el porcentaje. El reporte y el Excel dicen la base.
- **Entradas a mano:** ningún motivo se propone. «Nacieron» solo en categorías de cría (ternera, ternero, lechón,
  cordera, cordero, cabrita, cabrito, potranca, potro, cría de burro, muleto y, en aves, pollo de engorde, pollita y
  otra ave); el servidor lo exige. El motivo se llama «Inventario inicial (ya estaban en la finca)» y va de primero.
- **Razas:** la lista sugerida de una especie se da la primera vez que se leen las razas (pantalla Razas, listas para
  elegir o Excel de animales) y queda anotado en `razas_sembradas`, así que lo borrado no vuelve. La migración marca las
  especies que ya tenían razas o que borraron alguna. Quien habilita búfalos después de tener razas de bovinos ahora
  también recibe las suyas.
- **Complicación del parto:** no se ofrece donde nadie pare (machos, crías, engorde, mulas y aves). Es solo de la
  pantalla: el servidor la sigue admitiendo.
- **Muertes del día:** no salen los lotes sin cabezas hoy (ningún día anterior admitiría una muerte suya) ni, al elegir
  un día pasado, los que todavía no habían empezado.

Pendientes:

- Un nacido muerto o la cría que muere al nacer no puede llevar la causa «parto» desde la pantalla: se anota con «Otra».
- El aviso al anular una compra o venta de lotes desde su ficha todavía dice «animales».
- Muertes del día no mira las cabezas exactas de un día pasado: un lote que ese día estaba vacío por entradas
  posteriores sale en la lista y el servidor rechaza la muerte.


Tres precisiones del plan que acompañan la decisión: los días de retiro de huevos se guardan junto con su fecha; una
aplicación con retiro de huevos no se elimina, se anula; y el tope del resguardo descontará lo que ya salió (GAN-H3).

## GAN-H1-H2 hecho (2026-12-27)

- **H1.** Las aplicaciones a lotes de aves piden los días de retiro de huevos de la etiqueta (0 no es «sin contestar»).
  Es obligatorio salvo en un lote que solo ha tenido pollo de engorde o gallos; bovinos, cerdos, ovejas y engorde se
  aplican como antes. El retiro viaja con las aves en pasos y traslados.
- **H2.** `ganaderia.registros_diarios`: huevos buenos, sucios y rotos, alimento y observaciones; varias recogidas al día
  se suman; no se edita, se anula o se corrige con otra. Las muertes van al libro del lote con la misma clave de captura,
  en la misma transacción. La función `ganaderia.huevos_recogidos` da lo recogido por finca, lote y día con su retiro.

Decisiones tomadas al programar:

- `ganaderia.sanidad.anular` ya no exige Inventarios: sin él no habría cómo corregir una aplicación con retiro de huevos.
- Para anotar huevos hacen falta ponedoras (pollas, gallinas u otra ave) ese día o al cierre del anterior.
- Las muertes solas no son un registro: se anotan por «Muertes del día». Junto con huevos o alimento exigen además
  `ganaderia.muertes.crear`. Corregir exige poder anular, y no anula las muertes ya anotadas.
- Un lote con registros, aunque estén anulados, no se elimina; su fecha de inicio y de cierre los respetan.
- Los permisos `ganaderia.registros-diarios.*` quedan en preparación (ningún rol los recibe) y la finalidad «Postura» la
  acepta el servidor pero no se ofrece ni en pantalla ni en Excel; siguen los avisos de que aún no se llevan huevos.

Pendientes:

- H3: el candado por finca (regla 16) al anotar o anular registros con huevos y aplicaciones con retiro de huevos; el
  aviso de cuánto queda en negativo al anular; la regla 20 (cuántos huevos cambian por una aplicación atrasada).
- H3 o H4: avisar de las aplicaciones recientes a aves sin el dato de huevos (regla 22).
- H6: repartir los permisos (considerar dar `sanidad.anular` a quien tiene `sanidad.eliminar`), ofrecer «Postura» en la
  pantalla y en el Excel de lotes, y el retiro de huevos en «Retiros vigentes».

## ALTA-GANADO hecho (2026-12-27)

Sin migraciones, tablas, permisos, rutas ni pantallas nuevas.

> **Respuesta del representante del usuario (2026-12-27): alta del hato y uso diario de la finca con cerdos y reses.** (1) El arete sigue obligatorio en reses; la que no tiene entra con número provisional SA-001 marcado en el animal, explicado en pantalla y Excel, y se corrige la ayuda que decía «déjelo vacío». (2) La medicina puesta antes del alta se anota con la fecha del alta, los días de retiro que faltaban, la fecha real en el motivo y sin descontar bodega; el mensaje de error lo explica y no se crea un «retiro vigente» aparte. (3) La categoría vacía se rechaza, en Excel y formulario, cuando la edad no basta: hembra que pudo haber parido o macho entero que pudo ser toro; en terneros y destetes se sigue proponiendo. (4) El caporal anota muertes solo en lotes por cabezas, con `ganaderia.muertes.crear` y `ganaderia.lotes.ver`, que ya existen; no recibe `ganaderia.bajas.crear`; la muerte de una res y todo robo, extravío, consumo o donación los registra la dueña. (5) No se agrega otra respuesta a «¿En qué se trabaja?»: el empaque de la cosecha va en «En una siembra», y se reabre si un cliente tiene otra producción. Principios: lo más pequeño que no dé cifras malas, control donde se pierde dinero y no frenar el arranque por lo que tiene salida manual. Nada se escaló; el dueño puede cambiarlo.

Lo hecho:

- Arete: ayuda del campo, error del servidor y nota en la hoja de instrucciones del Excel.
- Medicina antes del alta: el error de la aplicación a un animal y el del lote que ese día tenía 0 cabezas explican cómo
  anotarla. Con un lote que tenía menos cabezas se sigue diciendo cuántas.
- Categoría: la regla está en `dominio/categoria-que-se-pide.ts`, así que vale para el formulario, el Excel y la compra
  de ganado. Opción del formulario y nota del Excel.
- Muertes del día: ayuda bajo «Descartes» y descripción de la ventana. Una prueba revisa que con solo muertes y ver
  lotes no se registran bajas.
- Planilla (detalle en `lista-primer-cliente-finca.md`, guía de labores): con Ganadería, el destino «Producción» se lee
  «Con los animales»; «Traer las labores de Cultivos» nombra las que se saltó; la labor enlazada aclara lo de los
  potreros; ayuda de «En una siembra».

Decisiones tomadas al programar:

- Sin Inventarios, los errores de la medicina no nombran la bodega.
- Se pide la categoría solo con las propuestas que nombró el representante (novilla, primeriza, borrega, cabra de
  reemplazo y torete). En cerdas, toda hembra sin parto registrado es primeriza, así que siempre se escribe.
- La opción del formulario dice «terneros y destetes» en reses y «crías y destetes» en las demás especies.
- En la lista de labores, el destino solo se muestra en las de los animales. En el selector «Destino» (sin Cultivos),
  «Producción» se lee «Con los animales» con Ganadería.

Pendientes:

- Que `agronomo-guatemala` dé el visto bueno a la ayuda de «En una siembra».
- `seguridad` coteja las claves del rol Caporal.
- Borrego, macho joven y los equinos se siguen proponiendo por la edad.
- Verlo en la aplicación y en el celular.

## GAN-C-s hecho (2026-12-28)

El servidor de C1 y C2 de `planes-2026-12-26/GAN-HC.md`; las consultas de ese día están al final de ese documento.

- **C1.** La cerda se sirve (dos dosis del mismo celo, hasta 5 días, son un servicio; `otroCelo` confirma otro) y pare una
  camada: los vivos entran como lechones a un lote de cerdos de su finca y dueño. `POST /ganaderia/camadas`. El
  nacimiento no se anula desde el lote; anular el parto exige ver todas sus filas y que alcance el saldo.
- **C2.** `ganaderia.destetes_de_camada`, uno vigente por parto: pasa los lechones a `destetado`, en el mismo lote o en
  otro, con sus retiros. `POST /ganaderia/camadas/destetes` y `…/:desteteId/anulacion`. Con cero lechones pide «murieron»
  o «vendidos o pasados» (columna `sin_destetados`). Anular el parto exige anular antes el destete.
- **Cifras.** La ficha da nacidos vivos, destetados, días de destete a servicio y la ganancia diaria por camada; el libro
  del lote, la mortalidad de lactancia.
- **Pendientes.** Repite celo (18 a 24 días), diagnosticar hasta los 40, parto 7 días antes, por destetar (desde los días
  configurados hasta el mayor entre 60 y esos días más 30) y destetada sin servir (7 a 45).

Decisiones tomadas al programar:

- El destete no cambia la categoría de la cerda ni se cuadra contra lo nacido: manda el saldo del lote.
- Con «vendidos o pasados» los destetados quedan sin dato, nunca 0.
- Un parto de cerda sin nacidos vivos la deja vacía y no abre camada.
- El aviso `cerda_lactando` al servir vale hasta 60 días del parto sin destete.
- Las cerdas salen de los indicadores del hato; con eso el rótulo «Crías vivas por vientre» ya no lo usaba ninguna
  especie y se quitó (con su prueba).

Pendientes:

- C3: pantallas, textos de `composables/especies.ts` y `pestanas-de-la-ficha.ts`, «Aplastado» en un toque, «Vender
  lechones» (con la ayuda «Anote primero el destete y después la venta») y «¿Repitió celo?».
- Días de destete de los cerdos: decidido en 28 (GAN-C-r).
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- La servida sin diagnóstico ni parto sigue en «Partos próximos», atrasada: el plan no le puso fin.
- GA-2: el nacimiento por camada publica `animales_dados_de_alta`; el manual de un lote no.

## GAN-C-t hecho (2026-12-28)

Las pantallas de C3 (`planes-2026-12-26/GAN-HC.md`, con las consultas de su §12). Nada de camadas aparece si la empresa no
maneja cerdos.

- **Parto:** se escribe solo «Nacidos vivos»; la cerda, el día y el lote único ya vienen. Muertos, momias, peso, tipo y
  servicio van en «Más».
- **Destete:** se escribe «Cuántos destetó»; muestra los nacidos vivos y los lechones del lote, sin proponerlos. Con 0 pide
  «Murieron todos» o «Ya los vendí o los pasé». Conserva día y destino para la siguiente cerda y, al guardar, ofrece
  «Vender lechones» en el mismo aviso.
- **«Crear lote»** abre el formulario de siempre encima de la ventana, ya lleno (cerdos, por cabezas, finca y dueño), y deja
  el lote elegido.
- **Pendientes:** «¿Repitió celo?» («No, sigue cargada» confirma y anota preñada con los días desde el último servicio; «Sí,
  repitió» abre el servicio), camadas por destetar y destetadas sin servir. El parto de una cerda abre la camada.
- **Ficha:** sin «Secar»; tres cifras (solo con dato), partos con su destete y anulación de ambos. El padre se llama
  «verraco».
- **Mismo celo:** el sistema pregunta «¿Es otro celo?»; con «No, es el mismo» no se guarda nada (también en la Manga).
- **Lote:** la línea de una camada lleva «Ver la cerda» en vez de «Anular», y se muestra la mortalidad de lechones.
- La Manga sirve y palpa cerdas; su destete sigue siendo solo cría por cría. El reporte de indicadores del hato no se
  ofrece a quien solo tiene cerdos.

Comprobado en el navegador a 360 px, claro y oscuro, con una finca de reses y cerdas: sin desplazamiento horizontal.

Pendientes:

- Días de destete iniciales de cerdos: decidido en 28 (GAN-C-r).
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- Tras «Pasar a la madre a Cerda», el encabezado de la ficha no se refresca hasta volver a entrar (ya pasaba con las vacas).
- El servicio de una cerda ofrece «Transferencia de embrión», que casi no se usa en cerdos.
- Recorrido del `experto-ganadero` y de `pruebas-qa` al publicar C.

## GAN-C-r hecho (2026-12-28)

Cierre de las camadas antes de publicarlas (`planes-2026-12-28/restos/GAN-C.md`).

Respuesta del representante del usuario (2026-12-28): el destete de cerdos empieza en 28 días y no en 21, como recomienda
el experto-ganadero, por ser más cercano al traspatio; cada empresa lo cambia. El mínimo de 135 días entre partos no
cambia. Nada se escaló al dueño; falta preguntarle a qué edad destetan en su finca.

Decisiones:

- El estado y «Destetada sin servir» miran solo el destete de la camada del último parto. No se rechaza anotar tarde el
  destete de una camada anterior.
- «Parto próximo» no usa un servicio anterior al último parto, y la servida sin diagnóstico sale 20 días después de la
  fecha probable.
- La ficha muestra «Destetados: 8 de 10»: contra los nacidos de las camadas que tienen ese dato. Los días de destete a
  servicio son los de la última camada destetada, solo si el servicio fue antes del siguiente parto; si a una camada
  posterior ya la sirvieron lactando, no hay dato.
- El destete ofrece los lotes de cerdos de la finca y el dueño de la cerda, y siempre el de la camada. El servidor rechaza
  sacar los lechones de otro lote de otro dueño. En todo paso entre lotes, el dueño se compara por id cuando ambos lo
  tienen.
- Si el lote de la camada no sale, se dice si está cerrado, si el usuario no tiene acceso o si sigue abierto en otra finca
  que la cerda; solo cuando está cerrado se propone otro.
- «Murieron todos» avisa cuántos lechones quedan en el lote; avisa y deja guardar.
- A las cerdas no se les ofrece «Transferencia de embrión» (ficha, Pendientes y Manga).

Comprobado en el navegador a 390 y 1366 px (servir, repetir celo, parir, «Aplastado», destetar con el lote cerrado, ir a
vender, anular destete y parto, Manga con reses y cerdas, y una empresa sin cerdos).

Pendientes (vistos al recorrer, no se arreglaron):

- La confirmación «Pasar a la madre a Cerda» muestra la fecha como 2026-12-28 y no como dd/mm/aaaa.
- Anular un parto cuyos lechones pasaron a otro lote y cuyo lote se cerró responde «El lote está cerrado: reábralo
  primero», sin decir cuál ni que además hay que anular el paso.
- El servidor no rechaza una transferencia anotada a una cerda por la API.
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- Recorrido del `experto-ganadero` al publicar C.
