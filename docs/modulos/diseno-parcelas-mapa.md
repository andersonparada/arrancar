# Parcelas: PA-6 v2 «Dibujo caminando» (diseño)

Amplía `diseno-parcelas.md`: reemplaza la fila PA-6 de su §16 y amplía su §3.7.

**Marcas:** [C] leído en el código, [F] fuente leída, [K] cálculo del arquitecto, [E] solo extracto del buscador, [O] criterio.

## 0. En una página

1. **El dibujo va en una tabla propia, `parcelas.dibujos`. Guardarlo no cambia ninguna superficie.** Se vuelve medición solo cuando alguien pulsa «Usar esta área para trabajar» y confirma.
2. **Hay un riesgo que ya existía:** una medición GPS escrita a mano con fecha más nueva le gana al plano del agrimensor. Se corrige en el servidor, con confirmación obligatoria.
3. **Sin PostGIS, sin satélite, sin costo mensual y sin biblioteca de mapas.** El plano es un SVG propio. Esto cambia la fila anterior, que preveía una dependencia nueva para el mapa.
4. **Se camina marcando esquinas.** El lado curvo llega en un paso posterior.
5. **Perder la señal no detiene la caminata**, porque todo se calcula en el teléfono. El riesgo real es que el teléfono cierre la app antes de enviar (§7). Es la única decisión que falta para completar esa parte.
6. **Hoy ninguna cabecera bloquea la ubicación.** Se agrega una explícita como refuerzo.
7. **Requisito:** HTTPS válido. En una intranet sin certificado no hay caminata, solo archivos y tabla de coordenadas.

## 1. Lo encontrado en el código

| Hecho [C] | Consecuencia |
|---|---|
| `superficieVigente` y `superficieEnFecha` toman la medición vigente más reciente, sin ver la fuente. Los reportes y el árbol de superficie repiten esa regla en SQL | Meter la caminata en `mediciones` obligaría a tocar todas esas lecturas. Con tabla aparte no se toca ninguna |
| `mediciones_fecha_unica`: una medición vigente por parcela y fecha | Dos caminatas el mismo día chocarían. En `dibujos` no |
| `mediciones` solo tiene `politicaPorEmpresa()`; el alcance llega al unirla con `parcelas` | `dibujos` guarda ubicación: lleva el alcance en su propia política |
| `recalcularYPreguntar` ya avisa a Cultivos si baja la útil, y Cultivos puede rechazar | Se reutiliza sin cambios |
| `helmet` se registra sin `Permissions-Policy`; `infra/Caddyfile` tampoco la agrega | Rige el valor del navegador, `self` |
| La venta sin confirmar se guarda en `sessionStorage`, por usuario y empresa (`venta-pendiente.ts`) | Hay precedente para un pendiente en la pestaña |
| `LectorDeZip` ya limita entradas y tamaño inflado | Sirve para KMZ; hoy sus errores hablan de Excel |
| `saxes` 5.0.1 figuraba como dependencia indirecta, pero está archivado | PA-6i usa `@xmldom/xmldom` |
| La última migración de Parcelas era `0007` | Las nuevas son `0008` y `0009` |

## 2. Tabla `parcelas.dibujos` (migración `0008_pa6_dibujos`)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | FK `core.empresas`, on delete cascade |
| `parcela_id`, `localidad_id` | uuid | no | FK compuesta `(parcela_id, empresa_id, localidad_id)` → `parcelas_id_empresa_localidad_unico`. La localidad de una parcela no cambia (PA-12) |
| `metodo` | text | no | `esquinas`, `recorrido`, `mixto`, `archivo`, `tabla` |
| `formato_de_archivo` | text | sí | `kml`, `kmz`, `gpx`, `dxf`. Obligatorio si y solo si `metodo = 'archivo'`. Hasta PA-6l el servidor solo acepta `kml` |
| `sistema_de_origen` | text | no | `wgs84`, `gtm`, `utm15`, `utm16` |
| `hecho_el` | date | no | No futura (lo revisa el caso de uso) |
| `realizado_por` | text | sí | 1 a 120: el agrimensor. Quién caminó sale de `creado_por` |
| `geometria` | jsonb | no | GeoJSON `MultiPolygon`, WGS84, longitud y latitud, 7 decimales |
| `geometria_del_plano` | jsonb | no | Migración `0010` (PA-6R): la forma para el plano, simplificada a 1 m, hasta 210 vértices en total y 16 KB. La calcula el servidor al registrar; no se actualiza. Es la única forma que sale en las listas de dibujos |
| `esquinas` | jsonb | sí | Solo en caminatas: orden, nombre (hasta 40), precisión, número de lecturas y si hubo corte |
| `vertices` | smallint | no | 3 a 2,000, sin contar el cierre |
| `area_calculada_m2` | numeric(14,2) | no | `> 0` |
| `perimetro_m` | numeric(12,2) | no | `> 0` |
| `margen_m2` | numeric(14,2) | sí | Al 95 %. Nulo en `archivo` y `tabla` |
| `precision_tipica_m`, `precision_peor_m` | numeric(6,1) | sí | Obligatorias si y solo si se caminó; `peor >= tipica` |
| `error_de_cierre_m` | numeric(6,1) | sí | `>= 0`: distancia al volver a la primera esquina |
| `nombre_de_archivo`, `huella_de_archivo` | text | sí | Nombre recortado a 150 y sha256; juntos |
| `en_el_plano` | boolean | no | El dibujo que representa a la parcela |
| `clave_de_idempotencia` | uuid | no | Con `hash_del_contenido`, como en caja |
| `hash_del_contenido` | text | no | La misma clave con otro contenido se rechaza |
| `estado` y anulación completa | | | `vigente` / `anulado`, con motivo |
| `...marcasDeTiempo`, `...autoria` | | | |

**Checks adicionales:** `geometria->>'type' = 'MultiPolygon'`; `octet_length(geometria::text) <= 262144`; `esquinas` hasta 262,144 bytes; `not en_el_plano or estado = 'vigente'`.

**Únicos**
- `(id, empresa_id, parcela_id)`, destino de la llave de `mediciones`.
- `(empresa_id, clave_de_idempotencia)`.
- Parcial `(parcela_id) where en_el_plano`.

**Índices**
- `(parcela_id, hecho_el desc)`.
- `(empresa_id, localidad_id) where en_el_plano`.

**RLS:** `politicaPorEmpresa()` más `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`, igual que `parcelas`.

**Privilegios:** un módulo que clasifica una tabla clasifica todas. Se agrega `restricciones-de-parcelas.ts`:
- `dibujos` solo permite actualizar `en_el_plano`, el estado, la anulación y las marcas. La geometría no se edita: se dibuja otra vez.
- Conserva `delete`, que solo usa Eliminar parcela.
- Las demás tablas de Parcelas van en `null`.

**Archivo original:** no se guarda en la primera entrega, solo su nombre, su huella y la geometría limpia. `core/archivos` admite PDF y fotos; aceptar XML o DXF abre otra revisión. El PDF firmado sigue en la medición. El agrónomo pedía conservar el original: queda como límite declarado.

**Datos existentes:** ninguno que convertir.

## 3. Validaciones (dominio puro, en el servidor)

1. Coordenadas finitas. Latitud de 12 a 19 y longitud de −94 a −87; fuera de ahí, `dibujo_fuera_de_guatemala`.
2. Se quitan vértices repetidos o a menos de 1 cm. Deben quedar 3 o más.
3. Se cierra el anillo y se ordena: contorno en sentido antihorario y huecos en horario. RFC 7946 exige anillos cerrados de 4 o más posiciones [F].
4. **Sin lados cruzados.** El error devuelve los dos lados («el lado 3 cruza al 7»). Con 2,000 vértices son unos 2 millones de pares; basta el método directo.
5. Huecos dentro de su contorno, sin tocarse. Partes que no se encimen. Hasta 20 partes y 50 huecos.
6. En un recorrido se simplifica con tolerancia de 1 m antes de guardar.
7. El servidor recalcula área, perímetro y margen. Lo que mande el teléfono no se usa.

**Avisos que no bloquean**
- El dibujo sale de la madre o se encima con una vecina más allá de la suma de precisiones.
- Difiere del título más que el margen.
- Mide menos de media manzana.
- El error de cierre pasa de 10 m.
- Queda a más de 5 km del punto de la parcela.

No se calcula el área encimada: exige recorte de polígonos y no hace falta para avisar.

**Topes contra el consumo de recursos (revisión de PA-6):** perímetro de hasta 200 km por dibujo (cifra provisional, por confirmar con el agrónomo); precisión de hasta 30 m también en recorrido y mixto; los avisos del plano comparan formas de hasta 200 vértices por parcela, con un presupuesto total de comparaciones (si se agota, el plano lo dice); antes de simplificar se toma uno de cada tantos vértices, y simplificar para los avisos gasta del mismo presupuesto (a lo sumo la mitad), fuera de la transacción. Desde PA-6R la consulta del plano no simplifica figuras guardadas: lee `geometria_del_plano`, reparte hasta 60,000 vértices por respuesta, admite hasta 2,000 parcelas activas por finca (las cuenta antes de traerlas), compara con 4 millones de operaciones, informa hasta 500 avisos y se admite 10 veces por minuto y usuario. Cada parcela admite hasta 50 dibujos contando los anulados (`parcela_con_demasiados_dibujos`; número por confirmar con el representante). La lista de dibujos de una parcela no trae la figura completa ni las esquinas y se admite 60 veces por minuto y usuario; elegir el del plano y anular comparten 20.

**En el teléfono:** no se graban puntos de orilla a menos de 5 m de las esquinas del lado, y al cerrar se revisan los cruces (misma regla del servidor) antes de guardar. «Ya estoy ahí» se confirma a más de 15 m del último punto.

## 4. Área y margen

**Área.** Se proyecta a GTM, se resta un origen local y se aplica la fórmula del agrimensor (Gauss). Los huecos se restan.

GTM: meridiano −90.5, factor 0.9998, este falso 500,000, norte falso 0, WGS84. Confirmado en la [definición PROJ de ESRI:103598](https://spatialreference.org/ref/esri/103598/) [F].

**Por qué en GTM y no «área real»:** así coincide con un plano en GTM. En cinco puntos del país, la diferencia con el elipsoide fue de −0.04 % a +0.10 % [K], muy por debajo del error del celular. En UTM llegó a 0.70 % [K]: un plano en UTM puede diferir por eso sin que nadie se equivoque.

**Margen al 95 %:**

`margen = 1.96 × raíz( Σ (sᵢ/2)² × |Pᵢ₊₁ − Pᵢ₋₁|² )`, con `sᵢ = precisión / 1.51`

- El navegador informa la precisión al [68 % de confianza](https://www.w3.org/TR/geolocation/) [F].
- El divisor 1.51 supone un error igual en todas direcciones [K].
- Con 5 m y terreno cuadrado da 11 %, 3.5 % y 1.4 % para 1 manzana, 10 manzanas y 1 caballería. Coincide con el agrónomo y con una simulación [K].

**En recorridos no se usa punto por punto.** En 10 manzanas daría 0.7 %, cuando la simulación da 2.9 %, porque los errores seguidos se parecen. Se toma un vértice cada 120 m, con mínimo de cuatro, y da 3.0 % [K]. Ese 120 supone errores que se parecen durante unos 60 m: **se calibra en campo.**

Promediar lecturas quita saltos, pero no reduce el margen mostrado.

**En pantalla:** «7.9 mz, aproximada (entre 7.5 y 8.3)», con el rótulo «Medida aproximada con celular. No sirve como plano ni prueba linderos». Nunca cuatro decimales.

## 5. De dibujo a medición, sin cambiar nada solo

**Migración `0009_pa6_medicion_con_dibujo`:** `mediciones.dibujo_id uuid null`, con FK `(dibujo_id, empresa_id, parcela_id)` → `dibujos` e índice parcial. Así una medición no puede apuntar al dibujo de otra parcela. Las filas actuales quedan en nulo.

**No hay ruta nueva.** `POST /parcelas/parcelas/:id/mediciones` acepta dos campos opcionales: `dibujoId` y `confirmaReemplazo`.

La ventana pregunta **qué caminó**:

| Opción | Qué se envía |
|---|---|
| Todo el terreno (total) | Fuente `gps`, unidad m², cifra del dibujo. La útil se propone igual a la anterior si cabe; si no, se pide. Nunca sube en silencio |
| Solo lo sembrado (útil) | Total, fuente y documento de la medición que rige; cambia solo la útil. Así el plano no pierde su lugar. Sin medición previa, se pide el total |
| Archivo del agrimensor | Fuente `plano_topografico` y la cifra **impresa** que escribe el usuario. Si difiere del dibujo más de 1 %, avisa |

- **Desde cuándo rige:** hoy, editable. No se propone la fecha de la caminata: una fecha pasada cambiaría superficies que ya se usaron para repartir costos.
- **Antes y después** a la vista, con el margen.
- **Confirmación en el servidor.** Si rige `escritura` o `plano_topografico` y la nueva es `gps`, `estimacion` u `otra` con fecha igual o posterior, sin confirmación responde 409 `medicion_reemplaza_plano`. Aplica también a la medición escrita a mano.
- **Volver atrás:** se anula la medición, como hoy.
- **Si Cultivos rechaza la baja de la útil,** se deshace la medición y el dibujo queda guardado.
- **El título no se toca:** `superficie_registral_m2` vive en `empresas.inmuebles`.
- **La ficha muestra las tres juntas:** «Título 10.00 mz · Agrimensor 9.62 · Caminada 9.7 (aprox.)».

**Reglas del dibujo**
- El primero queda `en_el_plano`. Uno nuevo no reemplaza solo al anterior; hay botón «Mostrar este en el plano».
- Un dibujo usado por una medición vigente no se anula: `dibujo_usado_en_medicion`.
- Una parcela con dibujos vigentes no se elimina. Los anulados se van con ella y quedan en la auditoría.

## 6. Caminar: ubicación y pantalla encendida

**Flujo**
1. Botón «Empezar». Solo entonces se pide permiso de ubicación, con el motivo en pantalla.
2. Se espera señal: buena hasta 8 m; aviso con más de 10 m; una esquina con más de 30 m no se acepta (suele ser ubicación por Wi-Fi).
3. «Marcar esquina»: 20 segundos quieto. Se guarda la mediana de latitud y longitud, y la precisión típica.
4. Nombre opcional, «Deshacer la última» y largo del lado recién hecho.
5. «Cerrar» en la primera esquina, marcándola otra vez.
6. Resumen: forma, lados, perímetro, área con margen y «Guardar».

Se usa `watchPosition` con alta precisión y `maximumAge: 0`.

**Política del navegador.** W3C fija `self` por omisión para [ubicación](https://www.w3.org/TR/geolocation/) y para [pantalla encendida](https://www.w3.org/TR/screen-wake-lock/) [F]. **La función sirve sin tocar cabeceras.** Aun así se agrega:

`Permissions-Policy: geolocation=(self), screen-wake-lock=(self), camera=(self), microphone=(), payment=(), usb=()`

- `camera=(self)` se deja porque existe un lector de códigos.
- La CSP no cambia: no hay teselas ni sitios externos.
- El service worker guarda `index.html`; un teléfono podría conservar la respuesta sin la cabecera hasta la siguiente versión. No daña, porque el valor por omisión es el mismo [O].

**Pantalla encendida**
- Se pide al empezar y se suelta al pausar, terminar o salir.
- El navegador la suelta al ocultar la página y hay que volver a pedirla [F]: se hace al regresar.
- Si falla o no existe, no se detiene nada: «Alargue el tiempo de bloqueo de su pantalla».
- En iPhone, Apple anota el arreglo para apps instaladas en el inicio en Safari 18.4 [E]. Hay que probarlo.

**Si se oculta la página**, no llegan posiciones [F].
- En modo esquinas no importa: se vuelve y se marca la siguiente.
- En lado curvo, más de 10 segundos sin lectura se marca como **corte**. El usuario elige «Unir con recta» o «Volver al último punto». Nunca se une en silencio. El corte vale también si aparece mientras se marca la esquina (esa esquina no se agrega) y al tocar «Marcar» o «Cerrar» con la última lectura vieja.

## 7. Si se pierde la señal a mitad del recorrido

| Momento | Qué pasa |
|---|---|
| Abrir la pantalla | **Necesita señal.** Carga código, parcela y vecinas antes de «Empezar» |
| Caminar sin señal | Sigue igual. El GPS no usa la red |
| Guardar sin señal | «Todavía no se ha enviado. No cierre esta pantalla». El botón «Reintentar» usa la misma clave |
| Llegó, pero se perdió la respuesta | La clave evita el duplicado y devuelve el dibujo ya guardado |
| Venció la sesión | El pendiente sigue. Entra la misma persona y envía |
| Recarga por accidente | Se recupera de la pestaña. El navegador pregunta antes |
| El teléfono cierra la app | **Depende de la decisión de abajo** |
| Reabrir la app sin señal | La app abre, pero sin sesión no se entra: el pendiente espera la señal |

El reintento automático consulta `/api/salud` cada 30 segundos mientras haya un pendiente. `navigator.onLine` no sirve en una red local.

**Opciones para el pendiente**

| Opción | A favor | En contra |
|---|---|---|
| A. Solo memoria | Nada en el teléfono | Una recarga borra media hora de trabajo |
| **B. `sessionStorage`** | Mismo patrón que la venta sin confirmar; aguanta [recargas y restauraciones](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage) [E] | Se borra al cerrar la pestaña |
| **C. `localStorage`, solo ese dibujo** | Aguanta el cierre de la app | Excepción a la idea de no guardar datos en el equipo |
| D. Borrador en el servidor | Ya existe en el día de la cuadrilla | Inútil sin señal |

**Se programa B y se pasa a C si el representante lo aprueba con visto de `seguridad`.** Un solo archivo, `dibujo-pendiente.ts`, cambia el almacén.

Condiciones para C:
- Un solo pendiente por usuario y empresa.
- Solo esquinas, nombres y parcela; nada de sesión ni dinero.
- Se borra al enviar, al descartar y a las 72 horas.
- Al cerrar sesión se avisa y se borra.

En ningún caso interviene el service worker.

**Respaldo sin app:** anotar las coordenadas en papel y escribirlas en la tabla, o subir un KML. GPX llega después.

## 8. Archivos y coordenadas

Reescrito el 2026-12-29 con la revisión de `seguridad` (PA-6i y PA-6j).

**Dos pasos, y el primero no guarda nada:**
1. `POST /parcelas/parcelas/:parcelaId/dibujos/leer` (archivo) o `…/convertir` (tabla) devuelve las figuras con su área, perímetro y distancia al punto de la parcela. Piden `parcelas.dibujos.crear` y leen la parcela con RLS en una transacción corta (si no la ve, 404); el archivo se analiza fuera de ella.
2. El usuario elige una y va por la misma ruta que la caminata, con las mismas validaciones: el servidor vuelve a calcular todo.

Antes de guardar se ve el dibujo, su área y una casilla para el **área del plano en papel**: muestra la diferencia y pide revisar si pasa de 1 %. Esa cifra no se guarda.

**KML**

| Riesgo | Defensa |
|---|---|
| Entidades, otras codificaciones, tamaño y anidamiento | `filtrarXml` del core: sin DOCTYPE ni ENTITY, solo UTF-8, 1 MB, 30 niveles, 20,000 elementos |
| Analizador | `@xmldom/xmldom` 0.9.12 o posterior, detrás del puerto `LectorDeKml`; su error (que copia texto del archivo) se cambia por uno fijo |
| Enlaces a otros sitios | Lista de permitidos: `Document`, `Folder`, `Placemark`, `name`, `MultiGeometry`, `Polygon`, `LineString`, sus límites y `coordinates`; solo espacios de nombres de KML. **El servidor nunca sale a internet** |
| Coordenadas raras | Decimal simple (ni `1e5` ni `0x10`); la altitud se descarta |
| Demasiadas figuras | 200 figuras, 2,000 puntos por figura y 10,000 en total, contados antes de validar; pasar un tope rechaza el archivo. Una figura mala lleva su propio aviso y no tumba las demás |
| Texto malicioso en nombres | Texto plano sin caracteres de control ni de dirección; 80 (figura) y 150 (archivo) |
| Abuso | 10 archivos por minuto y usuario, además del límite común de subidas |

Un KMZ se rechaza con «ábralo en Google Earth y guárdelo como KML». Una línea abierta se ofrece cerrada, con aviso. El nombre y la huella del archivo los indica quien sube: la ficha dice «Archivo indicado por quien lo subió», nunca «verificado».

**Tabla de coordenadas**
- Se pega o escribe: nombre, X, Y; de 3 a 500 filas, también en el servidor. La pantalla muestra cómo entendió cada cifra y al servidor solo van números, entre −1,000,000 y 3,000,000 (20 solicitudes por minuto, 64 KB).
- Sistemas: GTM, UTM 15 y UTM 16 (serie de Krüger). El servidor devuelve las tres lecturas con su distancia a la parcela.
- **Nada se adivina.** Se pregunta el sistema, con «No sé cuál es»; con ella se muestran las tres y el usuario decide. Si la elegida queda lejos y otra queda junto a la parcela, se sugiere («Quizá es UTM zona 15, no GTM»).
- Si X e Y parecen invertidas, se ofrece voltearlas.
- Coordenadas locales: ningún sistema cae en Guatemala y se dice «escriba el área del plano como medición y adjunte el PDF». NAD27 no se puede distinguir (se corre unos cientos de metros): la pantalla avisa en ese mismo texto, pero solo cuando nada cae en el país.

**Registros:** `filas`, `figuras` y `coordenadas` se ocultan, junto con `geometria`, `esquinas`, `latitud` y `longitud`.

## 9. Toda la finca en un solo plano

**Ruta:** `GET /parcelas/plano?localidadId=…`. Devuelve el dibujo `en_el_plano` de cada parcela visible, con la forma simplificada que se guardó al registrarlo (PA-6R), más la lista de parcelas **sin dibujo**. Es una consulta con el índice parcial que no trae la geometría completa ni las esquinas. Con más de 2,000 parcelas activas responde `plano_demasiado_grande`.

**Pantalla «Plano de la finca»** (Administración, grupo Parcelas):
- SVG propio: norte, escala, código y área. Al tocar una parcela se abre su ficha.
- Madres en contorno e hijas rellenas. Filtros por nivel, tipo y uso.
- Las caminadas van con línea punteada y las de plano con línea continua. No se distinguen solo por color.
- Las encimadas se muestran como aviso, no como error.
- «Usted está aquí» solo si se pulsa. No se envía al servidor.
- Lista equivalente debajo para lector de pantalla y teclado.
- Acercar y mover con dos dedos y con botones.

La proyección se copia en el cliente con las mismas pruebas, como ya se hace con las unidades de superficie.

## 10. Permisos, auditoría, Excel y configuración

| Acción | Permiso |
|---|---|
| Ver dibujos y plano | `parcelas.parcelas.ver` |
| Caminar, leer archivo o tabla, elegir el del plano | `parcelas.dibujos.crear` (nuevo) |
| Anular | `parcelas.dibujos.anular` (nuevo) |
| Usar el área | `parcelas.mediciones.crear` (ya existe) |

- **El encargado camina y la oficina decide.** Por eso `dibujos.crear` no permite cambiar la superficie.
- Sin migración de permisos: el acceso total los recibe solo. A los demás roles se les asignan.
- Soporte: `parcelas.dibujos` entra en `configura`, junto a mediciones.
- **Auditoría** `parcelas.dibujos`: `anular` lleva el DTO sin geometría, porque la fila queda. Al eliminar la parcela, su entrada sí lleva la geometría de los dibujos anulados que se borran.
- **Excel:** ninguno para dibujos; una figura no cabe en una celda. El Excel de parcelas no cambia.
- **Configuración**, en empresa e instalación, pública: `parcelas.dibujos.segundos_por_esquina` (20) y `parcelas.dibujos.precision_para_avisar` (10 m). Los topes de seguridad son constantes.
- **Límites:** cuerpo de 640 KB en la ruta de guardar y 20 solicitudes por minuto por usuario.

## 11. Privacidad de la ubicación

W3C recomienda pedir la posición solo cuando haga falta y no conservarla sin permiso [F]. Aquí:

- **Se guarda el terreno, no el paseo.** Al servidor no van las lecturas crudas ni la hora de cada esquina.
- La ubicación se apaga al terminar, pausar o salir. No hay seguimiento en segundo plano.
- Texto antes de empezar: «Se guardan las esquinas del terreno y su nombre como quien lo midió. No se guarda por dónde anduvo».
- `geometria`, `esquinas`, `latitud` y `longitud` se agregan a la redacción de los registros.
- Coordenadas nunca en la dirección de una ruta.
- Ningún tercero recibe el dibujo. El enlace actual «Ver el punto en el mapa» sí manda **el punto** a un sitio externo cuando alguien lo pulsa: conviene decirlo junto al enlace.
- Los nombres de esquina pueden traer personas («esquina con don Chepe»); los ve quien ve la parcela.

## 12. Pasos (un commit cada uno, con pruebas)

| Paso | Qué | Quién | Pruebas clave |
|---|---|---|---|
| **PA-6a** | Dominio puro: GTM y UTM directa e inversa, área, perímetro, margen, validación, simplificación | backend | Puntos de referencia generados con PROJ, a 1 mm; ida y vuelta; 1 mz = 11 % con 5 m; lados cruzados; huecos |
| **PA-6b** | `0008`, RLS, privilegios, permisos, crear, listar, anular, elegir el del plano, eliminar parcela, auditoría, redacción | backend | Dos usuarios de localidades distintas; otra empresa; clave repetida con igual y con distinto contenido; dos `en_el_plano` a la vez |
| **PA-6c** | `0009`, `dibujoId`, `confirmaReemplazo`, **y la confirmación en la ventana actual de mediciones** | backend y frontend, juntos | Guardar un dibujo no mueve la superficie; el GPS no reemplaza al plano sin confirmar; dibujo de otra parcela rechazado; veto de Cultivos |
| **PA-6d** | Cabecera `Permissions-Policy` | backend | Presente en `/` y en `/api`; ubicación y cámara permitidas |
| **PA-6e** | Marcar esquinas: captura, pantalla encendida, envío y pendiente en la pestaña | frontend | GPS falso: precisión mala, permiso negado, página oculta, sin red, recarga, otro usuario |
| **PA-6f** | Pestaña «Dibujo» en la ficha y «Usar esta área» | frontend | Total, útil, sin medición previa, margen y rótulo |
| **PA-6g** | `GET /parcelas/plano` y avisos entre vecinas | backend | Alcance por localidad; 300 parcelas; encimadas dentro y fuera del margen |
| **PA-6h** | Plano de la finca en SVG | frontend | Sin dibujos, uno, muchos; teclado; letra grande |
| **PA-6i** | Leer KML y convertir la tabla GTM/UTM | backend | DOCTYPE, UTF-16, 65 niveles, 2,001 vértices, enlace remoto ignorado, X e Y invertidas, UTM como GTM |
| **PA-6j** | Pantallas de archivo y tabla | frontend | Varias figuras, «No sé», diferencia mayor de 1 % |
| **PA-6k** | «Este lado es curvo» | frontend | Cortes, simplificación, margen a 120 m |
| **PA-6l** | KMZ, GPX y DXF | backend y frontend | Bomba zip; DXF sin sistema; varias polilíneas |
| **PA-6m** | Pendiente en `localStorage` | frontend | Caducidad, cierre de sesión, otro usuario. **Espera P1** |
| **PA-6n** | Largo × ancho, dentro de la ventana de medición | frontend | Varas y metros. **Espera P5** |
| **PA-6R** | Costo total acotado del plano: forma guardada al registrar (`0010`) y topes por figura, por respuesta y de parcelas | backend | 4 huecos de 497 vértices; anillo de 500 en 40, 300 y 2,000 parcelas; 2,001 parcelas; se mide en vértices, no en tiempo |
| **PA-6q** | Prueba en campo | QA y agrónomo | Terreno con plano, dos teléfonos baratos, tres vueltas; Android y iPhone |

**Estado al 2026-12-29: PA-6 hecho en parte.**

| Paso | Estado |
|---|---|
| PA-6a a PA-6h y PA-6k | **Hechos** (migraciones `parcelas` 0008 y 0009) |
| PA-6R (plano acotado) | **Hecho** el 2026-12-29 (migración `parcelas` 0010) |
| PA-6i y PA-6j (KML y tabla de coordenadas) | **Hechos** el 2026-12-29, con la revisión de `seguridad` (§8). Sin migración |
| PA-6l, PA-6m, PA-6n | **Pendientes:** `seguridad`, P1 y P5 |
| PA-6q | **Pendiente:** prueba en campo, antes de anunciarlo |

Decisiones al programar:
- Los puntos de referencia de la proyección no salen de PROJ (no había): se generaron con una Mercator transversa exacta aparte. Comparados con PROJ en PA-6j.
- P2, P3, P4 y P6 se hicieron según la recomendación de §13; **no se ha consultado al representante del usuario**.
- «Usar esta área» muestra antes y después, y en lo caminado la cifra con su margen; nunca propone la fecha de la caminata.
- Lado curvo: un punto cada 5 m o más (más juntos, la orilla se cruza sola con el temblor del GPS). Con una orilla, el dibujo es `mixto` o `recorrido` y **no guarda nombres ni datos de cada esquina**.
- Encimadas y salidas de la madre se revisan por esquinas, medios de lado y centro; no se calcula el área encimada.

Decisiones de PA-6R (corrige el último hallazgo de seguridad: huecos que multiplicaban el costo del plano):
- La forma del plano se guarda al registrar. El tope de 210 vértices se reparte entre **todos** los anillos (210 y no 200 para que 20 partes y 50 huecos quepan como triángulos).
- Con más de 285 parcelas dibujadas, cada forma se adelgaza al responder (60,000 entre todas); si no cabe, se quitan huecos antes que partes.
- El tope de 2,000 cuenta las parcelas activas de la finca, con o sin dibujo, porque la lista de «sin dibujo» también cuesta.
- La migración `0010` rellena los dibujos ya guardados con puntos repartidos, sin Douglas-Peucker.

Decisiones de PA-6i y PA-6j:
- PA-6i quedó como «el KML» y PA-6j como «la tabla», cada uno con servidor y pantalla.
- El filtro de XML del core se trajo igual al de la rama de Factura electrónica, para que al unir no haya dos.
- El límite del complemento solo cuenta el primero de cada solicitud: el de 10 archivos por minuto se cuenta aparte (`limite-por-usuario.ts`).
- Guardar acepta menos que antes: `archivo` exige KML, nombre, huella y `wgs84`; `tabla` exige `gtm`, `utm15` o `utm16`; lo caminado, `wgs84` y ningún archivo.
- En «1,234.56» y «1.234,56» se entiende lo mismo; una coma sola con tres cifras («498,567») se lee como miles. La pantalla siempre muestra lo entendido.
- La proyección coincide con PROJ 9.5.1 en los 27 puntos de referencia, y con la torre CN publicada y el cuadrante de meridiano de WGS84.

Pendientes de PA-6i y PA-6j:
- Probar con un KML real del agrimensor y con uno guardado por Google Earth en un teléfono.
- El área del plano en papel no se guarda: «Usar esta área» la vuelve a pedir.
- Confirmar con un plano real en GTM (PA-6q) antes de anunciarlo.

Pendientes de PA-6R:
- Tope de consultas del plano **por empresa** (30 por minuto): el limitador solo admite uno por solicitud.
- Ceder el hilo cada 50 ms al comparar.
- Abrir el plano por ramas si una finca pasa de 2,000 parcelas (pregunta para el representante; hoy solo se avisa).
- El representante confirma el tope de 50 dibujos por parcela. Como cuentan los anulados, una parcela que llegue a 50 ya no admite otro.
- Ninguna pantalla pide hoy la figura completa de un dibujo (PA-6i y PA-6j tampoco); si alguna la necesita, va en una consulta de un solo dibujo, con su límite.

Por probar en campo (PA-6q), además del margen:
- Con el teléfono quieto, algunos pueden no repetir lecturas: la esquina pediría marcar otra vez y el lado curvo marcaría un corte.
- Una orilla muy irregular puede cruzarse sola y el servidor la rechaza.

- **Orden:** a → b → c; d en paralelo; e → f; g → h; i → j; luego k y l.
- **Primera entrega útil:** a hasta f. **Lo que pidió el dueño queda completo con j;** k cubre los linderos curvos.
- `seguridad` revisa antes de PA-6i, PA-6l y PA-6m.
- PA-6q va antes de anunciarlo, sobre todo por el margen.

## 13. Preguntas para el representante

| # | Pregunta | Recomendación |
|---|---|---|
| P1 | ¿Se guarda en el teléfono el dibujo sin enviar, aunque se cierre la app? | **Sí**, con las condiciones de §7 y visto de `seguridad`. Mientras tanto, solo en la pestaña |
| P2 | ¿La caminata puede reemplazar la medición de trabajo? | **Sí, con confirmación.** Nunca la del título |
| P3 | ¿Se exige confirmar también en las mediciones escritas a mano? | **Sí:** es el mismo riesgo y ya existe |
| P4 | ¿DXF junto con KML o en el paso siguiente? | **Siguiente.** El agrónomo lo pedía en la primera entrega; KML y tabla cubren el arranque y DXF no dice su sistema |
| P5 | ¿Largo × ancho para pantes? | **Sí**, como paso aparte |
| P6 | ¿Conservar el archivo original del agrimensor? | **No por ahora:** nombre, huella y PDF firmado |

## 14. Confirmado y sin confirmar

**Confirmado:** parámetros de GTM; `self` como política por omisión; ausencia de `Permissions-Policy` propia; pérdida de posiciones y de pantalla encendida al ocultar la página; reglas de anillos de RFC 7946; comportamiento de las mediciones.

**Calculado, sin probar en campo:** margen, vértice cada 120 m y umbrales de 8, 10 y 30 m. La proyección se comparó con PROJ 9.5.1 (PA-6j).

**No se pudo confirmar**
- Que `sessionStorage` sobreviva cuando Android cierra una app instalada. Se supone que no.
- El estado actual de la pantalla encendida en iPhone al volver de otra app.
- El texto oficial del Decreto 41-2005. **No se citan artículos en pantalla** hasta que un abogado los confirme.

**Requisito externo:** el certificado HTTPS de la intranet sigue pendiente (`planes-2026-12-28/INSTALACION-LOCAL-Y-NUBE.md`).

**Fuentes:** [Geolocation, W3C](https://www.w3.org/TR/geolocation/) · [Screen Wake Lock, W3C](https://www.w3.org/TR/screen-wake-lock/) · [ESRI:103598](https://spatialreference.org/ref/esri/103598/) · [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946.txt) · [KML](https://developers.google.com/kml/documentation/kmlreference) · [Safari 18.4](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes.md) y [WebKit 254545](https://bugs.webkit.org/show_bug.cgi?id=254545) (extracto) · [sessionStorage, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage) (extracto)
