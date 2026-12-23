# MOD-VIS: lo que se ve con un módulo apagado (estudio del 2026-12-23)

Pedido del dueño: «hay cosas que por ejemplo en cultivos no se deberían de mostrar si no tiene algún módulo activo como el de ganadería». Dos partes: el plan y el dictamen del agrónomo, que manda en lo de campo.

# Parte 1

# MOD-VIS: mostrar solo lo que sirve con los módulos activos

**Raíz:** `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b`. Abreviaturas: `cli/` = `cliente/src/modulos/`, `srv/` = `servidor/src/modulos/`.

**Alcance de la revisión**
- Solo lectura: no modifiqué nada ni corrí pruebas o tsc.
- Ningún grupo vino en null: cultivos, campo, comercio, dinero, oficina y núcleo.
- Verifiqué leyendo código, no en pantalla. Leí casi todo en el commit 497392b1. La rama avanzó después a bdad57c5, solo con documentos.
- **No abiertos:** las columnas de moneda de `cheques-caducos.columnas.ts:54,56`, `intereses.columnas.ts:100`, `saldos-por-cuenta.columnas.ts:119`, `contrasenas-por-pagar.columnas.ts:102,113` y `cheques-posfechados.columnas.ts:93`. Tampoco la consulta del servidor que da las entradas de «Costo adicional».

**Conclusión.** El menú, las rutas y `sesion.puede()` ya ocultan el módulo apagado completo. Falla lo que vive dentro de un módulo activo y necesita otro: permisos, variables, botones, textos, columnas de Excel y catálogos sembrados. El ejemplo del dueño existe: Cultivos siembra siempre los destinos «Silo» y «Forraje verde» y la labor «Picado y ensilado», haya o no Ganadería.

---

## 1. Confirmados, por módulo

«Req.» = marcar con `requiereModulo` (parte 3). «Neutro» = quitar el nombre del módulo. «(leve)» = solo texto o casi no se ve.

### Cultivos

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `srv/cultivos/dominio/catalogos-iniciales.ts:16,44,48` | ganaderia | Pasar rubro «Ensilado», labor «Picado y ensilado» y destinos «Silo» y «Forraje verde» a una lista de forraje. En `aplicacion/casos-uso/semillas/sembrar-catalogos-de-cultivos.ts`, sembrarla con marca propia `reclamar('forraje')` solo con Ganadería activa. Inyectar los módulos activos en `composicion/semillas.ts`. No pide migración: `catalogo` es texto sin restricción. Si Ganadería se activa después, se agrega sola. **Agrónomo primero.** |
| `cli/cultivos/modulo-de-campo.ts:86-94,163-170` Depreciación | activos-fijos | Req. en ruta y menú |
| `modulo-de-campo.ts:41-49,126-133` y `paginas/ListaDeAsignaciones.vue:22` Asignar costos | libro-de-compras y bancos (los dos) | `conAlgunModulo: ['libro-de-compras','bancos']` |
| `componentes/asignaciones/TarjetasDeBandeja.vue:41,50`; `TarjetasDeAsignaciones.vue:23` | igual | Nombrar solo el activo; sin ninguno, llevar a Renta en especie |
| `componentes/repartos/TarjetasDeRepartos.vue:29` | igual | Solo el texto del vacío |
| `componentes/labores/MasDatosDeLabor.vue:21` | activos-fijos | Título según `maquinas` |
| `componentes/cosechas/GuiaDeSubproductoTrasCierre.vue:24-45`; `srv/cultivos/dominio/errores-de-cosechas.ts:55,118,138` | cuentas-por-cobrar | «Véndalo directo como otro ingreso, sin pasarlo por la bodega» |
| `composables/configuracion/reglas-de-subproducto-tras-cierre.ts:10,14` | contabilidad / ventas | Frase de Contabilidad solo si está activa; quitar «en Ventas» |
| `srv/cultivos/configuracion.ts:179` / `:195` | activos-fijos / contabilidad | Req. |
| `srv/cultivos/configuracion.ts:25` `cultivos.jornales.origen` | — | Ocultarla hasta PL-11 (ya decidido; nadie la lee) |
| `srv/cultivos/modulo.ts:147-154` y `:81-84` (iniciar-produccion, retirar) | activos-fijos | Req. |
| `srv/cultivos/aplicacion/reportes/`: `reportes-de-campo.ts:41,70`; `secciones-comunes.ts:15-25`; `reportes-de-lotes.ts:47-62,88-94`; `notas-de-alcance.ts:10` | varios | No emitir la sección ni la nota si el acceso es `modulo_apagado` (`http/vista-de-reportes.ts` ya lo da); textos neutros |
| `cli/cultivos/composables/ciclos/edicion-de-ciclo.ts:19` «Campaña» | activos-fijos | No ofrecerla sin una plantación en producción. Alcance mayor: parte 2 |
| (leves) `cli/cultivos/textos.ts:93`; `catalogo-de-reportes.ts:49`; `errores-de-labores.ts:144` + `http/exigir-activos-fijos-para-cargar.ts:9`; `reportes-de-costos.ts:84`; `preparar-cierre.ts:192`; `errores-de-saldo-inicial.ts:95,115`; `hallazgos-de-carga-inicial.ts:51`; `configuracion-de-cosechas.ts:31,41`; ejemplos con silo en `VentanaDeDivision.vue:36,97`, `PanelDeDivisiones.vue:26`, `configuracion.ts:157` | varios | Neutro |

### Ganadería y Parcelas

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `cli/ganaderia/suministros.ts:8-26`; `paginas/FichaDeLote.vue:69`; `VentanaDeSuministro.vue:33`; permisos `srv/ganaderia/modulo.ts:153-162` | inventarios | Req. en menú, botón y permisos de escritura |
| `SanidadDelAnimal.vue:83` | inventarios | Req. en `ganaderia.sanidad.anular` (solo sirve para lo que descargó inventario) |
| `CamposDeProductoSanitario.vue:58`; `obtener-catalogos.ts:47`; `detalles-de-producto-sanitario.ts:20`; `productos-sanitarios.columnas.ts:24-32` | inventarios | Ocultar campo, detalle y columna si no hay dato |
| `paginas/FichaDeCompra.vue:46,79` (`FacturasDeLaCompra.vue`); `CamposDeCompra.vue:113`; `cli/ganaderia/textos.ts:91`; `ListaDeCompras.vue:38`; `reportes-de-operacion.columnas.ts:148`; `permisos-de-salidas.ts:12` | libro-de-compras | Ver solo con el módulo activo o con líneas ya ligadas; texto neutro |
| `PendientesDeSalidas.vue:31-70`; `DocumentoDeLaVenta.vue:36-86`; `VentanaDeLigaDeVenta.vue:26`; `ListaDeVentas.vue:37,46`; `insignias-de-salidas.ts:9`; `detalles-de-salidas.ts:71`; `registrar-venta.ts:14-18,48`; `CamposDeVenta.vue:79`; `textos.ts:70`; `srv/ganaderia/configuracion.ts:160` | libro-de-ventas y cuentas-por-cobrar (los dos) | Una función `hayDondeLigarVentas(moduloActivo)`. **Conservar el recordatorio legal** |
| `vista-de-salidas.ts:62,84,91-92`; `definiciones-de-reportes.ts:115`; `reportes-de-operacion.columnas.ts:55` | igual | Columna y nota condicionales |
| Parcelas: `CamposDeContrato.vue:74`; `VentanaDeCuota.vue:39`; `textos.ts:14`; `ListaDeParcelas.vue:64`; `srv/parcelas/modulo.ts:15` | ganaderia y otros | Neutro (quitar «potreros») |

### Ventas y cobros

| Archivo y línea | Falta | Cambio |
|---|---|---|
| Menú: Depósitos `cobros-del-modulo.ts:67`, Caja `modulo.ts:81`, Turnos `rutas-de-turnos.ts:20`, Cobro en caja `pagos-en-caja-del-modulo.ts:27`, Conceptos de caja `rutas-de-ventas.ts:124` | bancos | Req. bancos; las cuatro de caja, además `requiereFuncion: 'cuentas-por-cobrar.funciones.caja'` |
| `ListaDeCajas.vue:45,58`; `CamposDeControles.vue:46-77` | bancos | Ocultar |
| `CamposDeControles.vue:80,90` | inventarios | Ocultar |
| `edicion-de-funciones.ts:36-43` + `InterruptoresDeFunciones.vue:16` | bancos / inventarios | Ocultar el interruptor si no se puede encender y está apagado; que `RevisorAlEncender` rechace existencias sin Inventarios |
| `ListaDeProductos.vue:48`; `FiltroDeProductos.vue:11`; `detalles-de-producto.ts:22,25`; `CamposDeProducto.vue:73`; `productos.columnas.ts:8,21,30` | inventarios | Usar `tiposDisponibles`, que ya existe; columnas condicionales |
| `formas-del-cobro.ts:55,66,76`; `lista-de-cobros.ts:53`; `opciones-de-cartera.ts:41`; `tabla-de-cobros.ts:50,120`; `edicion-de-devolucion.ts:174`; `medios-de-devolucion.ts` (cli `:63`, srv `:65,83`); `lista-de-devoluciones.ts:38`; `textos-de-saldos-iniciales.ts:7`; `edicion-de-apertura.ts:63`; `saldos-iniciales.columnas.ts:64,68` | varios | Neutro, **conservando la advertencia de no perdonar como diferencia** |
| `srv/cuentas-por-cobrar/configuracion.ts:26,41,55,62` | bancos o inventarios | Req. |
| `srv/cuentas-por-cobrar/permisos.ts:29,63,80` / `:65`, turnos, arqueos, movimientos y pagos en caja / `:73`; `permisos-de-cartera.ts:30,34` | inventarios / bancos / libro-de-ventas; bancos | Req. |
| `cobros-del-modulo.ts:18,53`, `ListaDeCobros.vue:27,69` «Cobrar» | bancos y libro-de-ventas (los dos) | Hoy abre sin ninguna forma de cobro. **No atarlo a un módulo:** CXC-3f lo habilitará sin Bancos. Usar `formasDisponibles(...).length > 0` |

### Inventarios

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `ListaDeMovimientos.vue:33` y ruta `operacion-del-modulo.ts:43` Costo adicional | libro-de-compras | Req. (la pantalla solo reparte entre recepciones) |
| `ListaDeMovimientos.vue:72`; `ListaDeExistencias.vue:41`; `textos.ts:45,120,142`; `CamposDeArticulo.vue:52`; `edicion-de-saldo.ts:134-137`; `VentanaDeConversiones.vue:43`; `SeccionDeConversiones.vue:35`; `articulos.columnas.ts:50` | varios | Neutro o condicional |
| `srv/inventarios/dominio/entrada-manual.ts:23,45` | libro-de-compras | Pasar un parámetro a `planDeEntradaManual`, que es pura |
| `FiltrosDeDocumentos.vue:11` | varios | No ofrecer clases de módulos apagados. Salida y entrada de producción son de **cultivos** |
| `srv/inventarios/configuracion.ts:71,80` / `:89` | activos-fijos / contabilidad y libro-de-compras | Req. |
| `srv/inventarios/modulo.ts:97-115`; `permisos-de-devoluciones-de-obra.ts` | libro-de-compras; activos-fijos | Req. |

### Bancos, Caja chica, Cuentas por pagar, por liquidar y Multimoneda

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `CamposDeConcepto.vue:67`; `detalles-de-concepto.ts:17`; `conceptos.columnas.ts:24` | cultivos | Ocultar marca y columna |
| `srv/bancos/dominio/conceptos-iniciales.ts:36-138`, filtro `opciones-de-concepto.ts:126` | varios | Ocultar solo los que nadie puede elegir a mano y no tienen movimientos: proveedor de activo, `efectivo_para_pagos`, `efectivo_para_planilla`, `cobro_a_cliente` |
| `CamposDeTarjeta.vue:48`; `srv/bancos/modulo.ts:168`; `ControlDeCuadre.vue:29`; `TablaPorConcepto.vue:17`; `detalles-de-cuenta-bancaria.ts:29`; `cuentas-bancarias.columnas.ts:39`; `movimientos.columnas.ts:76`; CxP `saldos-iniciales.columnas.ts:30,59`, `saldos-por-proveedor.columnas.ts:167,182`, `srv/cuentas-por-pagar/configuracion.ts:43,52,61` | multimoneda | Ocultar si todo está en quetzales; Req. en las variables |
| `CamposDelPagoSustituto.vue:26,47` | los que pagan en efectivo | «En efectivo» solo si `modulos.length` |
| `cli/multimoneda/modulo.ts:44-59`; `ReporteDelDiferencial.vue:57` (leve) | bancos y cuentas-por-pagar (los dos) | `conAlgunModulo` |
| Textos: `AyudaDeAprobaciones.vue:19`; `textos-de-aprobaciones.ts` (cli `:10`, srv `:3,5`); `textos-de-apertura.ts:79,118`; `textos-de-tarjeta.ts:32`; `avisos-de-cheque-de-apertura.ts:12,36`; `leyendas-del-flujo.ts:5`; `caja-chica/textos.ts:35`; `reportes-de-comprobantes.ts:43`; `reporte-de-no-liquidado.ts:27`; `textos-de-cheques-de-apertura.ts:35,62` | varios | Neutro. Los de aprobaciones salen de un dictamen: avisar al contador |

### Contabilidad, Libros y Activos fijos

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `cli/contabilidad/composables/edicion-de-enlaces.ts:5-14,42` | varios | Agrupar por el primer módulo **activo**. A `MODULOS` le faltan planilla, cultivos, cuentas-por-cobrar y multimoneda: hoy salen con la clave interna |
| `srv/contabilidad/dominio/roles-de-enlace.ts:81`; `roles-de-planilla.ts:37`; `roles-de-inventarios.ts:47` | bancos; inventarios | Quitar PLANILLA de «Cuenta bancaria»; efectivo para planilla exige además bancos; el puente queda solo en inventarios |
| `CamposDeCuenta.vue:112,117`; `cuentas.columnas.ts:36`; `textos.ts:16,68`; `EnlacesContables.vue:82`; `ReporteDeOrigenes.vue:41` | multimoneda y otros | Condicional o neutro |
| `srv/contabilidad/configuracion.ts:26` / `:34,42` | bancos / inventarios | Req. |
| `cierre/puente-sin-modulo.ts:21` | activos-fijos | No decir «Enciéndalo»; primero la reclasificación (contador) |
| Compras: `CamposDeConceptoDeGasto.vue:45,52`; `detalles-de-concepto-de-gasto.ts:11,12`; `conceptos-de-gasto.columnas.ts:15,16`; `FilaDeLinea.vue:132`; `filtros-de-documentos.ts:118` | inventarios, cultivos | Ocultar destino, campo y columna. **«Activo fijo» se queda** (SAT-2237) |
| Compras: `textos-de-la-bandeja.ts:55`; `textos-de-la-conciliacion.ts:72`; `errores-de-bandeja.ts:44`; `configuracion.ts:156` | varios | Neutro / Req. |
| `cli/libro-de-compras/textos-del-registro.ts:20` `sinDestinos` | cuentas-por-pagar, caja-chica y cuentas-por-liquidar (los tres) | **No se puede registrar ninguna factura.** Decisión (parte 2). Mínimo: decir que lo activa soporte |
| Ventas: `detalles-de-documento.ts:48,62`; `filtros-de-documentos.ts:115`; `VentanaDeAnulacion.vue:85`; `errores-de-documento.ts:29`; `errores-de-bandeja.ts:44`; `textos-de-reportes.ts:77`; `configuracion.ts:46,55` | cuentas-por-cobrar | Usar `usarCarteraEncendida()`; Req. |
| Activos: `VentanaDeResultadoDeBaja.vue:51`; `avisos-de-baja.ts:126`; `avisos-de-venta-de-control.ts:8,18` | bancos | Texto según el módulo |

### Planilla

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `paginas/PagosYRetiros.vue:23`; `textos.ts:84` | bancos | Pestaña «Retiros» solo con Bancos o si hay retiros; título «Pagos» |
| `paginas/FichaDePago.vue:21` | bancos | La primera consecuencia, solo si el pago movió Bancos |
| `resumen-de-anticipo.ts:32,40`; `VentanaDeAnticipo.vue:87`; `textos-de-descuentos.ts:56`; `CamposDelPagoDeAnticipo.vue:98`; `MedioDelPago.vue:72` | bancos | «lo paga quien tenga ese permiso»; «El anticipo se entrega en efectivo»; «No hay otro control…» |
| `constancia-de-descuento.ts:47`; `reintegro-de-descuento.ts:214`; `VentanaDeAbonos.vue:64` | bancos | Frase de Bancos solo si está activo |
| `anulacion-por-error.ts:148`; `resumen-del-cierre.ts:37` | contabilidad | Frase solo si está activa |
| `VentanaDeAnulacion.vue:32`; `VentanaDeAnulacionDePago.vue:30,33`; `VentanaDePagoABanco.vue:45` | contabilidad | «Fecha de la anulación»; la ayuda del período, solo con Contabilidad |
| `campos-de-saldo.ts:60,66` (leve) | contabilidad | Quitar «la apertura contable suma los dos» |
| `srv/planilla/configuracion-de-contabilidad.ts:19-80`; `configuracion-de-la-carga.ts:34`; `configuracion-de-aprobacion.ts:42` | contabilidad | Req. Antes, ver si `especie_con_iva` (`:50`) también avisa sin Contabilidad. `liberacion_en_produccion` (`:60`) necesita además un módulo de rubro |
| `configuracion-de-pagos.ts` (las cinco); `configuracion-de-descuentos.ts:26` | bancos | Req. |
| `reportes-de-dinero.ts:23` | cultivos, ganaderia | Quitar la nota: es una promesa |
| `reportes-de-dinero.ts:72,80`; `reportes-de-contingencia.ts:27`; `cli/planilla/composables/reportes/catalogo-de-reportes.ts:78` | bancos | Sección y nota de retiros solo con Bancos o con retiros abiertos |

### Núcleo y Empresas

| Archivo y línea | Falta | Cambio |
|---|---|---|
| `srv/core/autorizacion/infraestructura/catalogo-de-permisos-en-registro.ts:16`; `listar-variables-editables.ts:9` | todos | Filtrar por `requiereModulo` (parte 3) |
| `obtener-permisos-de-usuario.ts:42`; `ListaDePermisosConOrigen.vue:72` | todos | Con acceso total salen todos los permisos de módulos apagados como «Módulo inactivo». Omitirlos si solo vienen del acceso total; dejarlos si un rol o el usuario los tiene |
| `cli/core/modulo.ts:122` menú Correos enviados; permisos `srv/core/modulo.ts:56-58`; `core/textos.ts:71`; `CorreosEnviados.vue:33` | cuentas-por-pagar (el único que encola correos) | Req. en el menú; texto neutro |
| `ValoresDelInmueble.vue:33`; `edicion-de-valor.ts:57`; `edicion-de-inmueble.ts:155`; `errores-de-inmueble.ts:8` | activos-fijos, parcelas | «Si está en uso no se podrá eliminar»; frase de depreciación condicional |
| `VentanaDeEmpresa.vue:64` | ventas | «queda registrado en la auditoría»; el resto condicional y con el nombre actual, «Ventas y cobros» |
| `empresas/ayuda.ts:19,45,59-62` (leve) | libro-de-compras | Pregunta y términos con requisito; «sus propios registros» |
| `mediador.ts:190-194` | — | El mensaje enseña la clave interna: usar el nombre |
| `edicion-de-rol.ts:32` (leve) | — | El conteo incluye permisos que no se ven |

---

## 2. Descartados y decisiones

**Descartados**
- **Repartos de Cultivos:** la renta en especie también va a la bolsa común, así que sirve sin los otros módulos.
- **Conceptos de banco** que sí se pueden elegir a mano (pago de planilla, IGSS, fondo de caja chica, cheque rechazado): sirven sin el módulo.
- **Destino «Activo fijo» en compras y puente de compras de activos:** una línea de activo fijo existe aunque el módulo esté apagado.
- **Aviso fijo del régimen sin Libro de compras:** ya decidido.
- **Soporte:** monedas en el alta y ejemplo «bancos.cheques» del buscador. La empresa no los ve.
- **Localidades** Finca y Beneficio, **valor «Cultivos permanentes»** del avalúo e **Inmuebles:** describen el lugar o el bien.
- **`empresas/ayuda.ts:188`:** es una lista general de saldos.

**Decisiones pendientes**

| Tema | Quién | Propuesta |
|---|---|---|
| ¿Silo y forraje solo con Ganadería? También se vende silo sin ganado | Agrónomo | Sí; la empresa puede crear el destino a mano |
| Tipos Potrero, Tablón y Cuadro (`tipos-de-parcela-iniciales.ts:3`) | Agrónomo, con cables y pantes | No tocar aquí |
| Plantaciones y «Campaña» sin Activos fijos: hoy no pueden llegar a producción | Contador y agrónomo | Solo el mínimo de la tabla. Pesa para banano y plátano |
| Rentabilidad sin Ventas y cobros | Dueño | Dejarla, con «Muestra solo lo estimado» |
| Libro de compras sin ningún destino de pago | Dueño | No venderlo solo, o agregar un destino propio en otro paso |
| Pago de ISR e IGSS sin Bancos: no se puede anotar | Contador | Paso aparte: es una función que falta |
| Mano de obra por asignar sin módulo de rubro; clases Plantaciones y Semovientes | Contador | Dejar las clases |

---

## 3. Forma común y prueba

**Un solo requisito.** Ampliar lo que ya existe:
- `requiereModulo?: string | readonly string[]` (todos) y `conAlgunModulo?: readonly string[]` (basta uno; `PasoDeGuia` ya usa ese nombre).
- Una función pura `cumpleModulos(requisito, moduloActivo)`.

**Dónde se aplica**
1. **Cliente:** `EntradaMenu` y `RouteMeta` en `core/tipos.ts`, `construir-menu.ts` y `reglas-de-acceso.ts`; también preguntas y términos de la ayuda. Corregir de paso: una ruta con `requiereModulo` ajeno no revisa su módulo dueño.
2. **Servidor:** `DefinicionPermiso` y `DefinicionConfiguracion`. Filtrar en `RegistroModulos.permisosDe` y `configuracionesDe` (solo cuando reciben claves) y en `gruposDe`. Así `sesion.puede()`, `v-permiso`, menú, roles y configuración se ocultan sin tocar pantallas. Lo guardado se conserva, porque `obtener` lee todas las definiciones.
3. **Validación** en `declaracion-de-modulos.ts`: la clave existe y no está en `dependeDe`. No exigir que esté en `usaTablasDe`, porque el núcleo no declara a Cuentas por pagar.
4. **Textos, opciones y columnas:** primero, texto neutro. Si no alcanza, función pura con `moduloActivo`, como `ayudasDeLaCarga` en `cli/inventarios/composables/saldos-iniciales/textos-de-saldos.ts`. En el servidor, `ModulosActivosDeLaCuentaEnRegistro`.

**Cuidados**
- Marcar permisos de escritura. Los `.ver` de algo que puede tener datos guardados no se marcan; se condiciona su menú. Regla: módulo activo **o** hay datos.
- No marcar permisos «ver todos»: cambiarían el alcance.
- `srv/inventarios/configuracion.prueba.ts:74` espera 11 variables y cambiará.

**Pruebas que lo impiden**

| Prueba | Qué hace |
|---|---|
| A. Menú y rutas por perfil (cliente) | Recorre `modulosCliente` con cada perfil y con cada módulo solo con sus dependencias; compara con la lista esperada |
| B. Detector de nombres (cliente) | Lee las fuentes con `import.meta.glob(..., '?raw')`, como `core/ayuda/cobertura-de-ayuda.prueba.ts`. Falla si se nombra un módulo ajeno que no está en `dependeDe`. Excepciones con motivo, en una lista que solo puede encoger |
| C. Declaraciones (servidor) | Un permiso o variable cuya descripción nombra otro módulo opcional debe declarar el requisito o tener excepción |
| D. API por perfil | `darDeAltaCuenta(entorno, { modulos })` y los GET de catálogos, permisos, reportes y plantillas de Excel; no debe salir un módulo apagado |

B puede dar falsos positivos con palabras comunes («bancos», «ventas»): buscar el nombre con mayúscula y fuera de comentarios.

**Recorrido de pantallas**
- **Automático, sin dependencias nuevas:** pintar cada ruta con `renderToString`, como `core/componentes/ayuda.soporte.ts` y `BotonDeGuia.prueba.ts`, con sesión simulada por perfil. Límite: no corre `onMounted`, así que solo ve el estado inicial, no los datos cargados.
- **En navegador:** no hay Playwright ni jsdom. Recorrer las tres empresas de demostración, rutas y ventanas, antes de la demo. Requiere que existan; hoy `--demo` crea una cuenta vacía.

**Perfiles (supuesto mío; los documentos no fijan los módulos)**
- **Finca sin ganado:** parcelas, inventarios, cultivos, planilla, bancos, libro-de-compras.
- **Comercio:** inventarios, libro-de-compras, libro-de-ventas, cuentas-por-cobrar, cuentas-por-pagar, bancos.
- **Oficina contable:** contabilidad, los dos libros, cuentas-por-pagar, bancos, planilla.

---

## 4. Pasos

| Paso | Contenido | Se nota en la demo |
|---|---|---|
| **MOD-VIS-1** Base | Tipo común, filtros del servidor, menú y rutas, pruebas A y C; marcar permisos, variables y menús de módulos sin ramas abiertas; permisos de usuario; Correos enviados | Las tres |
| **MOD-VIS-2** Cultivos y Parcelas | Semilla de forraje, asignaciones, labores, cosechas, reportes, textos. Agrónomo antes y al revisar pantallas | **Finca** (es el ejemplo del dueño) |
| **MOD-VIS-3** Planilla (**hecho**, 2026-12-23) | Retiros, textos de Bancos y Contabilidad, variables, reportes | **Finca y oficina** |
| **MOD-VIS-4** Inventarios y Ventas y cobros (**hecho**, 2026-12-23) | Caja, funciones, productos, movimientos, textos, Excel | **Comercio** |
| **MOD-VIS-5** Contabilidad, Libros y Activos fijos (**hecho**, 2026-12-23) | Enlaces, conceptos de gasto, filtros, avisos. Contador | **Oficina**; algo en comercio |
| **MOD-VIS-6** Bancos, CxP, Caja chica, Liquidar, Multimoneda, Empresas | Columnas de moneda, conceptos, textos | Poco, en las tres |
| **MOD-VIS-7** Ganadería | Suministros, compras, ventas, reportes | No, si ninguna empresa tiene ganado |
| **MOD-VIS-8** Cierre | Pruebas B y D, pintado por perfil y recorrido en navegador | Protege las tres |

- **Orden:** 1 y 2 primero; 3, 4 y 5 pueden ir en paralelo; 6 y 7 pueden esperar a después de la demo.
- La prueba B conviene crearla en el paso 1 con la lista actual de excepciones y encogerla en cada paso.
- Si el tiempo aprieta, para la demo bastan 1, 2, los menús y botones de 3 y 4, y `edicion-de-enlaces.ts` de 5.

---

## 5. Choques con ramas en curso

Crucé por nombre los archivos principales contra lo que cada rama tiene de más y lo que no ha confirmado; no crucé todos los leves. Prefijo de las carpetas: `/home/aparada/proyectos/arrancar/.claude/worktrees/`.

| Rama | Archivos en común | Afecta |
|---|---|---|
| `wf_b1f4f159-003-175` (PL-10d) | **`registro-modulos.ts`, `definicion-modulo.ts`** (agrega `exigeVerTodo` y un método; unión fácil); textos de descuentos de Planilla; `reportes-de-contingencia.ts`; `configuracion-de-anticipos.ts` | 1 y 3 |
| `wf_91a848cf-77d-9` (VCJ-6) | `definicion-modulo.ts` (comentario); CxC `modulo.ts` (cli y srv), `permisos.ts`, `configuracion.ts`; `CamposDeControles.vue`; `srv/cultivos/.../reportes-de-lotes.ts` | 1, 2 y 4 |
| `wf_91a848cf-77d-8` (CXC-5) | `definicion-modulo.ts`; CxC `modulo.ts` y `configuracion.ts`; `lista-de-cobros.ts`, `tabla-de-cobros.ts`; textos de descuentos de Planilla; `configuracion.ts` de contabilidad, inventarios y los dos libros; `srv/bancos/modulo.ts` | 1, 3, 4 y 5 |
| `wf_00747ea5-627-89` (VCJ-8, con cambios sin confirmar) | CxC `modulo.ts`, `permisos.ts`, `configuracion.ts`; `edicion-de-funciones.ts`; `srv/libro-de-ventas/configuracion.ts` | 4 y 5 |
| `wf_23a8cea0-0b0-4` (el último commit dice PL-CU, pero trae cambios de CxC) | `edicion-de-devolucion.ts`; `medios-de-devolucion.ts` (cli y srv); CxC `modulo.ts` | 4 |
| `wf_23a8cea0-0b0-3` (CXC-1s) | CxC `modulo.ts` (cli y srv) | 4 |
| `wf_23a8cea0-0b0-18` (PL-CU) | `planilla/textos.ts`, `modulo.ts`, `catalogo-de-reportes.ts`, `reportes-de-contingencia.ts` | 3 |
| `wf_91a848cf-77d-21` (CU-5de) | `srv/parcelas/modulo.ts` y `configuracion.ts` | 2 |
| `wf_91a848cf-77d-23` (CU-CT-c) | `srv/contabilidad/configuracion.ts`; mucho de Cultivos, sin coincidir en los archivos principales | 2 y 5 |
| `wf_b1f4f159-003-101` (INV-SF) y `-97` (INV-5d) | `srv/inventarios/configuracion.ts`, `modulo.ts`; `cli/inventarios/textos.ts` | 4 |
| `wf_b1f4f159-003-132` (CT-ORI-g, con cambios sin confirmar) | `roles-de-enlace.ts`; `srv/activos-fijos/configuracion.ts` | 5 |
| `wf_b1f4f159-003-140` (LV-9, con cambios sin confirmar) | `srv/libro-de-ventas/configuracion.ts` | 5 |
| `wf_c2071e60-20a-4` (QA-R2) | `cli/libro-de-compras/textos-del-registro.ts` | 5 |

- **`wf_b1f4f159-003-84` (CU-9d):** toca Cultivos, sin coincidir en los archivos principales.
- **Sin choque:** las que solo tienen herramientas o configuración de pruebas sin confirmar (`wf_26ac69ef-530-1/2/3`, `wf_91a848cf-77d-4/5/6`, `wf_00747ea5-627-80/110`, `wf_c2071e60-20a-1`).
- **Sin choque en el cruce:** Planilla `PagosYRetiros.vue`, `IsrRetenido.vue`, `configuracion-de-pagos.ts`, `configuracion-de-contabilidad.ts` y `reportes-de-dinero.ts`.
- **Consejo:** el paso 1 no necesita esperar, si deja fuera las marcas de Ventas y cobros. Unir VCJ-6, VCJ-8 y CXC-5 antes del paso 4, y PL-CU y PL-10d antes del 3. PL-DIA rehará pantallas de labores: coordinarlo con el paso 2.

### Critical Files for Implementation
- /home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/core/modulos-sistema/registro-modulos.ts
- /home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/core/modulos-sistema/definicion-modulo.ts
- /home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/cliente/src/modulos/core/menu/construir-menu.ts
- /home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/cliente/src/modulos/core/acceso/reglas-de-acceso.ts
- /home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/cultivos/aplicacion/casos-uso/semillas/sembrar-catalogos-de-cultivos.ts

# Parte 2

# Dictamen de campo: qué se muestra de ganado en Cultivos y Parcelas, y de cultivos en Ganadería

**Veredicto: correcto con ajustes.** La regla del dueño es buena. Los hallazgos fallan en un punto: tratan silo, forraje y potrero como si fueran exclusivos de quien tiene ganado.

- **Módulo apagado no significa finca sin ganado.** La finca con cinco vacas no va a activar Ganadería.
- **Se vende sin tener ganado.** El propio diseño ya prevé la venta de silo a un vecino (`docs/modulos/diseno-cultivos.md` §22.3). La finca de referencia corta milpa para silo (§22).
- **Lo que decide si «Destino» estorba es el cultivo, no el ganado.** Una papaya o un cafetal no necesitan ese campo, haya o no vacas.

Uso tres salidas:
- **Se queda**: se ve siempre.
- **Disponible, no propuesta**: se siembra con `activo: false`. Está en su catálogo y se activa ahí, pero no sale en los selectores al anotar.
- **Se oculta**: no se ve.

## 1. Cultivos

| Qué se ve | ¿La usa una finca sin ganado? (práctica) | Sin Ganadería | Cómo |
|---|---|---|---|
| Destino «Silo» | Sí, una minoría: lo vende al ganadero en bolsa, por tonelada o el corte en pie | **Disponible, no propuesta** | Sembrar inactivo (`catalogos-iniciales.ts:48`). No omitirlo |
| Destino «Forraje verde» | Sí, poco: guate, maicillo o napier cortado para el vecino, o milpa perdida por sequía | **Disponible, no propuesta** | Igual |
| Destinos «Grano» y «Elote» | Sí, casi todas las que siembran maíz | **Se queda** | Activos siempre |
| Labor «Picado y ensilado» y rubro «Ensilado» | Solo quien hace silo; a veces lo pica el comprador | **Disponible, no propuesta** | Sembrar los dos inactivos (líneas 16 y 44). Al activar la labor, ofrecer activar su rubro |
| Campo «Destino» del ciclo (`CamposDeCiclo.vue:109`) | Solo en maíz, milpa, sorgo y similares | **Se queda, pero solo donde aplica**, con o sin Ganadería | Mostrarlo si el cultivo es anual, si tiene productos con destino o si el ciclo ya tiene uno |
| «Dividir» un ciclo | Sí: elote y grano | **Se queda** | Ejemplo para todos: «una parte del maíz se vende como elote y el resto se deja para grano». Cambiarlo en `VentanaDeDivision.vue:36` y `:97`, `PanelDeDivisiones.vue:26` y `configuracion.ts:157` |
| Rastrojo y demás subproductos: guía, avisos y reglas | **Sí, y es de los más vendidos por quien no tiene ganado**: en pie por manzana, en pacas o molido | **Se queda** | No atarlo a Ganadería. Ver ajuste 2 |
| Medición «Volumen (silo o troja)» | Sí: también mide grano en troja | **Se queda** | — |
| «Es transformación (curado, ensilado)» | Sí: curado de tabaco | **Se queda** | Mejor ejemplo: «(curado, secado, ensilado)» |
| Depreciación de «galera, horno, silo» | Sí: también hay silos de grano | **Se queda** | Depende de Activos fijos, no de Ganadería |
| Salida de cosecha a otro módulo | No | Solo si ya hay registros | El animal propio de quien no lleva Ganadería va como consumo interno; el del dueño, por retiro (R-8 b) |
| Nota «(Ganadería, Maquinaria, Producción) no cuentan» | No aporta | **Cambiar texto** | Como propone el hallazgo |
| Cultivos de pasto | No hay ninguno en la lista inicial. El de corte se vende; el de pastoreo es del potrero, no un cultivo | **No proponer** | Quien venda pasto de corte lo agrega. Ver pregunta 3 |

## 2. Parcelas

| Qué se ve | ¿La usa una finca sin ganado? | Dictamen | Cómo |
|---|---|---|---|
| Tipo «Potrero» | Sí: potreros rentados al vecino, en descanso o que se van a sembrar | **Se queda**, pero no de primero | Orden: Lote, Parcela, Tablón, Cuadro, Potrero, Bosque |
| «Tablón» y «Cuadro» en finca solo ganadera | Sí, a veces: el tablón de napier o de maíz para silo | **Se queda** | Son seis nombres; sembrar según el módulo no compensa |
| Uso «Pastoreo» | Sí: describe la tierra | **Se queda** | No proponerlo por omisión |
| Usos de cultivo, forestal y «Cedida a terceros» | Sí | **Se queda** | — |
| Contrato otorgado (renta de pasto o de rastrojo) | **Sí, es el caso típico de quien no tiene ganado** | **Se queda** | Texto neutro en `CamposDeContrato.vue:74`, como propone el hallazgo |
| Textos «fincas, potreros y lotes» | Confunde a quien solo siembra | **Cambiar texto** | «Las fincas y sus parcelas» (`textos.ts:14`, `ListaDeParcelas.vue:64`, `modulo.ts:15` del servidor) |
| «Se puede pastorear o sembrar» (`CamposDeMedicion.vue:83`) | Sí | **Se queda** | — |

## 3. Al revés: Ganadería sin Cultivos

| Qué se ve | ¿Sirve sin Cultivos? | Dictamen |
|---|---|---|
| «Tipo de pasto», agua, capacidad y descanso | Sí, es el corazón del potrero | **Se queda** |
| Dar alimento (silo, heno, concentrado) | Sí: mucho silo se compra | **Se queda**. Depende de Inventarios, no de Cultivos |
| Aviso «no está dedicado al pastoreo en esa fecha» | Sí | **Se queda como aviso**, nunca bloqueo. Meter ganado al rastrojo tras la tapisca es normal. Agregar: «Si solo entran a comer rastrojo, puede seguir» |
| **Lista de Potreros** (hallazgo nuevo) | — | **Está mal en la práctica**. `consultas-potreros.drizzle.ts:50` y `:124` traen **todas** las parcelas, también el tabacal y la papaya, aunque la pantalla dice «parcelas de pastoreo» |

**Arreglo de Potreros:**
- Mostrar de entrada las parcelas con uso Pastoreo vigente, con animales hoy o con datos de potrero ya escritos.
- Dejar el resto tras «Ver las demás parcelas».
- En los selectores de alta y traslado, poner primero las de pastoreo sin quitar las otras, por el rastrojo.

## 4. Si la empresa activa Ganadería después

| Momento | Qué debe pasar |
|---|---|
| Al activarla | Se activan «Silo», «Forraje verde», «Picado y ensilado» y «Ensilado» **solo si siguen como se sembraron** (nunca editados) |
| Si la empresa los eliminó o los cambió | No se recrean ni se tocan |
| Cuántas veces | Una sola, con una marca propia en `siembras_de_catalogos` (por ejemplo, `ganado`) |
| Si Ganadería ya estaba activa al sembrar | Nacen activos y la marca queda puesta |
| Empresas ya sembradas | No se cambia nada: ya los tienen activos |
| Parcelas | Nada nuevo. Las de uso Pastoreo aparecen solas en Potreros |
| Aviso | Uno, sin ventana: «Se activaron los destinos Silo y Forraje verde» |
| Si apaga Ganadería | No se inactiva nada, y ciclos, labores, cosechas y reportes siguen mostrando su destino |

## 5. Ajustes necesarios para que funcione

1. **Un destino inactivo que ya está en uso debe seguir viéndose.** El formulario del ciclo recibe el destino actual para conservarlo (`usar-formulario-de-ciclo.ts:88`). La ventana de productos **no**: `opciones-de-productos.ts:26` deja solo los activos, así que un producto ligado a un destino inactivo quedaría sin nombre en el selector. Pasa lo mismo con artículos inactivos (línea 17). Hay que corregirlo antes de sembrar inactivos.
2. **El aviso al cerrar dice «rastrojo» para cualquier cultivo** (`preparar-cierre.ts:169`). En tabaco es el capote o descarte y en papaya, el rechazo. Debe usar el nombre del subproducto: «¿Ya salió [subproducto]? Si lo va a vender, regístrelo antes de cerrar». Mismo cambio en la guía `GuiaDeSubproductoTrasCierre.vue`.
3. **Que quien vende silo encuentre cómo activarlo.** Una línea en Destinos y bajo el selector al dividir: «¿Corta para silo o forraje? Active ese destino en Destinos».
4. **Renta de pasto por cabeza al mes.** Las formas de renta que vi son dinero, cantidad de producto o porcentaje de cosecha (`opciones-de-contrato.ts:29-31`); no hay «por cabeza». No frena este paso: se anota para Parcelas.

**Fuera de lo ganadero.** Un hallazgo pide mi opinión sobre plantaciones sin Activos fijos. En el campo, el café empieza a producir tenga o no ese módulo la empresa. No se debe impedir registrar la campaña; cómo queda el costo lo define el contador.

## 6. Preguntas para el representante

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| 1 | ¿Silo, forraje verde y ensilado sin Ganadería? | a) sembrarlos inactivos; b) no sembrarlos; c) dejarlos activos | **a**. Cumple lo que pidió el dueño y no deja fuera a quien vende silo |
| 2 | ¿«Destino» solo en cultivos donde aplica? | a) sí, con la condición de la tabla 1; b) siempre | **a**. Quita más estorbo que la regla del módulo |
| 3 | ¿Agregar «Pasto de corte» y «Maicillo (sorgo)» a los cultivos sugeridos? | a) maicillo activo y pasto de corte inactivo; b) no | **a**, en otro paso. El maicillo es común en oriente y falta. El tratamiento del pasto de corte lo ve antes el contador |
| 4 | ¿Potreros muestra solo lo de pastoreo? | a) sí, con «Ver las demás»; b) todas | **a** |

## 7. Qué tiene fuente y qué es práctica

**Norma**
- La renta puede pactarse en dinero o en otra cosa equivalente, si es cierta y determinada (Código Civil, art. 1880). Lo leí en fuente secundaria, no en el texto oficial. Una renta por porcentaje de cosecha conviene que la revise un abogado: [Living in Guatemala](https://livinginguatemala.com/es/tramites/contrato-arrendamiento-terreno-agricola-formato/).

**Con fuente, pero de México o por resumen**
- La venta de rastrojo es limitada, y la hacen sobre todo hogares **sin** ganado, a nivel local. También se pastorea en el campo. Hellin y otros, *Field Crops Research* 153, 2013; leí el resumen: [AGRIS](https://agris.fao.org/search/es/records/68cbc3b9f61e5b80b5e94124).
- En la Frailesca, Chiapas, uno de los tres grupos de manejo son «maiceros que comercializan el rastrojo». Gómez-Padilla y otros, *Agronomía Mesoamericana* 37, 2026. Solo vi el extracto del buscador, porque el sitio no respondió: [artículo](https://revistas.ucr.ac.cr/index.php/ragromeso/article/view/3273/7627).

**Con fuente de Guatemala, solo por extracto del buscador**
- Los ensilajes de maíz y sorgo se usan en algunas lecherías especializadas y piden maquinaria. Apoya no proponerlos a todos: [documento sobre forrajes en Guatemala](https://biblioteca.mujica.org/guatemala/docs/forrajes.pdf).

**Sin fuente: es mi experiencia**
- Que en Guatemala se venda silo, guate, pasto de corte o rastrojo en pie sin tener ganado; que se rente potrero por cabeza; y las proporciones («minoría», «poco»).
- Busqué precios o estudios guatemaltecos de estas ventas y no encontré. El modelo de ganadería 2025 del MAGA no se pudo abrir.
- Conviene confirmarlo con el dueño, que conoce la finca de referencia.

Solo leí código y documentos; no modifiqué nada ni corrí pruebas.

### Respuesta del representante del usuario (2026-12-23): MOD-VIS

El dueño puede revisarla y cambiarla. Parte de su pedido de hoy: no mostrar en Cultivos ni en ningún módulo lo que depende de un módulo apagado, y consultar siempre al agrónomo en lo de campo.

**Regla general**
- Lo que solo sirve con otro módulo no se muestra si ese módulo está apagado.
- Lo que sirve sin él se queda, sin nombrar módulos que la empresa no tiene.
- Lo ya registrado se sigue viendo siempre.
- Módulo apagado no significa que la finca no tenga ese negocio. Por eso, lo que algunas fincas usan sin el módulo queda **disponible en su catálogo, pero no propuesto**.
- Se aceptan las tablas 1 a 4 del dictamen de campo, con los ajustes de abajo.

**1. Silo, forraje verde y ensilado sin Ganadería: opción a)**

*Por qué:* cumple el pedido del dueño, porque dejan de salir al anotar. Tampoco deja fuera a quien vende silo sin llevar Ganadería; la finca de referencia corta milpa para silo (§22 de `diseno-cultivos.md`).

*Regla*
- Sin Ganadería se siembran inactivos los destinos «Silo» y «Forraje verde», la labor «Picado y ensilado» y el rubro «Ensilado». «Grano» y «Elote» nacen activos.
- Al activar la labor se ofrece activar su rubro.
- Si la cuenta activa Ganadería después, se activan una sola vez por empresa, y solo los que nadie ha editado. No se recrea lo eliminado. Se avisa con una línea: «Se activaron los destinos Silo y Forraje verde».
- Eso no contradice «la semilla no se vuelve a pisar» (respuesta del dueño, CU-P27), porque no toca nada que la empresa haya cambiado.
- Apagar Ganadería no inactiva nada. Las empresas ya sembradas quedan como están.
- **Condición previa:** un destino, labor, rubro o artículo inactivo que ya está en uso debe seguir viéndose con su nombre en el selector de ese registro. Hoy falla en `opciones-de-productos.ts` y hay que revisarlo en `opciones-de-labor.ts:25`. Sin ese arreglo no se siembra nada inactivo.
- **Ajuste al texto del agrónomo:** al dividir un ciclo no se nombra el silo a quien no lo usa. Dice «¿No está el destino que busca? Active otros en Destinos», y solo si hay destinos inactivos y el usuario puede editarlos. La frase que nombra silo y forraje va solo en la pantalla Destinos.

*Configurable:* el propio catálogo de cada empresa. No hace falta otra variable.

**2. «Destino» solo en los cultivos donde aplica: opción a), con ajuste**

*Por qué:* quita más estorbo que la regla del módulo. Pero la condición propuesta («si el cultivo es anual») lo dejaría en tabaco, tomate, chile y papa, que están sembrados como anuales, y el propio dictamen dice que solo sirve en maíz, milpa, sorgo y similares.

*Regla*
- El campo se ve si el cultivo tiene productos ligados a un destino, o si el ciclo ya tiene uno.
- En los demás cultivos anuales sale solo un enlace, «Elegir destino», que abre el campo.
- En los que no son anuales no sale, salvo que cumplan la primera condición.
- Dividir un ciclo siempre pide el destino. Ajuste de la revisión (2026-12-23): el campo sale siempre, pero solo se exige si el cultivo tiene productos ligados a un destino o el ciclo de origen ya lo tiene; en los demás es opcional.
- No se comparan nombres de cultivos en el código, y no pide migración.
- `agronomo-guatemala` confirma este ajuste antes de programar y al revisar la pantalla.

**3. Maicillo y pasto de corte: opción a), en el paso nuevo CU-SEM**

*Por qué:* el dueño pidió que la lista inicial traiga los cultivos comunes de Guatemala, con valores sugeridos y editables (CU-P27). No da cifras malas, así que no entra en la lista cerrada de la demo.

*Regla*
- «Maicillo (sorgo)» nace activo y «Pasto de corte», inactivo.
- El agrónomo da tiempos, unidad y rendimiento sugeridos. `contador-guatemala` define antes el tratamiento del pasto de corte.
- Solo llega a las empresas nuevas. Las ya sembradas lo agregan a mano.
- Después de la demo y antes del primer cliente que use Cultivos.

**4. Potreros muestra solo lo de pastoreo: opción a)**

*Por qué:* la pantalla ya dice «parcelas de pastoreo», pero trae también el tabacal y la papaya. Es un estorbo, no una cifra mala.

*Regla*
- De entrada salen las parcelas con uso Pastoreo vigente hoy, con animales hoy o con datos de potrero ya escritos.
- El resto queda tras «Ver las demás parcelas (12)», con el número a la vista. Si no hay ninguna de pastoreo, la pantalla lo dice y ofrece ese botón.
- En altas y traslados van primero las de pastoreo, sin quitar las otras.
- Meter ganado en una parcela de otro uso sigue siendo un aviso, nunca un bloqueo. Se agrega: «Si solo entran a comer rastrojo, puede seguir».
- No cambian los permisos ni el alcance por parcela.
- Va en MOD-VIS-7, antes del primer cliente que use Ganadería. Se adelanta si una empresa de la demo la lleva.

**5. Rentabilidad sin Ventas y cobros: se queda, sin las columnas de venta**

*Por qué:* ya estaba acordado que sin Ventas y cobros «solo sale la estimada» (`diseno-cultivos.md` §13). Hoy lo avisa, pero deja a la vista ingresos y margen en 0.00, que se leen como si la siembra no hubiera dado nada.

*Regla*
- Con el módulo apagado y sin ventas registradas, no salen «Ingresos realizados», «Costo de lo vendido», «Ajuste del cierre sobre lo vendido» ni «Margen realizado». Vale para las dos secciones, la impresión y el Excel. Tampoco salen las notas que los explican.
- Quedan la existencia al precio de referencia, el deterioro y el costo por parcela.
- Nota: «Aquí no salen ingresos ni margen porque la empresa no lleva sus ventas en Arrancar. La existencia es una estimación al precio de referencia: lo que ya vendió sigue contado mientras no salga de la bodega.»
- Si hay ventas de cuando el módulo estaba activo, las columnas se quedan, con la nota: «Solo incluye las ventas registradas mientras Ventas y cobros estuvo activo».
- No cambia ningún cálculo.
- Se quita «VCJ-14» de la nota: «Las notas de crédito sin devolución todavía no se restan».

*Queda anotado:* en el código, Inventarios no tiene salida manual por venta (`documento.ts:32` y `:42`). Una empresa con Cultivos y sin Ventas y cobros no tiene cómo sacar de la bodega lo que vendió. `arquitecto-de-datos` y `contador-guatemala` dicen si basta con recomendar Ventas y cobros al activar Cultivos o si hace falta esa salida. Antes del primer cliente que use Cultivos.

**6. Libro de compras sin ningún destino de pago**

*Por qué:* ya estaba acordado que este módulo acompaña a Cuentas por pagar, Caja chica o Cuentas por liquidar (`libro-de-compras.md`, «Módulos separados»). Aun así puede quedar sin ellos, porque Libro de ventas y Activos fijos también lo exigen. Hoy se llena la factura entera para no poder guardarla.

*Antes de la demo (MOD-VIS-5)*
- Sin ningún destino activo no se ofrecen «Registrar factura», importar documentos ni confirmar los de la SAT. Se usa `conAlgunModulo` con los tres.
- Siguen a la vista los documentos ya registrados, los libros, los reportes y los datos fiscales de la empresa y de los proveedores.
- En la lista y al entrar por enlace directo, un solo aviso: «Para registrar facturas hace falta Cuentas por pagar, Caja chica o Cuentas por liquidar. Lo activa soporte: [contacto]». Se quita «Pídale al administrador», que no puede activarlo.
- El servidor sigue rechazando igual que hoy.

*Después de la demo*
- Al activar o apagar módulos, soporte ve un aviso si Libro de compras queda sin destino. No bloquea: tener solo Libro de ventas o Activos fijos es válido.
- **Paso nuevo LC-DP, «Factura pagada fuera del sistema».** Un destino propio para quien solo lleva los libros, como una oficina contable con facturas que su cliente ya pagó. Hoy tendría que pasarlas por Cuentas por pagar y quedarían como deuda. Lo diseña `arquitecto-de-datos`; `contador-guatemala` define la contrapartida, cómo se dice con qué se pagó, y las retenciones. Apagado o encendido por empresa. Antes del primer cliente que lleve solo los libros.

**7. Para `contador-guatemala` (el representante no las decide)**

| Tema | Qué debe responder | ¿Frena la demo? |
|---|---|---|
| Plantaciones y «Campaña» sin Activos fijos | Cómo queda el costo. El dueño ya respondió CU-P3 = a: si el contador recomienda cambiarlo, **se escala al dueño**. Pesa en café, aguacate, caña y cardamomo; plátano, piña y papaya nacen como ciclo productivo y no lo necesitan | No |
| Pago de ISR e IGSS sin Bancos | Cómo se anota. Es una función que falta: paso aparte | No: finca y oficina llevan Bancos |
| Mano de obra por asignar sin módulo de rubro; clases Plantaciones y Semovientes | Si se dejan. Mientras tanto no se tocan | No |
| Textos de aprobaciones de Bancos | Visto bueno antes de cambiarlos: salen de un dictamen | No |
| `puente-sin-modulo.ts` | Qué debe hacer el usuario primero, antes de quitar «Enciéndalo» | No |
| `especie_con_iva` de Planilla | Si también avisa sin Contabilidad. Hasta saberlo, no se oculta | No |
| Pasto de corte | Tratamiento (punto 3) | No |
| LC-DP | Contrapartida, forma de pago y retenciones (punto 6) | No |

Mientras responde sobre las plantaciones, solo va el mínimo del plan: no ofrecer «Campaña» si no hay una plantación en producción.

**8. Qué entra antes de la demo**

| Paso | Antes de la demo | Después |
|---|---|---|
| MOD-VIS-1 | Todo. Incluye la prueba B con su lista de excepciones, que solo puede encogerse | — |
| MOD-VIS-2 | Todo, con los puntos 1, 2 y 5 y los textos de campo del dictamen (subproducto en vez de «rastrojo», «Las fincas y sus parcelas») | — |
| MOD-VIS-3 | Pestañas, botones y variables que no hacen nada sin Bancos o Contabilidad | Textos |
| MOD-VIS-4 | Menús de caja y depósitos, interruptores que no se pueden encender, y «Cobrar» cuando no hay forma de cobro | Textos y columnas de Excel |
| MOD-VIS-5 | Nombres y grupos de `edicion-de-enlaces.ts`, y el aviso del punto 6 | Lo demás, con el contador |
| MOD-VIS-6 y 7 | Solo lo que estorbe en el recorrido | Todo; Ganadería, antes de su primer cliente |
| MOD-VIS-8 | Recorrido en el navegador de las tres empresas | Prueba D y pintado por perfil |

- El agrónomo revisa las pantallas de MOD-VIS-2 antes de unir.
- MOD-VIS-2 se coordina con PL-DIA, que rehace las pantallas de labores.
- Un hallazgo nuevo entra solo si da cifras malas, pierde datos o abre un hueco de seguridad (la regla de la lista cerrada).

**9. Módulos de las empresas de la demo** (corrige los supuestos del plan; se suman las dependencias)

| Empresa | Módulos |
|---|---|
| Finca, sin Ganadería | Parcelas, Inventarios, Cultivos, Planilla, Bancos, Libro de compras, **Cuentas por pagar** y **Ventas y cobros** |
| Comercio | Los del plan |
| Oficina contable | Los del plan |

- Sin los dos que se agregan, la finca no podría registrar facturas ni vender a un intermediario, que es el caso de la finca de referencia.
- Se deja sin Ganadería y con el silo inactivo para que el dueño vea lo que pidió.

**Qué se configura:** los catálogos de cada empresa y el destino nuevo de LC-DP. Ocultar lo que depende de un módulo apagado no es una opción: es el pedido del dueño y sigue a los módulos activos de la cuenta.

**Se escala al dueño, sin prisa (no frena la demo)**
- **¿Se venderá Libro de compras a quien no tenga Cuentas por pagar, Caja chica ni Cuentas por liquidar?** Es decisión suya porque define a quién se vende y con qué planes.
- **Recomendación:** no, hasta que exista LC-DP. Después sí, pensando en oficinas contables que solo llevan los libros de sus clientes.

## MOD-VIS-1: hecho (2026-12-23)

- **Forma común:** `requiereModulo` (uno o varios, todos) y `conAlgunModulo` (basta uno), con la función pura `cumpleModulos`, en el servidor (`core/modulos-sistema/requisito-de-modulos.ts`) y en el cliente (`core/acceso/requisito-de-modulos.ts`). Regla para módulos nuevos en `docs/ARQUITECTURA.md` §4.9.
- **Marcado** (solo módulos sin ramas abiertas): permisos `ganaderia.sanidad.anular`, `ganaderia.suministros.crear` y `.anular`; menús de alimento del ganado, del diferencial y «por revisar» de Multimoneda y de Correos enviados (sin marcar sus permisos, para que un correo pendiente se pueda seguir cancelando). El resto lo marca cada paso.
- **Valores públicos:** un requisito oculta la variable en Configuración, pero su valor vigente sigue viajando en la sesión.
- **Excepciones de las pruebas B** (`cliente/src/modulos/nombres-de-modulos.excepciones.ts`) **y C** (`servidor/.../modulos-sistema/nombres-de-modulos.prueba.ts`): solo pueden encoger; cada paso quita las suyas y baja el tope.

## MOD-VIS-5: hecho (2026-12-23)

Lo bloqueante (encabezados de los enlaces y el aviso del punto 6) y lo demás.

**Decisiones**
- **Enlaces contables:** el encabezado de cada rol lo da el servidor (`grupo`: el primer módulo **activo** que lo usa, con su nombre); la pantalla ya no lleva su propia lista de nombres. Un rol que ya no pide ningún módulo activo pero tiene cuentas enlazadas se sigue viendo, al final, en «Enlaces que ya estaban guardados», y no cuenta como faltante.
- **Roles:** la cuenta bancaria ya no sale solo por Planilla; el efectivo de los retiros pide además Bancos (`exige` en la definición del rol); el puente de compras de inventario pide Inventarios.
- **Libro de compras sin destino** (`conAlgunModulo` con los tres): no se ofrece «Registrar factura» ni, en «DTE de la SAT», cargar el archivo, registrar a mano, completar, confirmar o abrir en el formulario (tampoco «Registrar» ni «Registrar aquí» de la conciliación). La pantalla y su menú se conservan, con el aviso, para consultar, conciliar, descartar y restaurar. El formulario, por enlace directo, muestra el título y el aviso con el contacto de soporte. Lo registrado, los libros y los reportes se ven igual. El servidor no cambia: rechaza registrar y confirmar como antes. Los permisos no se marcan.
- **Destino «Inventario» y «No asignable a producción»** (formulario, línea y tarjeta): con su módulo activo o si ya vienen marcados. «Activo fijo» se queda. «Es monetaria», igual con Multimoneda.
- **Cartera en el Libro de ventas:** sin cartera encendida no salen la marca «Sin cartera», el filtro «Destino» ni su frase al anular; un destino ya guardado se sigue viendo en la ficha.
- **Variables:** `contabilidad.bancos.comisiones_con_factura` (Bancos y Libro de compras), las tres de `contabilidad.inventarios.*`, `libro-de-compras.bancarizacion.umbral` (algún destino), `libro-de-ventas.destino.consumidor_final` y `.anticipos.tratamiento` (Ventas y cobros).
- **Activos fijos:** los avisos del servidor dicen que el cobro se anota aparte, sin nombrar Bancos; la ventana de la baja da el concepto «Venta de activo» solo con Bancos.
- **Excepciones que quedan** de este paso: nombres de libros y rubros contables («Libro de Inventarios»), rótulos de datos guardados y textos que solo se leen con ese módulo (o, en el aviso del registro, para decir cuál activar).

**Pendientes**
- Las columnas «Es inventario» y «No asignable a producción» del Excel de conceptos de gasto siguen saliendo: las columnas del motor de intercambio son fijas y hacerlas según los módulos se comparte con MOD-VIS-4.
- El orden del texto de `puente-sin-modulo.ts` (primero reclasificar) espera a `contador-guatemala`.
- Si una cuenta apaga Inventarios sin haber enlazado nunca el puente y le quedan compras marcadas por contabilizar, el rol no sale en la pantalla (se puede enlazar importando el Excel o encendiendo el módulo).
- Falta verlo en el navegador (MOD-VIS-8).

## MOD-VIS-4: hecho (2026-12-23)

Se hizo entero: lo bloqueante de la demo (menús de caja y depósitos, interruptores y «Cobrar») y los textos y columnas de
Excel. Incluye los reportes de ventas, «Por descargar», el menú del día y los castigos.

**Decisiones**
- Caja, Turnos, Cobro en caja y Conceptos de caja salen del menú sin Bancos o con la caja apagada; Depósitos, sin Bancos.
  Las rutas siguen abiertas. «Nuevo cobro» y «Cobrar» salen solo si queda alguna forma de cobro (`formasDisponibles`).
  Para eso `EntradaMenu` admite `disponible` y varias funciones en `requiereFuncion`.
- El control de existencias no se ofrece ni se enciende sin Inventarios (`existencias_sin_inventarios`); tampoco se
  registra ni se ata un producto a un artículo. Lo ya guardado se sigue viendo y editando.
- Excel: una columna puede declarar `requiereModulo` y una lista `modulosDeOpciones`. Sin el módulo no salen en la
  plantilla ni se importan; al exportar, la columna se conserva si algún registro tiene el dato.
- Rechazo de cheque y ficha del cobro: sin Bancos no se dice «no se anota nada», ni la comisión, ni el débito que no hubo.
- «Ventas sin descarga» y «Costo adicional» no se ofrecen sin su módulo; el filtro de movimientos omite las clases de
  módulos apagados (siguen en «Todas las clases»).
- Recibir, devolver, rebajar, descartar, costos adicionales y sus anulaciones declaran `requiereModulo:
  'libro-de-compras'`: sin el libro responden 403 `sin_permiso` (antes, 422 `requiere_libro_de_compras`, que queda solo
  en la consulta de la bandeja).
- Se corrigió de paso «Inventarios periódicos» en los nombres de la auditoría (venía fallando la prueba B): «Conteos periódicos».
- Excepciones de la prueba B: 173 a 143 (quedan 20 en este paso, revisadas como legítimas). Prueba C: 28 a 25.

**Otra desviación del §1 (decidida por el coordinador).** `cuentas-por-cobrar.productos.vender-sin-control` no pide Inventarios: con el módulo
apagado es la única forma de seguir vendiendo un producto de bodega que ya tiene ventas.

**Desviación del §1 (decide el coordinador o el representante).** No se marcaron con `requiereModulo: 'bancos'` los permisos
de cajas, turnos, arqueos, movimientos, pagos en caja ni conceptos de caja. El servidor todavía sostiene una caja
encendida sin Bancos desde antes del 2026-12-02 (confirmar el depósito entre dos personas, medios del cobro y de la
devolución, con sus pruebas) y marcarlos deja esos turnos sin poder cerrarse (403). Con la caja apagada el servidor ya
rechaza esas operaciones. Consecuencia: la pantalla de roles de una cuenta sin Bancos aún los ofrece.

**Pendientes**
- Resolver lo anterior: o se retira el soporte de la caja sin Bancos (y las cuentas de las pruebas de caja llevan Bancos) y
  se marcan los permisos, o se deja así.
- Los textos de aprobaciones y los demás módulos van en MOD-VIS-5 a 7.

## MOD-VIS-3: hecho (2026-12-23)

Entero: pestaña de retiros, textos, variables, permisos, reportes y la nota del Excel de anticipos. Sin migraciones.

**Decisiones**
- **Pagos y retiros:** sin Bancos el menú y la pantalla se llaman «Pagos». La pestaña «Retiros» sale con Bancos o si hay
  retiros guardados, así que lo registrado se sigue viendo.
- **Textos:** se prefirió el texto neutro («el banco», «el libro de bancos», el nombre de la pantalla en los enlaces). Lo de
  contabilidad (fecha de anulación, partidas al anular por error, cuenta contra la que anotar un préstamo) solo sale con
  Contabilidad. Anular un pago nombra el banco solo si ese pago lo movió.
- **Recibos para firmar:** sin Bancos no sale en el menú, porque sin Bancos no se abren retiros. La ruta sigue abierta y,
  si quedó un retiro abierto, su ficha le muestra al custodio cuántas entregas faltan, con el enlace a la hoja.
- **Permisos:** `planilla.declaraciones.pagar` y `planilla.descuentos.pagar_reintegros` piden Bancos (las dos operaciones ya lo
  exigían). `planilla.anticipos.pagar` no: también entrega efectivo. Un reintegro que quedó «por el banco» se resuelve
  anulándolo (`planilla.descuentos.reintegrar`) y registrándolo de nuevo, que entonces va en la planilla.
- **Variables:** con Bancos, las cinco de pagos y retiros y `descuentos.forma_de_reintegro`; con Contabilidad,
  `aprobacion.exigir_periodo_abierto` y las de `planilla.contabilidad.*`, incluida `especie_con_iva`: su aviso solo lo pide
  Contabilidad (`responder-a-contabilidad.ts`), así que sin ella no avisaba de nada. `liberacion_en_produccion` pide además
  Cultivos o Ganadería.
- **Reportes:** sin Bancos ni retiros guardados, «Sueldos pagados y por pagar» y «Contingencia laboral» no los nombran, y
  «Anticipos por pagar» quita la columna del retiro. Se quitó la nota que prometía el costo por ciclo y labor.
- **Excepciones de las pruebas:** no queda ninguna de Planilla (B: 122 a 99; C: 20 a 7).

**Pendientes**
- Con retiros abiertos de cuando había Bancos, sus variables ya no salen en Configuración (vale lo guardado). Con la
  separación en `bloquear`, el faltante lo liquida o anula otra persona.
- La ruta de la pantalla conserva el título «Pagos y retiros» en la pestaña del navegador, y «Volver a Pagos y retiros» en la
  ficha de un pago.
- Las pantallas del día de la cuadrilla (PL-DIA-7a) y el recibo (PL-DIA-11) no se tocaron.
- Falta verlo en el navegador (MOD-VIS-8).

