# Recorrido de la finca en celular (2026-12-27): lo hallado

Del alta a la venta de una res, con inicio el 1 de diciembre de 2026. Nada impidió trabajar ni perdió datos. Lo corregido durante el recorrido ya está unido; lo de la tabla se corrigió en RECORRIDO-8.

| # | Gravedad | Qué pasa | Estado |
|---|---|---|---|
| 1 | Media, cifras | Una compra de ganado sin factura ligada ni pago anotado no queda en la contabilidad, y ni «Pendientes» ni «Hechos sin partida» lo dicen | Corregido: tarjeta en Pendientes y aviso en la revisión del mes |
| 2 | Media, cifras | Al vender una res, su costo sigue en 1.1.29 (partida mensual a mano, ya decidido); la hoja no lo pone como tarea de cada mes | Corregido (solo documento): tarea de cada mes en la hoja |
| 3 | Media, cifras | «Nueva planilla», sin ninguna anterior y pasado el primer período, propone la semana en curso; no se sabe si avisa de los días anotados que quedan atrás | Corregido |
| 4 | Media | La ficha de una compra de ganado sugiere «factura especial si él no es contribuyente»; el contador ya dijo que no procede entre personas individuales en operaciones habituales | Corregido: ficha y aviso al guardar |
| 5 | Media | Al vender al crédito a un comprador no registrado hay que salir a Clientes | Corregido |
| 6 | Baja | Con la señal cortada al cobrar, «No cobre de nuevo» queda detrás de la ventana; se ve solo «No hay conexión» | Corregido |
| 7 | Baja | «Nuevo lote» de cerdos propone «Con arete» y no se cambia tras la primera entrada | Corregido |
| 8 | Baja | El precio pactado solo cuenta al salir del campo; «Cobrar» sigue apagado mientras se escribe | Corregido |
| 9 | Baja | Corregir un saldo inicial confirmado pide marcar otra vez «pagado en su totalidad» | Corregido |
| 10 | Baja | El recibo dice «Falta su DPI o su fecha de nacimiento», sin decir cuál | Corregido (las planillas ya calculadas conservan el texto general) |
| 11 | Baja | Una fecha de inicio futura se acepta sin avisar que hasta entonces no se opera | Corregido |
| 12 | Baja | Cambiar la contraseña temporal manda a iniciar sesión sin explicar nada | Corregido |
| 13 | Baja | «Terminó el alta…» sigue en todas las pantallas después de «Entendido» | Corregido; falta que `seguridad` lo confirme |
| 14 | Cosmética | «3 Cerda» | Corregido |

**Sin probar:** pagar la planilla, una segunda semana, finiquito; factura ligada a la compra de ganado; cosecha y venta de papaya, milpa o tabaco;
Oficina y Caporal guardando de verdad; Android real; papel de 80 mm.

## Contador: hallazgos 1, 2 y 4 del recorrido de la finca

**Veredicto: correcto con ajustes.** Bastan un aviso, una tarea en la hoja y textos: sin migración, partidas nuevas ni permisos. Marcas: [L] ley, [P] práctica, [O] opinión, [C] visto en el código. No corrí nada.

### Hallazgo 1: compra que no llegó a la contabilidad
**Causa [C].** Contabilidad no recibe nada de Ganadería: asienta la factura del Libro de compras o la salida del dinero guardado. Por eso «Hechos sin partida» calla, y está bien: no hay hecho que falte procesar. **No ponga el aviso ahí.**
**Límite [C].** La compra solo se liga a líneas del Libro. Si se pagó como «Un gasto» del dinero guardado, ya está asentada y el sistema no lo sabe. El aviso debe decir **«compruebe»**, nunca «no está en la contabilidad».

| Dónde | Texto |
|---|---|
| **Ganadería, Pendientes** (tarjeta nueva junto a «Ventas de ganado sin documento», en ámbar, nunca en rojo; con `ganaderia.compras.ver`) | **Compras de ganado sin factura ligada.** «Registrar la compra aquí suma los animales, pero no la lleva a la contabilidad. Compruebe que esté una sola vez: en el Libro de compras, si hay factura (y líguela), o como «Un gasto» del dinero guardado, si no la hay. Si ya está anotada, no la registre otra vez.» Vacío: «Todas las compras tienen su factura ligada.» |
| **Ficha de la compra** | El texto del hallazgo 4 |
| **Revisión del cierre del mes** (segundo paso, recomendado) | Ganadería responde a `contabilidad.revisar_cierre`, que ya existe y hoy solo usa Planilla. Etiqueta: «Compras de ganado del mes sin factura ligada (compruebe que estén en la contabilidad)». Solo avisa y cuenta las compras de ese mes |

**Cuándo NO avisar**

| Caso | Regla |
|---|---|
| Ajenos o a medias | Sin filtro: [C] la compra solo admite ganado propio. Lo ajeno o en sociedad entra por otra alta |
| Sin Contabilidad | No sale la tarjeta ni la frase contable de la ficha |
| Sin Libro de compras | No sale la tarjeta: no habría cómo ligar. Queda la ficha |
| Ya ligada | Con una línea ligada, no avisa. Hueco conocido: si solo se ligó el flete, tampoco avisa; lo detecta la tarea mensual |
| Anulada, o anterior al inicio de la contabilidad | No avisa: lo anterior va en la Apertura (`contabilidad.fecha_de_inicio` ya da la fecha) |
| El mismo día | Sale desde el día siguiente, como las ventas |

**Cambio mínimo:** filtro `sinFactura` en el listado de compras, igual al `sinDocumento` de ventas, y la tarjeta. No use el precio pactado como monto contable: es informativo. Una compra sin factura pagada como gasto queda siempre en la lista; quitarla pide guardar un motivo (columna nueva, para después).

**Ventas: pasa igual, pero ya se avisan [C].** La venta de Ganadería no crea ingreso, y Pendientes ya la lista y la pone en rojo al pasar el plazo. Solo falta decir lo contable. Agregar, con Contabilidad activa: «Anotarla aquí tampoco registra el ingreso ni el cobro: eso lo hace la factura o la venta en Ventas y cobros. Si ya la hizo, líguela; no la haga otra vez.» No encontré regla que impida vender ganado ajeno; ese ingreso es de su dueño, no de la finca, y lo revisa el contador.

### Hallazgo 2: tarea mensual para `lista-primer-cliente-finca.md` (fila «Cada mes» y punto 10 de lo que firma el contador)
> **Con animales, cada mes, antes de cerrarlo (contador).** Con acceso a todas las fincas: si el reporte dice «Solo las fincas asignadas», no sirve.
> 1. Ganadería, Pendientes: comprobar que las compras y ventas sin documento estén en la contabilidad una sola vez.
> 2. Reportes, **«Movimiento del hato»**, del primero al último día del mes, todas las fincas. Usar **solo el grupo «Propio»**; «En sociedad» se ve aparte y «De un tercero» no se asienta. Todo debe decir «Cuadra».
> 3. **«Bajas con su soporte»** (separa 5.4.03 de 5.4.04) y **«Compras y ventas de ganado»**, mismas fechas.
> 4. Una partida, cabezas por el precio fijo firmado de su categoría:
>
> | Columna del reporte | Debe | Haber |
> |---|---|---|
> | Ventas | 5.4.01 (5.1.05 si se compró sin documento) | 1.1.29, o 1.2.11 si era reproductor |
> | Muertes, robos y extravíos | 5.4.03 con soporte; 5.4.04 sin soporte | igual |
> | Consumo de la casa | 3.1.04 (en sociedad, la cuenta por cobrar al socio) | igual |
> | Donaciones | 5.4.04 | igual |
> | Nacimientos | 1.1.29 | 5.4.05 |
> | Reclasificaciones | De engorde a reproductor: 1.2.11. Dentro de 1.1.29: nada hasta junio o diciembre | 1.1.29 |
> | Compras | **Nada:** ya las asentó la factura o el gasto | |
> | Otras altas, cambios de propiedad | Caso por caso. El inventario inicial **no**: ya está en la Apertura | |
>
> 5. Comprobar: cabezas finales propias por precio fijo contra 1.1.29 y 1.2.11. La diferencia solo puede ser lo pagado de más o de menos en las compras, o reclasificaciones por ajustar; se lleva a 5.4.05 al 30 de junio y 31 de diciembre. **Otra diferencia es una compra sin asentar, asentada dos veces o en otra cuenta.**
>
> **Ejemplo.** Novillo Q4,000, ternero Q1,500, cerdo Q900. Inicial en 1.1.29: 3 novillos y 10 cerdos, Q21,000. Se compraron 2 novillos en Q8,400 (ya asentados). Se vendieron 1 novillo y 3 cerdos, murió 1 cerdo sin acta, 1 cerdo fue para la casa y nació 1 ternero.
>
> | Cuenta | Debe | Haber |
> |---|---|---|
> | 5.4.01 Costo del ganado vendido (4,000 + 2,700) | 6,700 | |
> | 5.4.04 Pérdida sin soporte | 900 | |
> | 3.1.04 Retiros del propietario | 900 | |
> | 1.1.29 Engorde y crías (ternero) | 1,500 | |
> | 5.4.05 Nacimientos y ajuste | | 1,500 |
> | 1.1.29 Engorde y crías | | 8,500 |
> | **Total** | **10,000** | **10,000** |
>
> Saldo de 1.1.29: 21,000 + 8,400 + 1,500 − 8,500 = **22,400**. Por cabezas: 4 novillos (16,000), 5 cerdos (4,500) y 1 ternero (1,500) = **22,000**. Los 400 son lo pagado de más por los 2 novillos. Si faltaran los Q8,400, el saldo sería 14,000: así se descubre la compra no asentada.
> En el régimen general del IVA, el consumo y la muerte sin acta pueden llevar además IVA (dictamen, sección 6).

### Hallazgo 4: texto de la ficha
**[L] Ley del IVA, art. 52:** el contribuyente que compra a una **persona individual** que no le da factura emite la especial y retiene. No procede entre contribuyentes **ni en operaciones habituales entre personas individuales**, salvo que conste que el vendedor se negó a facturar ([Vesco](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-52-de-la-facturacion-por-cuenta-del-vendedor/), [Prensa Libre](https://www.prensalibre.com/opinion/las-facturas-especiales-2/)). El texto actual falla si el comprador es persona individual que compra seguido, o si el vendedor es sociedad.
**Un solo texto para todos** (no encontré en los datos de la empresa si es individual o sociedad, y así no hace falta):
> «Todavía no hay factura ligada. Pídala al vendedor y líguela aquí. Si es una sociedad o está inscrito en la SAT, le toca darla. Si es una persona individual que no puede darla, pregunte a su contador si procede una factura especial:
> - **Si su empresa es una sociedad,** puede proceder, aunque compre seguido.
> - **Si usted compra como persona individual,** no procede en compras habituales a otra persona individual, salvo que conste en ella que el vendedor se negó a facturar.
>
> El recibo y la carta de venta prueban la compra, pero no sustituyen la factura.»

Con Contabilidad activa se agrega: «Registrar la compra aquí no la lleva a la contabilidad: lo hace la factura o, si no hay, el gasto con que la pagó.»
**Quitar** «para que el costo del ganado salga del libro»: hoy Ganadería no lleva ese costo.
**Mismo error al guardar [C]:** `avisoDeFacturaEspecial` (`servidor/src/modulos/ganaderia/dominio/avisos-fiscales-de-baja.ts`) ordena «emita factura especial: retiene 5 %». Cambiar a: «La compra no tiene factura ligada. Pídala al vendedor; si no puede darla, pregunte a su contador si procede una factura especial (Ley del IVA, art. 52).» Sin tasa: según dictámenes previos es 5 % y 7 % sobre lo que pase de Q30,000. Conviene que salga en cualquier régimen, no solo en el general.

### Preguntas para `representante-del-usuario`
1. ¿El aviso en la revisión del cierre entra ahora o después? Recomiendo ahora: el contador mira ahí, no en Pendientes.
2. ¿Se programa después «Ya está en la contabilidad, sin factura», con motivo? Recomiendo sí, solo si la lista estorba.

**Sin confirmar:** el texto oficial del art. 52 (el PDF no se dejó leer; usé fuentes secundarias) y si el pequeño contribuyente, primario o pecuario puede emitir factura especial (las fuentes se contradicen). Por eso el texto remite al contador; el de la finca coteja el artículo antes de firmar.

## Representante del dueño: alcance de los 14 hallazgos del recorrido de la finca (2026-12-27)

**Se corrigen los 14, ninguno se escala.** El 9 entra porque es una línea. No hacen falta migraciones ni permisos nuevos; si alguno las pidiera, se detiene y se anota. Revisé el código, no corrí nada. Lo contable sigue al contador («casi siempre acepta al especialista»).

| # | Dónde | Cómo queda |
|---|---|---|
| **1a** | Ganadería > Pendientes, tarjeta debajo de «Ventas de ganado sin documento» (`PendientesDeSalidas.vue`) | Título, texto y vacío **tal como los dio el contador**. En ámbar, nunca en rojo. Cada fila: enlace a la ficha, vendedor, cabezas, fecha y botón «Ligar factura» con `ganaderia.compras.editar`. Se ve con `ganaderia.compras.ver`, y con Contabilidad y Libro de compras activos. Valen sus reglas de «cuándo no avisar» |
| **1b** | La tarjeta de ventas que ya existe, con Contabilidad activa | Agregar: «Anotarla aquí tampoco registra el ingreso ni el cobro: eso lo hace la factura o la venta en Ventas y cobros. Si ya la hizo, líguela; no la haga otra vez.» |
| **1c** | Revisión del cierre del mes (`contabilidad.revisar_cierre`) | **Entra ahora**, porque enero se cierra pronto y el contador mira ahí. «Compras de ganado del mes sin factura ligada (compruebe que estén en la contabilidad)». Solo avisa, con la cantidad |
| **2** | `lista-primer-cliente-finca.md` | Fila «Cada mes»: agregar «y, con animales, la partida del ganado (ver abajo)». Debajo va la tarea del contador completa, con tabla y ejemplo. Punto 10 de lo que firma: agregar «y, con animales, 1.1.29 y 1.2.11 contra cabezas por precio fijo». Solo documento |
| **3** | «Nueva planilla» (`sugerir-planilla.ts`, `VentanaDePlanillaNueva.vue`) | Ver el detalle |
| **4a** | Ficha de la compra (`FacturasDeLaCompra.vue`) | El texto del contador, con sus dos viñetas y la frase de Contabilidad si está activa. Se quita «para que el costo del ganado salga del libro…». Sin Libro de compras se quita «y líguela aquí» |
| **4b** | Aviso al guardar (`avisoDeFacturaEspecial`) | El texto del contador, sin tasas y **en cualquier régimen** |
| **5** | Ventana «Cobrar» (`VentanaDeCobro.vue`), al buscar un cliente que no aparece | El mismo botón «Registrar cliente nuevo» y la misma ventana «Cliente nuevo» de la venta con factura (`usarClienteNuevo`, `VentanaDeClienteNuevo`). Queda elegido sin perder lo escrito. Exige `terceros.crear` **y** `clientes.crear`, como hoy. Sin ellos no hay botón y dice «pida que lo registren en Clientes.» El límite de crédito se revisa igual |
| **6** | Mostrador, al cortarse la señal | «Cobrar» se cierra sola, como ya hace cuando la venta estaba guardada (`usar-ventana-de-cobro.ts`), y la pantalla sube al aviso «No sabemos si la venta quedó guardada. No cobre de nuevo al cliente…» con «Comprobar». En ese primer corte no sale «No hay conexión»; si «Comprobar» falla, sí. No se pierde lo escrito |
| **7** | «Nuevo lote», «Manejo» (`CamposDeManejo.vue`), en ovejas, cabras y cerdos | Sin propuesta: «Elija una opción», obligatorio. Ayuda: «Por cabezas, si no llevan arete y solo los cuenta. Con arete, si quiere la ficha de cada uno. No se cambia después de la primera entrada.» Error: «Elija cómo se lleva el lote.» Las aves siguen por cabezas |
| **8** | Precio pactado del carrito (`PrecioDeLaFila.vue`) | El total y «Cobrar» responden mientras se escribe (`CasillaDeNumero` ya emite `escribir`). El aviso de precio bajo y los errores salen al dejar el campo, para que no salten a media cifra. El precio normal no cambia |
| **9** | Corregir saldo inicial (`edicionDe`, en `edicion-de-saldo.ts`) | La confirmación sale marcada si lo guardado de esa prestación es Q0: ya se confirmó al guardarlo. Si era otro monto y se baja a Q0, se pide. El servidor sigue exigiéndola |
| **10** | Recibo de planilla (`datos_incompletos`) | «Falta su DPI.», «Falta su fecha de nacimiento.» o «Faltan su DPI y su fecha de nacimiento.», y luego «Complételo desde su ficha y vuelva a calcular.» («Complételos» si faltan los dos). El servidor manda cuál falta en `detalle`, nunca el dato. En la lista agrupada y en planillas ya calculadas queda el texto actual |
| **11** | Empresa > Fecha de inicio (`avisoDeFechaDeInicio`) | Recuadro ámbar, sin bloquear: «Esta fecha todavía no llega. Mientras tanto, prepare catálogos, trabajadores y saldos iniciales; las ventas, compras, pagos y planillas se registran desde el 1 de enero de 2027.» (con la fecha escrita). Si tampoco es día 1, salen los dos avisos |
| **12** | «Cambie su contraseña» (`ContrasenaObligatoria.vue`) | Agregar a las dos descripciones: «Al cambiarla, entre otra vez con su mismo usuario y la contraseña nueva.» Botón: «Cambiar y volver a entrar». El aviso posterior se queda |
| **13** | `AvisosDeLaCuenta.vue` | Ver el detalle |
| **14** | Ficha y libro del lote, compra y baja | Categoría primero: «Cerda: 3»; en el libro, «Cerda: +3». Así no hay plurales por especie |

### Detalle del 3
Hoy no avisa. El código propone la semana de hoy si el grupo no tiene planillas, y solo avisa cuando el período cruza el inicio. Quien empiece el viernes 1 de enero y abra la ventana el lunes 4 dejaría tres días sin pagar. **Es el más importante de la lista.**
- **Qué propone, solo si el grupo no tiene ninguna planilla ordinaria:** el período del día anotado más antiguo que no esté en una planilla, desde el inicio de la empresa. Sin días anotados, la semana de hoy.
- **Aviso, en el recuadro ámbar que ya existe sobre «Del»:**
  - Si hay días anotados antes de «Del»: «Hay días anotados desde el [fecha] que no están en ninguna planilla. Empiece por ese período para no dejarlos sin pagar.»
  - Si no los hay y «Del» es posterior al inicio: «Es la primera planilla de este grupo y la empresa empezó el [fecha]. Si falta pagar días de antes, escriba en «Del» el día en que empieza ese período.»
- No bloquea. No se propone siempre el período del inicio, porque a una empresa con años de uso y un grupo nuevo le saldría una fecha vieja.
- **Si la consulta no es sencilla:** entra solo el segundo aviso y la propuesta se anota.

### Detalle del 13
No es un descuido. SOP-1d decidió que el aviso siga 30 días después de «Entendido», por si alguien entró con la contraseña temporal y lo marcó por otro. **Se conservan el plazo, el texto y que sea fijo.** Cambia el lugar: ya marcado, se ve solo en **Inicio**; sin marcar, sigue en todas las pantallas. La revisión de `seguridad` debe confirmarlo; si se opone, queda como está.

### Se deja anotado
- **«Ya está en la contabilidad, sin factura», con motivo:** sí, después, y solo si la lista estorba. Pide una columna nueva.
- **Compra con solo el flete ligado:** no avisa; la detecta la tarea mensual.
- **Art. 52 de la Ley del IVA:** falta cotejar el texto oficial. Lo hace el contador de la finca antes de firmar; el texto ya remite a él.
- **Lo «sin probar» del recorrido:** pagar la planilla y una segunda semana se prueban antes de enero, porque la finca lo hará en sus primeros días. Lo demás sigue anotado.

**Orden si falta tiempo:** 3, 6, 1, 4, 7, 5, 8, 2; luego 10, 11, 12, 9, 13 y 14.

**Sin variables nuevas de configuración.** Son avisos y textos que no bloquean, y dependen de los módulos y permisos que ya hay.

### Texto para pegar en el diseño
> **Respuesta del representante del usuario (2026-12-27), recorrido de la finca.** Se corrigen los 14 hallazgos con el cambio más pequeño, sin migraciones ni permisos nuevos.
> - **Ganado (1, 2 y 4):** como lo dictó el contador. Tarjeta «Compras de ganado sin factura ligada» en Pendientes, aviso en la revisión del cierre del mes, tarea mensual en la hoja de la finca y texto de factura especial que remite al contador, sin tasas y en cualquier régimen.
> - **Primera planilla (3):** propone el período del día anotado más antiguo sin planilla y avisa si quedan días atrás; no bloquea.
> - **Ventas (5, 6 y 8):** el cliente se registra desde «Cobrar» solo con `terceros.crear` y `clientes.crear`. Sin señal, la ventana se cierra y se ve «No cobre de nuevo». El precio pactado cuenta mientras se escribe.
> - **Lotes (7 y 14):** el manejo de ovejas, cabras y cerdos se elige, no se propone. Se lee «Cerda: 3».
> - **Saldos, recibo, fecha de inicio y contraseña (9 a 12):** no se confirma dos veces el mismo Q0, y los textos dicen qué falta y qué sigue.
> - **Aviso del alta (13):** se mantienen los 30 días fijos de SOP-1d; ya marcado, se ve solo en Inicio, si `seguridad` lo confirma.
> - **Para después:** marcar una compra como «Ya está en la contabilidad, sin factura», con motivo, solo si la lista estorba.
>
> _El dueño puede revisarla y cambiarla._
