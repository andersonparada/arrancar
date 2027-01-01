# Empresas de ejemplo para enseñar Arrancar

Tres demostraciones: una finca, un comercio y una oficina contable. Contexto: `docs/DONDE-QUEDAMOS.md`, «Rumbo a la demo» y «LISTA DE LA DEMO».

## DEMO: diseño (2026-12-23)

**Estado:** diseñado y corregido con los cuatro dictámenes y la decisión del representante (puntos 16 y 17), y otra vez con la revisión de las cifras (punto 18); DEMO-1 a 4 programados (2026-12-24). Las tablas de los puntos 6, 7 y 8 ya están revisadas. Las de la finca van **sin IRTRA** y necesitan antes un paso de Planilla (punto 18). Se leyó el código de `integracion-b` (`4bdf2fb0`). No se corrió la aplicación, ninguna prueba ni ninguna consulta a la base. Las cifras se calcularon aparte, con las mismas
fórmulas del código cuando se indica. Lo marcado **[M]** hay que medirlo o confirmarlo al programar.

### 1. En pocas palabras

- Un comando crea una base propia, `arrancar_demo`, y la llena **por la API**, con los usuarios de cada empresa. La base `arrancar` no se toca.
- Borrar la demo es borrar esa base entera. Borrar filas no se puede: la auditoría no se borra y casi nada tiene eliminación.
- **DEMO no lleva migraciones, tablas, permisos ni configuración nueva.** La finca espera un paso aparte de Planilla, PL-IRTRA (punto 18), que sí lleva una migración.
- Solo la oficina lleva Contabilidad. La razón está en el punto 2 y manda sobre todo lo demás.
- Seis pasos, uno a la vez.

### 2. Lo que el código no hace todavía y cambia la demo

| # | Hecho comprobado en el código | Consecuencia |
|---|---|---|
| H1 | Contabilidad no asentaba las ventas (VCJ-12). **Resuelto por VCJ-12 corta**, pero la demo de finca y comercio no se rehízo | **Finca y comercio siguen sin Contabilidad**, como ya decidió el representante (`estudio-modulos-apagados.md` §9) |
| H2 | En la oficina, las facturas de venta no generaban partida. **Resuelto (DEMO-OFICINA, 2026-12-25)** | Cada factura sin cartera se asienta sola contra Clientes. El contador escribe **dos partidas al mes** (IVA e ISR). Los cobros entran como notas de crédito de Bancos con un concepto enlazado a Clientes |
| H3 | Solo hay formas de venta de control; la certificación FEL es VCJ-9 | En una empresa inscrita, cada venta de control lleva motivo; se usa `pendiente_de_fel`. Una venta de control y una factura del Libro **nunca** son la misma venta: duplicaría la deuda |
| H4 | Una factura del Libro de ventas no descarga inventario | En el comercio, la mercadería sale por el mostrador; por el Libro solo van **servicios** |
| H5 | `cultivos.jornales.origen` y `origen_desde` son de la empresa y auditadas desde PL-11c (§10.3 y §19.21 de la cuadrilla); en el archivo de instalación no dejan arrancar | La demo las fija por empresa al cargar. La siembra que enseña **ganancia** se trabaja antes de esa fecha |
| H6 | No hay reloj simulable: `creado_en`, `vendida_en` y la auditoría dicen el día de la carga | El guion no abre auditoría, horas ni «registrado el». Simular el reloj se descarta: hay unos 180 `new Date()` y además `now()` en la base |
| H7 | La planilla de aguinaldo y la de Bono 14 están reservadas (`TIPOS_DE_PLANILLA_ACTIVOS` solo trae ordinaria, complementaria y finiquito) | El aguinaldo se carga **persona por persona**, como novedad de una ordinaria o en una complementaria. Se dice que el pago por lote viene después |
| H8 | Los turnos de caja son de hoy | El historial del comercio entra por la caja directa; el turno se abre en vivo |
| H9 | `cuentas-por-cobrar.cobros.tope_directo` vale 0: todo cobro directo pide a una segunda persona | Se pone en 5,000.00 en la finca y el comercio, con motivo. Lo mayor lo autoriza otra persona durante la carga |
| H10 | Anotar el corte de papaya en El día de la cuadrilla **no** crea la cosecha | Son dos registros. En vivo se registra la cosecha antes de venderla |
| H11 | Las cifras legales de Planilla empiezan el 1-1-2026 | Ninguna carga, ni de prueba, puede tener planillas de 2025 |
| H12 | Planilla calcula siempre el IRTRA: solo el INTECAP se apaga por empresa (`dominio/calculo/cuotas.ts`), y `irtra_pct` es de toda la instalación | La finca no lo paga y la empresa A sí. Hace falta un paso propio, **PL-IRTRA** (punto 18), antes de DEMO-2. No se pone la tasa en cero |

### 3. Las tres cuentas

**Regla de nombres.** Toda razón social termina en «(ejemplo)», que además sale en lo impreso.

| | Finca | Comercio | Oficina contable |
|---|---|---|---|
| Cuenta y empresas | Finca Las Tres Ceibas (ejemplo) | Ferretería La Vereda (ejemplo) | Contaduría El Tamarindo (ejemplo), con tres empresas: **A** Mantenimientos Jocotal, S.A.; **B** Servicios Llovizna, S.A.; **C** Librería Madrugada (todas «(ejemplo)») |
| Lugar | Zacapa, con el 8 de diciembre como fiesta local | Chiquimula, con el 15 de agosto (Virgen del Tránsito) como fiesta local | A en Chiquimula; B y C, también, con la misma fiesta del 15 de agosto |
| Persona | Individual | Jurídica | A y B jurídicas; C individual |
| IVA | Pequeño contribuyente | General | A y B general; C pequeño contribuyente |
| ISR | No aplica | Opcional simplificado | A opcional simplificado; **B sobre utilidades**; C no aplica |
| Agente de retención del IVA | No | No | No |
| Agente de retención del ISR | No | **Sí** | A y B **sí**; C no |
| Módulos | terceros, parcelas, inventarios, cultivos, planilla, bancos, libro-de-compras, cuentas-por-pagar, cuentas-por-cobrar | terceros, inventarios, libro-de-compras, libro-de-ventas, cuentas-por-cobrar, cuentas-por-pagar, bancos | terceros, contabilidad, libro-de-compras, libro-de-ventas, cuentas-por-pagar, bancos, planilla |
| Funciones de Ventas y cobros | Cartera, crédito y control de existencias; caja apagada | Las cuatro; la caja se enciende al final de la carga | No lleva |

Los módulos se activan por cuenta. Por eso B y C ven Planilla, aunque no la usan.

**Régimen de cada tercero.** Si se deja sin poner, el sistema puede proponer una retención que no está en las cifras.

| Tercero | Régimen | Efecto |
|---|---|---|
| Arrendante de A | General, opcional simplificado, sujeto a retención | A le retiene 150.00 al mes (5 % de 3,000.00) |
| Los demás proveedores de A, y todos los de B y la ferretería, con sus arrendantes | General, sobre utilidades | Sin retención |
| Clientes de A y los tres clientes de servicio de la ferretería | `retiene_isr` en falso | No retienen (ver abajo) |
| Compradores de la finca | No son agentes de retención del IVA | La finca paga ella misma todo su 5 % (Ley del IVA, art. 48). Emite su propia factura de pequeño contribuyente; no toca factura especial (art. 52) |

Las dos empresas pagan su ISR directamente. Los clientes de servicio, que llevan contabilidad completa, no retienen porque la empresa tiene autorización de la SAT y la factura la identifica (LAT, arts. 46 y 48). Lo del mostrador, que nadie retiene, se
paga directo sin autorización (art. 46).

**Configuración que se cambia** (todo lo demás queda de fábrica):

| Dónde | Clave | Valor |
|---|---|---|
| Finca (la pone soporte, con motivo) | `cultivos.jornales.origen` | `planilla` |
| Finca (la pone soporte, con motivo) | `cultivos.jornales.origen_desde` | 2-11-2026 (`LB − 63 días`, punto 5) |
| Archivo de instalación | `libro-de-ventas.pequeno_contribuyente.limites_anuales` | `{ "2026": 500285, "2027": 540307.5 }`; el de 2027, por cotejar con el Diario Oficial |
| Finca | `cultivos.jornales.tarifa_diaria` | 159.05: jornal 128.00 × 7/6 = 149.33, más bonificación 58.33 ÷ 6 = 9.72. **Incluye el séptimo** |
| Finca | `cultivos.jornales.bonificacion_diaria` | 9.72 |
| Finca | `cultivos.jornales.factor_de_prestaciones` | 30.55 |
| Finca | `cultivos.jornales.factor_de_cuotas_patronales` | **10.67** (solo IGSS; sin IRTRA ni INTECAP) |
| Finca, datos patronales | `aplicaIntecap` | Apagado. Motivo: «Menos de 10 trabajadores permanentes, es decir, con más de un año sin interrupción (Decreto 17-72, art. 28)». Los 12 entraron el 2 de noviembre |
| Finca, datos patronales | `aplicaIrtra` (lo agregó PL-IRTRA) | Apagado. Motivo: «Actividad agrícola, no afecta al impuesto de recreación» (dictamen del contador, ajuste 4) |
| Finca y comercio | `cuentas-por-cobrar.cobros.tope_directo` | 5,000.00. Es auditada. Motivo: «Cubre la venta diaria; lo mayor lo autoriza otra persona» |

- Son datos de la demo: **ningún valor de fábrica cambia**.
- El código aplica los dos factores sobre `tarifa − bonificación` (`baseDelJornal`), que es lo que supone la tabla.
- El jornal de 128.00 pasa el mínimo agrícola de 2026 (119.21) y el de 2027 (126.36) fuera del departamento de Guatemala. Los sueldos de 4,200.00 pasan el no agrícola de 2027 fuera de ese departamento (4,122.25), y por eso A y el comercio están en Chiquimula.
- `core.correlativos.reinicio_anual` se queda apagado, como viene de fábrica. Encendido, cargar en enero una venta de diciembre pediría la autorización de una segunda persona, venta por venta.
- Sin Ganadería, el destino «Silo» nace inactivo y la labor «Corte para silo» no se sugiere. El cargador activa uno y crea la otra por las rutas de un usuario.

**Usuarios y roles.** Los nombres de usuario son únicos en todo el servidor y solo llevan letras.

| Cuenta | Usuario | Rol | Puede |
|---|---|---|---|
| Finca | `fincaduena` | Propietaria | Todo; aprueba planillas y retiros, y autoriza las ventas de contado de más de 5,000.00 (si quien vende es ella, autoriza `fincaoficina`, que también tiene `cobros.directo`: la ventana da su nombre) |
| Finca | `fincaoficina` | Oficina | Compras, pagos, ventas, cobros, calcular planilla. **Carga el historial:** `ventas.retrofechar` y `ventas.vender-sin-turno`. **Sin** `libro-de-compras.retenciones.ver`: la finca no retiene (DEMO-6e) |
| Finca | `fincacaporal` | Caporal | Solo El día de la cuadrilla de su finca, **sin ver montos** |
| Comercio | `tiendadueno` | Propietario | Todo. Carga el historial |
| Comercio | `tiendacajera` | Cajera | Mostrador y su caja. **Sin** permiso para fechas pasadas ni para vender sin turno, **sin** el Menú del día (DEMO-6e) |
| Oficina | `oficinacontadora` | Propietaria | Todo, en las tres empresas |
| Oficina | `oficinaauxiliar` | Auxiliar | Compras, ventas, Bancos y calcular planilla; solo entra a A y C |
| Oficina | `oficinaayudante` | Auxiliar | Lo mismo, solo en B (DEMO-6e: sin un segundo miembro la guía de Inicio de B quedaba pendiente) |

- Toda venta de un día anterior lleva el motivo «Venta anotada después, según el cuaderno del día». Se ve en la venta.
- Quien calcula una planilla no la aprueba (`planilla.aprobacion.misma_persona` sigue apagada): por eso hay dos personas en la finca y en la oficina.
- El caporal y quien lleva la oficina de la finca son familiares de la dueña, sin sueldo. Se dice si preguntan.
- Soporte solo da de alta las cuentas y activa módulos. Desde SOP-1 no opera (`superacceso_no_opera`), y en la demostración no se usa `supergod`.
- La contraseña sale de `DEMO_CONTRASENA` (mínimo 12 caracteres, obligatoria, nunca en el repositorio).

### 4. Nombres, NIT, DPI y cuentas ficticios

No se puede comprobar contra un registro que un número no sea de nadie, y no se va a consultar a la SAT ni al RENAP. Se usan rangos que hoy no se ven en uso y que pasan la validación del código:

| Dato | Regla | Ejemplos ya calculados |
|---|---|---|
| NIT | Cuerpo de **10 dígitos** que empieza con `99999`, más su verificador | 9999900001-0, 9999900002-9, 9999900003-7, 9999900004-5, 9999900005-3, 9999900006-1, 9999900007-K, 9999900008-8 |
| DPI | Correlativo que empieza con `9999`, su verificador y un lugar de nacimiento válido | 99990001 3 1901, 99990002 1 1901, 99990003 0 1901 |
| Personas | Nombre corriente y dos «apellidos» de una lista cerrada de palabras del campo: Barranco, Cafetal, Cedral, Guayabal, Jocotal, Llovizna, Madrugada, Platanar, Quebrada, Tamarindo, Vereda | «Marta Cedral Llovizna» |
| Teléfono | `0000-00xx` | No se puede marcar |
| Banco y cuenta | «Banco de Ejemplo», cuenta `000-0000xx-0` | |
| Correo | Ninguno | No sale ningún correo |
| Series y autorizaciones FEL | Serie `EJEMPLO`; UUID generado | No se consulta ni se envía nada a la SAT |

`identidades.ts` calcula los verificadores con `Nit` y `Dpi` del core. Una prueba recorre toda la lista: todos válidos, sin repetidos y dentro de los rangos. No entra ningún dato del dueño, su familia ni su finca.

### 5. Fechas

`--dia` es el día en que se enseña (por omisión, hoy) y **nunca es posterior a hoy**: el servidor rechaza lo futuro y faltaría parte de diciembre. Una función pura calcula las fechas desde el **lunes base**, `LB`:

| `--dia` | `LB` | Para qué |
|---|---|---|
| Del 4 al 31 de enero de 2027, si es hábil | **4-1-2027, fijo** | Enseñar. La historia de 2026 y sus cifras no cambian con el día |
| Cualquier otro día permitido | El lunes de su semana | Solo ensayo. Avisa en la terminal y en la hoja de cifras: «No sirve para enseñar: la siembra o los meses quedan fuera de época» |

- La finca va por semanas desde `LB` (empieza en `LB − 217 días`, el 1 de junio). El comercio y la oficina van por los cuatro meses completos antes de `LB`.
- **Si se enseña después del 4 de enero**, a la finca se le agregan las semanas ya terminadas, con sus días de cuadrilla y su corte, y los días hábiles de la semana en curso antes de `--dia`. Siempre queda **sin aprobar la última semana terminada**
  y sin depositar el último corte. Se pagan además las obligaciones de diciembre que vencen en enero (tabla de abajo). Lo del 31 de diciembre no cambia.
- **El corte de papaya cae en lunes en toda la historia de 2026** (decisión de DEMO-2); solo el corte en vivo es del día en que se enseña.
- `habil(fecha)`: si cae en domingo, asueto nacional, **fiesta local de la empresa** o 24 o 31 de diciembre, usa el día hábil anterior. Los asuetos se leen de Planilla.
- Nadie trabaja en domingo ni en asueto, y el asueto se paga (PL-DESC-a). El 24 y el 31 de diciembre se anota «Medio día», por la mañana.

**Pagos de enero.** Plazos: ISR opcional mensual y retenciones de ISR, a más tardar el viernes 15 de enero (diez días hábiles: LAT, arts. 48 y 49; Código Tributario, art. 8); constancia de retención al arrendante, el viernes 8 (cinco días, art. 48); IGSS, el
miércoles 20 (Acuerdo 1421 de la Junta Directiva, art. 9). El IVA general y el 5 % de pequeño contribuyente de diciembre vencen el 31, domingo, y pasan al lunes 1 de febrero: **no se cargan en enero**. Falta confirmar si la SAT declara otro día inhábil.

Se carga el ISR y las retenciones el **14 de enero** y el IGSS el **19**, cada uno solo si `--dia` es igual o posterior:

| Empresa | El 14 | El 19 | Banco después |
|---|---|---|---|
| A | ISR 2,200.00 y retención 150.00 | IGSS 1,785.00 | 88,322.63 el 14 y **86,537.63** el 19 |
| Comercio | Nada (punto 7) | IGSS 1,470.00 | **44,826.88**, con el dinero guardado |
| Finca | Nada | IGSS de diciembre, según su declaración | Lo calcula la comprobación. El 5 % de 1,865.00 sigue pendiente |
| B | Nada | Nada | 33,000.00. Su IVA de 960.00 vence el 1 de febrero |
| C | Nada | Nada | 33,100.00. Su 5 % de 900.00, igual |

No incluyen las ventas ni los cobros hechos en vivo.

Las fechas de abajo son las del **lunes 4 de enero de 2027**.

### 6. La finca, mes a mes

Finca en Zacapa. Lotes en manzanas: M-1 (8, maíz), S-1 (3, milpa para picar), T-1 (**5**, tabaco), P-1 (3, papaya sembrada en enero de 2026). La empresa empieza a usar Arrancar el 1 de junio y **enciende Planilla el 2 de noviembre**.
Así ningún jornal se anota dos veces y El día de la cuadrilla cubre todo lo que se paga por planilla.

| Mes | Qué pasa |
|---|---|
| Junio | Banco Q170,000.00. P-1 entra con saldo inicial de Q46,500.00 y su presupuesto. Siembra de M-1 del 8 al 12 y primera abonada. Compras de M-1: insumos 19,000.00 y mecanización 4,800.00 |
| Julio | Segunda abonada de M-1. Se siembra S-1 el 20: insumos 7,125.00 y mecanización 1,800.00. Riego de auxilio de M-1, 2,000.00. El 15 se paga el Bono 14 de junio de la cuadrilla: 1,044.89 |
| Agosto | Labores y aplicaciones |
| Septiembre | Primer corte de papaya el lunes 7, y de ahí uno por semana. Dobla de M-1 en la segunda quincena. Semillero de T-1 en la semana del 14 al 19, de 525 a 612 m²; sus insumos, 2,400.00, de contado |
| Octubre | Corte de S-1 entre el 12 y el 16 (**60 t**) y venta a un ganadero a Q350.00; picadora de arrastre con tractor y operador, que corta y pica: 60 t × 45.00 = 2,700.00; los 12 jornales son para orillas y acarreo. Tapisca de M-1 del 26 al 31, **en mazorca y con tuza**: 40 jornales; costales 1,540.00. Mecanización de T-1 6,400.00. El 31 termina la cuadrilla de temporada y se le paga el resto de sus prestaciones, 15,378.42 |
| Noviembre | Desde el 2, El día de la cuadrilla: 12 jornaleros. Trasplante de T-1 del 2 al 14, con planta de 49 a 61 días; insumos 20,000.00: 10,000.00 pagados y 10,000.00 por pagar. Desgrane de M-1 del 3 al 6: 440 qq × 6.00 = 2,640.00, **con la máquina y su gente incluidas**. La cosecha de **440 qq en grano** se registra el 6 y las ventas de maíz van después: 200 qq de contado a un coyote (dos ventas) y 140 qq al crédito a un intermediario |
| Diciembre | Venta de los últimos 100 qq al crédito. El intermediario paga 24,500.00; el segundo comprador abona 10,000.00. **Aguinaldo el 7.** El 8 es la fiesta de Zacapa. IGSS de noviembre. **Se cierra M-1 el 18** |
| Enero | El día de la demo se anota en vivo |

Cada mes, además: insumos de papaya 3,600.00; riego 1,200.00 hasta octubre y 2,400.00 desde noviembre, cuando también lleva T-1; y el 5 % de pequeño contribuyente sobre lo vendido el mes anterior.

**Jornales antes de Planilla: 360, es decir 60 semanas completas de una persona.** Eran 362. El séptimo de la tarifa solo es exacto en semanas de seis días, y 362 no se divide entre seis. M-1 y S-1 conservan los suyos.

| | Junio | Julio | Agosto | Septiembre | Octubre | Total |
|---|---:|---:|---:|---:|---:|---:|
| M-1 | 66 | 42 | 14 | 14 | 40 | 176 |
| S-1 | 0 | 14 | 10 | 0 | 12 | 36 |
| P-1 | 18 | 16 | 30 | 28 | 26 | 118 |
| T-1, semillero | 0 | 0 | 0 | 6 | 24 | 30 |
| **Total** | 84 | 72 | 54 | 48 | 102 | **360** |

- **Son jornales pagados.** Cada labor se anota una vez por semana, con fecha del último día trabajado, y cada persona suma seis jornales en la semana. La semana cuenta en el mes en que termina.
- **Asuetos:** en las semanas del 29 de junio, 14 de septiembre y 19 de octubre se trabajan cinco días; el asueto es el sexto jornal pagado y ya está dentro de los 360 (Código de Trabajo, arts. 127 y 129). Se anota junto con la labor de otro día de esa
  semana, nunca con fecha del asueto. Se gozan el lunes 29 de junio (traslado del 30), el martes 15 de septiembre y el martes 20 de octubre.
- La semana de la tapisca son 40 jornales de M-1, 4 del corte de papaya y 4 del semillero: 48, es decir, ocho personas.

- Bruto 57,258.00, menos 2,596.55 de cuota laboral: **54,661.45** netos. Se pagan **por quincena**, porque la ley no permite plazos mayores (Código de Trabajo, art. 92). Son notas de débito con el concepto «Jornales de campo».
- IGSS de esos meses, laboral y patronal (15.50 %): **8,332.61**, cada uno a más tardar el día 20 del mes siguiente: 1,944.28, 1,666.52, 1,249.89, 1,111.02 y 2,360.90. El último lleva el centavo del redondeo.
- Prestaciones de la cuadrilla de temporada: **16,423.31**, indemnización incluida, el mismo 30.55 % que ya está en el costo. Se pagan en dos partes: **1,044.89** el 15 de julio (Bono 14 de junio: 84 × 149.33 × 8.33 %; Decreto 42-92, art. 3) y
  **15,378.42** el 31 de octubre. Lleva indemnización porque la causa del trabajo subsiste: la papaya y el tabaco siguen (Código de Trabajo, arts. 26 y 82). Los 12 de Planilla son otras personas.

**M-1, la siembra que enseña ganancia** (toda su mano de obra es anterior al 2 de noviembre, con origen Cultivos):

| Concepto | Cálculo | Q |
|---|---|---:|
| Jornales, con séptimo | 176 × 159.05 | 27,992.80 |
| Prestaciones | 176 × 149.33 × 30.55 % | 8,029.18 |
| Cuotas patronales | 176 × 149.33 × 10.67 % | 2,804.30 |
| Insumos | 8 bolsas de semilla × 625 + 24 qq de 15-15-15 × 310 + 16 qq de urea × 295 + 16 L de herbicida × 55 + insecticida 8 mz × 120 + 440 costales × 3.50 | 20,540.00 |
| Mecanización | Factura asignada | 4,800.00 |
| Desgrane con máquina | 440 qq × 6.00 | 2,640.00 |
| Riego de auxilio | Factura asignada | 2,000.00 |
| **Costo** | Q156.38 por quintal | **68,806.28** |
| **Venta** | 440 qq (55 por manzana) × 175.00 | **77,000.00** |
| **Ganancia** | 10.6 % de la venta | **8,193.76** |

- Es la ganancia **antes del 5 % del IVA**, que son 3,850.00. No incluye renta de la tierra (es propia), administración ni el trabajo de la dueña.
- **Por cotejar antes de cargar:** el precio del maíz, con el informe del MAGA de noviembre de 2026 (Q175.00 está en el límite alto para un coyote), y los de la semilla, el 15-15-15 y la urea, que no tienen fuente. Con el maíz a Q160.00 la ganancia sería 1,593.72;
  cada Q10.00 más por quintal de abono la baja Q400.00. Los 40 jornales de tapisca (11 qq por jornal) solo se sostienen si se tapisca con tuza.
- El redondeo de las cargas es por labor: repartido en varias labores puede variar unos centavos. La prueba suma las labores reales con `costoDeLabor` y exige igualdad exacta contra esa suma, no contra la tabla.

**S-1** cierra casi a la par: mano de obra 7,941.74 + insumos 7,125.00 + mecanización y picadora 4,500.00 = 19,566.74; venta 60 t × 350.00 = 21,000.00; ganancia **1,433.26**. El producto se llama «Maíz picado para silo (verde)»: se vende recién
picado, sin fermentar y sin merma. No entra en el guion principal. **Se programa de última**, pero sus datos se cargan en su fecha, porque el kardex lo necesita; quitarla es quitar su tabla de datos.

**P-1.** Cortes de 30, 40, 50, 60, 70 y 80 cajas y después 11 de 90: **1,320 cajas** a Q55.00. La caja es de 12 a 13 frutas medianas. **T-1.** Producción esperada: 150 qq de tabaco curado (30 por manzana). De T-1 y P-1 se enseñan las tres cifras:
lo registrado, la mano de obra estimada de la cuadrilla y el total **con ella**. La nota de que no la incluye sale solo en Rentabilidad, que para estas dos no se abre. **No se enseña su ganancia.** Las 1,320 cajas son un rendimiento conservador para tres manzanas: no se
presentan como buena producción.

**Otras cifras al cerrar la carga:**

| Cifra | Q | De dónde sale |
|---|---:|---|
| Ventas | 170,600.00 | Maíz 77,000 + maíz picado 21,000 + papaya 72,600. Bajo el techo de 2026 (500,285) |
| 5 % de pequeño contribuyente | 8,530.00 | Septiembre 495.00, octubre 1,957.50, noviembre 4,212.50 y diciembre 1,865.00. Los tres primeros están pagados (6,665.00) |
| Por cobrar | 7,500.00 | 17,500 − 10,000 |
| Dinero guardado sin depositar | 4,950.00 | El último corte de papaya; los otros 16 se depositaron dos días después |
| Por pagar | 10,000.00 | De los 22,400.00 de insumos de tabaco se pagaron 12,400: 2,400 en septiembre y 10,000 en noviembre |
| Recibo semanal de quien fue seis días por jornal | 911.05 | 6 × 128.00 + séptimo 128.00 + bonificación 58.33 − IGSS 43.28 **[M]** |
| IGSS de noviembre | 6,666.24 | 15.50 % de 43,008.00 (cuatro semanas), si todos ganan solo el jornal; con los cortadores, unos **6,719.04** |
| Aguinaldo al 30 de noviembre | 3,711.96 | 12 × 309.33, si todos ganan solo el jornal. La novedad de cada persona se calcula con lo que devengó: con cuatro cortadores fijos suma **3,746.44** |
| Banco al final | **47,823.63** | Con 911.05 para los 12 en las ocho semanas pagadas. La comprobación usa los recibos reales |

- Con el 4 de enero, el banco nunca baja de **Q44,550.17** (7 de diciembre). El representante pidió al menos 15,000.00. Se empieza con 170,000.00: con 150,000.00 bajaba del piso al enseñar desde el 18 de enero, porque cada semana que se agrega paga unos 11,000.00 y su corte ingresa 4,950.00 (corregido en la revisión de DEMO-2). No se empieza con menos para que el piso aguante aunque el corte, y con él su depósito, caiga otro día.
- Quien corta papaya gana algo más que el jornal, también en el séptimo y en los asuetos: por eso el banco real terminará unos **Q770** abajo de la tabla (682 de recibos, 53 de cuotas y 34 de aguinaldo), cerca de 47,054, y su mínimo, unos Q440 abajo, cerca de
  44,110. Supone que cortan **siempre las mismas cuatro personas**. El aguinaldo de cada una es de unos 317.95; ponerles 309.33 sería pagarles de menos.
- **Antes de la primera planilla**, el cargador crea la localidad Zacapa y su fiesta anual del 8 de diciembre, día completo, y pone esa localidad a los 12 jornaleros. Sin eso, Planilla no les paga ese asueto.
- **Semanas de planilla:** nueve, del 2 de noviembre al 3 de enero. Ocho quedan aprobadas y pagadas, hasta la del 21 al 27 de diciembre, con retiro, reparto y constancia. **La novena queda calculada y sin aprobar**, para aprobarla en vivo.
- Las semanas del 8 de diciembre, de Navidad y de Año Nuevo deben dar también 911.05 a quien no faltó **[M]**. Si no lo dan, es un defecto de Planilla con su propio paso: no se ajustan los datos para taparlo.
- **Aguinaldo:** novedad en la planilla ordinaria del 30 de noviembre al 6 de diciembre, pagada el 7, con su período de prestación (1-12-2025). El concepto no cotiza. **[M]** Si la ruta no lo permite, no se simula: queda provisionado y se dice.
- **Formas de pago:** por día (trasplante; limpia y calza hasta el 26 de diciembre; capado desde el 28 de diciembre; deshije desde el 4 de enero), riego por hora a **Q16.00**, siempre de día, y corte de papaya a **Q6.50 la caja** con cuatro personas con 23, 23, 22 y 22 cajas:
  149.50 y 143.00, promedio 146.25, sobre el mínimo. Son **siete labores** con esos precios ya puestos.
- **Ficha de cada jornalero:** tiempo indefinido, fecha de ingreso, jornal, jornada diurna de ocho horas por seis días, afiliación al IGSS y fecha de nacimiento de un mayor de edad.

### 7. El comercio, mes a mes

Ferretería en Chiquimula: vende materiales en el mostrador e instala. Seis artículos con existencia: cemento, varilla, pintura, cable, foco y llave. Trabajan **dos personas**, con 4,200.00 más 250.00 de bonificación cada una y 44 horas efectivas,
pagadas como 48.

Venta de un mes normal, con IVA: cemento 120 × 95, varilla 100 × 38, pintura 16 × 195, cable 8 × 420, foco 60 × 22 y llave 20 × 65 = **Q24,300.00**. Costo sin IVA (72, 28, 140, 310, 14 y 45): **Q17,900.00**. Cemento,
varilla y llaves (16,500) se venden de contado; pintura, cable y focos (7,800), al crédito a dos clientes.

| | Septiembre | Octubre | Noviembre | Diciembre |
|---|---:|---:|---:|---:|
| Factor del mes | 1 | 1 | 1.5 | 2 |
| Venta de contado | 16,500 | 16,500 | 24,750 | 33,000 |
| Venta al crédito | 7,800 | 7,800 | 11,700 | 15,600 |
| Facturas de servicio (tres clientes) | 8,960 | 8,960 | 8,960 | 8,960 |
| Costo de lo vendido | 17,900 | 17,900 | 26,850 | 35,800 |
| Compra a 30 días, con IVA | 20,048 | 30,072 | 40,096 | 20,048 |
| Sueldos líquidos | 8,494.28 | 8,494.28 | 8,494.28 | 8,494.28 |
| IGSS, IRTRA e INTECAP del mes anterior | 1,470.00 | 1,470.00 | 1,470.00 | 1,470.00 |
| Aguinaldo, antes del 15 | | | | 8,400.00 |
| Existencia al final | 17,900 | 26,850 | 35,800 | **17,900** |
| Por cobrar al final | 16,760 | 16,760 | 20,660 | **24,560** |
| Por pagar al final | 20,048 | 30,072 | 40,096 | **20,048** |
| Banco más dinero guardado | 58,135.72 | 57,463.44 | 55,017.16 | **46,296.88** |

- Saldos iniciales al 1 de septiembre: banco 60,000.00; existencia 17,900.00; por cobrar 6,720.00; por pagar 11,200.00. Los dos últimos se saldan en septiembre. La empresa ya operaba: por eso en septiembre paga el IGSS de agosto, y el aguinaldo es
  de año completo.
- Lo del crédito y las compras se paga el mes siguiente. Cada mes salen además alquiler 3,360.00 y luz 560.00. Sueldos, IGSS y aguinaldo son notas de débito, porque la cuenta no lleva Planilla. La cuota de diciembre (1,470.00) se paga en enero.
- El efectivo se deposita cada semana. El del último día queda guardado: los medios se ven y la suma con el banco sigue siendo 46,296.88.
- Se reparten en unas 24 ventas al mes. La última lleva el resto, para que cantidades y totales den exacto. **Ninguna de contado pasa de Q5,000.00.** Lo del crédito se cobra por transferencia, que entra a Bancos.
- Sin tarjeta (CXC-5t).
- **El comercio no carga IVA ni ISR en ningún mes, tampoco en enero;** si preguntan: esos pagos se dejaron fuera de la demo. Con impuestos al día (ISR 5,207.77 e IVA 1,066.50, de octubre a diciembre) el banco sería 40,022.61: el saldo **no se presenta como
  dinero libre ni como utilidad**.

**Margen del mostrador en los cuatro meses**, como sale en «Ventas por producto» (no hay una pantalla con la ganancia total). Vendido 133,650.00; sin IVA, 119,330.44; costo 98,450.00; diferencia 20,880.44.

| Cemento | Varilla | Pintura | Cable | Foco | Llave |
|---:|---:|---:|---:|---:|---:|
| 8,462.18 | 3,260.68 | 3,001.36 | 2,860.00 | 1,862.11 | 1,434.11 |

El IVA se redondea por venta: las cifras exactas las fija `datos.ts` con las líneas reales.

### 8. La oficina contable, mes a mes

**Empresa A**, Mantenimientos Jocotal: presta servicios y no lleva inventario. **Inicia operaciones el 1 de septiembre**, con apertura desde la carga: Bancos 80,000.00 contra Capital, que deja en cero el puente de apertura. Cada mes, de septiembre a
diciembre:

| Hecho | Q | Cómo llega a Contabilidad |
|---|---:|---|
| Facturas de venta | 40,000.00 + IVA 4,800.00 | Solas, desde Libro de ventas: una partida por factura, contra Clientes |
| Compras y gastos, alquiler incluido | 18,000.00 + IVA 2,160.00 | Solas, desde Libro de compras |
| De ellos, el alquiler | 3,000.00 + IVA 360.00, menos **150.00** de ISR retenido (5 %) | Sola; la retención se entera el mes siguiente |
| Cobro de lo del mes anterior | 44,800.00 | Solo, desde Bancos |
| Pago de lo del mes anterior | 20,010.00 a proveedores y 150.00 de retención | Solos, desde Cuentas por pagar y Bancos |
| Planilla: dos personas, sueldos 4,200.00 y 6,000.00 más 250.00 de bonificación cada una | Líquido 10,207.34 | Sola |
| Cuota laboral 492.66 y patronal 1,292.34 | 1,785.00 | Sola; se paga el mes siguiente |
| IVA por pagar | 2,640.00 | Partida manual 1; se paga el mes siguiente |
| ISR opcional simplificado: 5 % de 30,000 y 7 % de 10,000 | 2,200.00 | Partida manual 2; se paga el mes siguiente |
| Aguinaldo al 30 de noviembre, solo en diciembre | 2,543.01 (10,200 × 91 ÷ 365) | Sola, contra su provisión |

**Las ventas se asientan solas** (DEMO-OFICINA): cada factura, el día de su emisión, Clientes contra Ventas e IVA débito fiscal. La oficina no tiene Ventas y cobros, así que se enlazan `clientes`, `ingresos_por_ventas` e
`iva_debito_fiscal`. El cobro no se duplica: la factura mueve Clientes, Ventas e IVA; la nota de Bancos, Bancos y Clientes. Ninguna partida a mano mueve Clientes.

**Las dos partidas manuales** llevan fecha del último día del mes (8 en A y 3 en B en total):

| # | Partida | Debe | Haber | Respaldo |
|---|---|---|---|---|
| 1 | Liquidación del IVA | IVA débito fiscal 4,800.00 | IVA crédito fiscal 2,160.00 e IVA por pagar 2,640.00 | Libros de compras y ventas (SAT-2237) |
| 2 | ISR del mes | Gasto de ISR 2,200.00 | ISR por pagar 2,200.00 | Datos para el ISR mensual |

- Los pagos de impuestos en Bancos llevan conceptos enlazados a IVA por pagar, ISR por pagar y Retenciones de ISR por pagar.
- **Aguinaldo:** la planilla de A es mensual y la de diciembre saldría tarde. Va en una **complementaria de noviembre** pagada antes del 15 de diciembre, creada antes de cerrar noviembre **[M]**. Vale lo mismo que en la finca si la ruta no lo permite.
- Las dos personas entran el 1 de septiembre, con contrato escrito y jornada diurna de 44 horas efectivas, pagadas como 48. Con cuatro meses de sueldo en el año, la retención de ISR esperada es cero **[M]**.

| Saldo de A al final del mes | Septiembre | Octubre | Noviembre | Diciembre |
|---|---:|---:|---:|---:|
| Bancos | 69,792.66 | 77,600.32 | 85,407.98 | **90,672.63** |
| Clientes | 44,800.00 | 44,800.00 | 44,800.00 | 44,800.00 |
| Proveedores | 20,010.00 | 20,010.00 | 20,010.00 | 20,010.00 |
| Retenciones de ISR por pagar | 150.00 | 150.00 | 150.00 | 150.00 |

En diciembre, el resultado acumulado **antes de provisiones laborales** es Q31,230.64 y el patrimonio, Q111,230.64. Es igual a 90,672.63 + 44,800.00 + 2,543.01 de provisión ya usada − 20,010.00 − 150.00 − 2,640.00 − 2,200.00 − 1,785.00. Las
provisiones de aguinaldo, Bono 14 y vacaciones las calcula la aplicación y bajan los dos; la de indemnización no se lleva, por decisión de la empresa. Septiembre, octubre y noviembre quedan **cerrados**; diciembre queda listo para cerrar en vivo. Se cierra el **mes**, no el ejercicio.

**Bandeja de la SAT de A:** tres DTE recibidos ficticios de enero, importados y **sin registrar**, para el guion. Uno es del arrendante, con retención. Llevan fecha entre el 2 de enero y `--dia`, y no mueven diciembre.

**Empresa B, sobre utilidades** (noviembre y diciembre, sin planilla): apertura 25,000.00. Cada mes vende 12,000.00 + 1,440.00 (su factura se asienta sola) y gasta 4,000.00 + 480.00; IVA 960.00. En diciembre, provisión del ISR: 25 % de 16,000.00 = 4,000.00. Bancos
**33,000.00**, resultado **12,000.00** y patrimonio **37,000.00** (33,000 + 13,440 − 4,480 − 960 − 4,000). El trimestre de octubre a diciembre no lleva pago trimestral: se paga con la declaración anual, a más tardar el
31 de marzo de 2027 (LAT, arts. 38 y 39). El ISO no aplica: B está en sus primeros cuatro trimestres de operación (Decreto 73-2008, art. 4, literal c). A tampoco lo paga, por estar en el opcional simplificado (literal f). Se carga de última.

**Empresa C** (noviembre y diciembre): solo libros y Bancos, **sin iniciar Contabilidad**. Ventas 18,000.00 y compras 6,000.00 al mes, cuota de 900.00 pagada el mes siguiente. Cobra y paga de contado. Banco: 10,000.00 al inicio y **33,100.00** al final.

**Nomenclatura.** El sistema no trae una. El cargador importa por Excel unas 45 cuentas y sus enlaces, con las mismas rutas que usaría un contador. No pueden faltar: Bancos; Clientes con tercero; IVA crédito e IVA débito, separadas; Proveedores; IVA por
pagar; ISR por pagar; Retenciones de ISR por pagar; Sueldos por pagar; Cuotas del IGSS por pagar; las cuatro provisiones laborales; Capital; Reserva legal; Resultados acumulados; Resultado del ejercicio; Puente de apertura; Ventas; Sueldos; Bonificación
incentivo; Cuotas patronales; el gasto de cada prestación; Alquiler; Servicios; Honorarios; Gastos bancarios; y Gasto de ISR, en su propio renglón después del resultado de operación. El archivo se queda en la carpeta de la demo; ofrecerlo como plantilla del
producto es otra decisión.

### 9. Cómo se carga

```bash
npm run demo:cargar -w servidor -- --dia 2027-01-04   # crea la base, migra, siembra, carga y comprueba
npm run demo:cargar -w servidor -- --queseria          # lo mismo, con la quesería de ejemplo aparte (EJ-QUESERIA)
npm run demo:cargar -w servidor -- --carniceria        # la quesería y, en su misma cuenta, la carnicería (EJ-CARNICERIA)
npm run demo:comprobar -w servidor                    # solo la comprobación, sin escribir
npm run demo:reponer -w servidor                      # vuelve a dejarla recién cargada, desde su copia
npm run demo:servir -w servidor                       # API y PWA juntas en :3110, con la base de la demo
npm run demo:borrar -w servidor                       # borra las dos bases y la carpeta propia de la demo
```

**Cómo funciona:**

1. `entorno.ts` revisa las barreras y arma las variables **antes** de importar la aplicación: `DATABASE_URL` y `DATABASE_URL_PROPIETARIO` hacia `arrancar_demo`, `RUTA_ALMACENAMIENTO` y `RUTA_CONFIG_INSTALACION` en una carpeta propia que ignora Git. También fija
   `URL_PUBLICA=http://localhost:3110`, `PUERTO` y `RUTA_CLIENTE`, sin tomarlas del `.env` de desarrollo. En el proceso que carga va `NODE_ENV=test`, que hoy solo apaga el registro.
2. Si la base existe, la borra y la crea otra vez, con el orden de `crearBase`: dueño, `grant connect` y `revoke temporary`. Migra y siembra el usuario de soporte.
3. `construirAplicacion()` en el mismo proceso, y todo lo demás con `app.inject`: las mismas rutas, guardias, RLS y casos de uso que la pantalla. **Nada de SQL en los datos.** El único SQL es crear, copiar y borrar bases.
4. Soporte da de alta la cuenta; después cada usuario inicia sesión **una vez** y reutiliza su cookie, porque el inicio de sesión admite 10 intentos por minuto. Las importaciones se quedan en 5 con su ensayo por minuto. Hay más topes (autorizaciones 20, reportes de
   cartera 30, subidas 30, exportaciones 10): ante un **429**, que no procesó nada, `cliente.ts` espera lo que pide la respuesta y reintenta; es la única respuesta inesperada que no detiene la carga.
5. Las tres empresas se cargan una tras otra y cada una en orden de fecha. El orden importa: el kardex y los correlativos lo necesitan.
6. Corre la comprobación. **Solo si pasa**, copia la base a `arrancar_demo_copia`; `demo:reponer` usa esa copia. No se copian archivos: la demo no lleva adjuntos.

- **`demo:servir`** compila antes el cliente, o se detiene y dice cómo hacerlo: sin esa carpeta solo responde `/api`. No corre `principal.ts`: ni correo ni carga del Banguat. No usa `NODE_ENV=production`, para que la cookie sirva sin https.
- **Reponer o borrar con la demo abierta:** PostgreSQL no copia ni borra una base en uso. La orden se niega y pide cerrar `demo:servir`.
- **Las cargas completas no entran a la suite común.** Corren a pedido, con `demo:cargar`, que ya comprueba todo.
- **Es repetible:** cantidades y nombres salen de tablas fijas, sin azar; dos cargas con el mismo `--dia` el mismo día real dan las mismas cifras. Los identificadores sí cambian.
- **Si algo falla,** se detiene en la primera respuesta inesperada y dice empresa, paso, ruta y mensaje. No continúa a medias ni deja copia. No escribe contraseñas ni cookies.
- **Cuánto tarda:** no se ha medido. La cuenta de solicitudes da unas 1,100 (finca 500, comercio 280, oficina 320), más crear y migrar la base. Meta: **menos de 10 minutos** la carga y menos de 1 la reposición **[M]**. No corre a la vez que
  la suite completa.

**Barreras contra producción.** Se revisan todas antes de abrir una conexión de escritura, y también al borrar:

| # | Se niega si |
|---|---|
| B1 | El `NODE_ENV` recibido es `production` |
| B2 | El servidor de `DATABASE_URL` **o** de `DATABASE_URL_PROPIETARIO` no es `localhost`, `127.0.0.1` ni `::1`, o las dos no llevan el mismo servidor y puerto |
| B3 | El nombre de la base no es exactamente `arrancar_demo` o `arrancar_demo_copia`. Está fijo en el código, sin opción para cambiarlo, y se revisa en las dos direcciones |
| B4 | La base ya existe y tiene alguna cuenta que no es de las tres |
| B5 | Falta `DEMO_CONTRASENA` |
| B6 | El código no está: `src/demo` queda fuera de `tsconfig.construccion.json`, así que **no llega a `dist` ni a la imagen**. Una prueba lo revisa |
| B7 | La carpeta que se va a borrar no es la propia de la demo, con su ruta fija |

B2 no distingue un túnel hacia un servidor real; B3 y B4 cubren ese caso.

`npm run bd:sembrar -- --demo` se queda como está: crea una cuenta vacía para desarrollo.

### 10. La comprobación automática

Lee por la API con el propietario de cada empresa. Compara en centavos y con tolerancia cero. Termina con error si algo no da.

| Empresa | Qué se compara |
|---|---|
| Todas | Entradas menos salidas de cada cuenta contra el saldo de Bancos; por pagar contra documentos menos pagos; ningún saldo de banco negativo en ninguna fecha, y el de la finca nunca bajo 15,000.00 |
| Finca y comercio | `cuadre-del-kardex` sin diferencias; existencia por artículo = entradas − salidas, nunca negativa; nada «Por descargar» |
| Finca y comercio | Continuidad de las numeraciones: sin faltantes ni documentos por revisar (se carga en orden de fecha) |
| Finca y comercio | Por cobrar = ventas al crédito y facturas − cobros; `antiguedad` = `saldos-por-cliente`; depósitos de Ventas y cobros = sus movimientos en Bancos |
| Finca | Cada planilla = suma de sus recibos; lo entregado = lo retirado; retiros abiertos, 0 |
| Finca | Novedades de una semana pagada = las de sus días de cuadrilla: ni faltan ni sobran |
| Finca | Costo de M-1 = labores + insumos + asignaciones; 440 qq cosechados = 440 vendidos; ninguna venta de maíz antes de la cosecha del 6 de noviembre; ganancia = venta − costo |
| Finca | Prestaciones de la cuadrilla de temporada: 1,044.89 + 15,378.42 = 16,423.31; 360 jornales, ninguno con fecha de domingo ni asueto |
| Finca | El 8 de diciembre pagado a los 12; el aguinaldo de cada persona = lo que devengó en noviembre ÷ 12 |
| Finca | 5 % pagado de cada mes = 5 % de sus ventas; cuota del IGSS de noviembre = 15.50 % de su base; IRTRA e INTECAP en cero |
| Finca | Papaya: 1,320 cajas cosechadas = 1,320 vendidas; ningún corte en domingo ni asueto |
| Finca | Semanas de planilla sin hueco; solo la última terminada está sin aprobar; aguinaldo pagado a los 12 antes del 15 de diciembre |
| Finca | Ningún jornal con origen Cultivos desde `origen_desde`; ningún día de cuadrilla antes |
| Comercio | Las cuatro columnas del punto 7, mes por mes; ninguna venta de contado sobre 5,000.00 |
| A y B | Cuadraturas a cada fin de mes: `cuadra: true`, sin diferencias, `sinEnlace` vacío y `pendientes` vacío |
| A y B | Hechos sin partida: 0; balance de comprobación con Debe = Haber; puente de apertura en 0.00 |
| A | Los tres primeros meses cerrados; la revisión del cuarto (diciembre), sin hallazgos que impidan cerrar |
| A, cada mes | Ventas del mayor = Libro de ventas sin IVA |
| A y B | Cada factura de venta tiene exactamente una partida contabilizada, y ninguna partida a mano mueve Clientes |
| A, cada mes | IVA débito y crédito en cero después de liquidar; IVA por pagar = datos del SAT-2237; ISR por pagar = «ISR mensual» del Libro de ventas |
| A, cada mes | Retenciones por pagar = retenciones del Libro de compras; Clientes del mayor = facturas − cobros, cliente por cliente |
| Comercio | Ningún pago de IVA ni de ISR |
| Todas, con `--dia` de enero | Los pagos del punto 5, solo los que ya tocan |
| Comercio y B | Ninguna retención propuesta: todos sus proveedores van sobre utilidades |
| A | Tres DTE de enero en la bandeja, sin registrar |
| A | Auxiliar de Clientes: lo de cada cliente = el mayor (44,800.00), y 0.00 «sin tercero»: cada cobro lleva su cliente (DEMO-6e y DEMO-OFICINA) |
| Finca | Rentabilidad sin «Líneas del período sin asignar»: los conceptos de egreso son no asignables (DEMO-6e) |
| Comercio | La factura del último mes, autorizada y en contraseña; lo que espera en contraseñas = lo que se debe (DEMO-6e) |
| Todas | La guía de Inicio de cada empresa sin pasos pendientes, salvo Localidades, que es opcional (DEMO-6e) |
| A | Líquidos y cuotas de Planilla = Sueldos y Cuotas por pagar en el mayor |

Además, `demo:cargar` escribe la hoja para la reunión (`servidor/almacenamiento-demo/hoja-para-la-reunion.md`) con las cifras que el guion menciona, leídas de la aplicación, los usuarios sin contraseñas y qué abrir en cada minuto.

### 11. Los guiones

**Las cifras se leen de la hoja de la reunión**, que escribe `demo:cargar`. Las que citan estos guiones son las del lunes 4 de enero de 2027 y todas salen en ella; en un ensayo con otro `--dia` cambian las que dependen de la fecha.

**Antes de cada reunión:** `demo:reponer`, `demo:servir` y sesiones ya abiertas en **dos perfiles del navegador** (o uno normal y uno privado), ninguno el de desarrollo: la cookie se llama igual en todos los puertos y una sesión cierra la otra.

**Celular.** Por `http` a la dirección de la computadora **no funciona**: la página puede salir en blanco, el servidor rechaza un origen distinto de `URL_PUBLICA` y faltan funciones del navegador que usa la cuadrilla.

1. **Por cable USB:** depuración USB activada y `adb reverse tcp:3110 tcp:3110` desde Windows. El celular abre `http://localhost:3110`, el mismo origen que la computadora. No necesita red ni certificado, tampoco en la finca.
2. Si no funciona o es iPhone: https local con Caddy y su certificado instalado en el celular. Los dos equipos entran por esa dirección y `URL_PUBLICA` es esa.
3. Último recurso: la ventana de la computadora a 360 px.

DEMO-1 lo prueba en un celular real: iniciar sesión, ver los estilos y guardar **[M]**.

**En las tres se dice abiertamente (D3):**

- «Todavía faltan la factura electrónica y el pago por lote del aguinaldo y del Bono 14.» En la oficina, de las ventas: «la de efectivo, la de tarjeta, la de dólares, la factura especial y las retenciones que hace el cliente todavía no se contabilizan solas».
- «El sistema prepara los datos de las declaraciones; no las presenta.»

En finca y comercio, además: «Este comprobante no sustituye la factura. Mientras se conecta el certificador, la factura se emite aparte.»

**En las tres se evita:** `supergod`, la auditoría y las horas de registro, y cualquier dato real del cliente.

**Desde DEMO-6e** (tras el primer recorrido) los guiones siguen la pantalla real y la hoja trae las cifras **antes y después** de lo que se hace en vivo. Inicio ya no trae todos los accesos sueltos: muestra «Lo de todos los días» y, cerrado por módulo, «Todas las pantallas».

#### Finca (18 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–1 | Inicio | «Esta finca siembra tabaco, milpa y papaya. Los datos son inventados.» |
| 1–6 | **El día de la cuadrilla**, en el celular, como `fincacaporal` | Se anota **hoy**. Salen las 12 personas marcadas, 11 en el tabaco y 1 en riego: «La gente y lo que hacía ya vienen puestos; solo se anota lo que cambió». «Hoy toca corte»: **primero** se quitan del tabaco las cuatro que nombra la hoja y **después** se agrega Corte de papaya en P-1 con ellas y 23, 23, 22 y 22 cajas. Guardar: quedan 7, 1 y 4, y 90 cajas. En el orden contrario quedan en dos labores y se les parte el día. **Antes de «Guardar», poner 8 horas a Riego** (se paga por hora y la propuesta viene sin horas; sin ellas no deja guardar). El caporal no ve montos |
| 6–7 | Ciclos → T-1 → «Costos» | Antes de aprobar la planilla. «Gastado» (compras, repartos, jornales de temporada y lo de las planillas ya aprobadas), «Mano de obra estimada, por confirmar» (la semana sin aprobar y lo de esta semana) y el total con ella. En un día completo, el estimado y el total ya traen el día guardado en los minutos 1–6: suben Q1,764.88 (7 en Capado y 1 en Riego, con sus cargas); la hoja da antes y después. En asueto, medio día o descanso no se promete la subida y la hoja lo avisa. «Va en curso; todavía no se habla de ganancia.» |
| 7–10 | Planillas | La última semana terminada, ya calculada: recibo con séptimo, bonificación e IGSS. Del 4 al 9 de enero trae su asueto pagado; del 11 en adelante, el asueto se enseña abriendo la del 28 de diciembre. La aprueba `fincaduena`. «Quien calcula no aprueba.» Al aprobar, lo de esa semana en T-1 pasa de estimado a «Costo registrado» y sus cifras cambian |
| 10–14 | Ciclos → **M-1** → «Ver rentabilidad» | El reporte sale filtrado por el ciclo. «Le costó Q68,806.24, Q156.38 el quintal. Vendió 440 quintales en Q77,000.00, a Q175.00 cada uno, y ganó Q8,193.76, antes del 5 % del IVA; de esa venta todavía le deben Q7,500.00.» |
| 14–17 | **Cosecha**, venta de papaya a un coyote y Por cobrar | **Primero** la cosecha de hoy, 90 cajas en P-1, con «Cómo se midió: Conteo». Avisa que P-1 no tiene producción esperada y que el costo sale del acumulado: es lo esperado. Después se venden de contado (4,950.00, sin segunda persona). En «Motivo de control» elija **Pendiente de factura electrónica** y diga: «Mientras se conecta el certificador, la factura se emite aparte» |
| 17–18 | Bancos (Cuentas bancarias) y después Cuentas por pagar → Reportes → «Saldos por proveedor» | Lo que hay y lo que se debe: «Saldo acreedor (se debe)» Q10,000.00. La cifra está en el reporte, no en Documentos por pagar |

**Si preguntan:**

- *Cómo se paga la planilla.* El guion no la paga. Con la semana ya aprobada: Planilla → Pagos y retiros → «Retirar efectivo» (nota de débito, custodio la dueña), se reparte y salen los «Recibos para firmar». Por transferencia no: los jornaleros no tienen cuenta y no se les inventa.
- *«Yo pago menos de Q128.»* «La tarifa es de cada finca. Esta usa una que cumple el mínimo.»
- *«No tengo a todos en el IGSS.»* «El programa lo registra y le avisa.» No se sugiere que omitirlo esté bien.
- *Precio del maíz.* «Es un precio de ejemplo.»
- *IRTRA e INTECAP.* «En esta finca no se pagan: la agricultura no está afecta al IRTRA y tiene menos de 10 trabajadores con más de un año. Cada empresa lo revisa con su contador.»
- *La papaya.* «Ya carga el costo de formarla y sigue cosechando; su resultado se ve al cerrar.»
- *El SAT-2237.* «Es para el régimen general; el menú trae todos los formularios.» El SAT-2046 sí es el de la finca.
- *Aguinaldo.* «Ya se pagó, antes del 15 de diciembre. Hoy se registra persona por persona; el pago por lote viene después.»
- *Libro de salarios.* No se dice que el recibo lo sustituye.
- *Las horas de registro.* «Los datos se cargaron juntos para la demostración.»

**Se evita:** la rentabilidad sin filtro; anotar en domingo, asueto o sábado de medio día; «Vino unas horas»; horas extra en labores peligrosas o a destajo; riego de noche; cambiar a alguien de grupo; comida, montos fijos y comisiones; renta en especie; la ganancia de T-1 y P-1; vender varios lotes en una línea; cables y pantes; decir que lo de S-1 es silo ya fermentado.

#### Comercio (17 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–1 | Inicio | «Una ferretería que también instala.» |
| 1–6 | Turnos de caja y **Mostrador**, como `tiendacajera` | Abrir turno con Q200.00. Vender 2 cementos y 3 focos (Q256.00) en efectivo, con vuelto. En «Motivo de control» elija **Pendiente de factura electrónica**. «Este comprobante no sustituye la factura. Mientras se conecta el certificador, la factura se emite aparte.» |
| 6–8 | Kardex del artículo vendido | Se pone «desde» la fecha de inicio de la demo (la da la hoja). La existencia bajó sola |
| 8–11 | Por cobrar, Antigüedad de saldos y **Cobrar** | Quién debe; se cobran Q1,000.00 de Constructora Cedral por transferencia, desde «Cobrar» |
| 11–14 | Ingreso de facturas, entrada a bodega y **Nuevo pago** | Se registra la compra de ejemplo que la hoja trae para copiar (NIT, serie, número y autorización) y su entrada a bodega (revise que diga Cemento (saco) y ponga 10). Después se paga **la factura que ya estaba lista**, autorizada y en contraseña, por transferencia. «La compra nueva queda por pagar». |
| 14–16 | **Ventas por producto** | Margen de cada artículo; la hoja da el de antes y el de después de la venta en vivo. Noviembre y diciembre se enseñan con dos consultas; no hay vista por mes |
| 16–17 | Caja como `tiendacajera`; **Cierres de caja** como `tiendadueno` | La cajera cuenta Q455.00 (**2 de Q200, 1 de Q50 y 1 de Q5**), Q1.00 de menos, y cierra: ve el resumen de lo contado, no lo esperado. El dueño abre el reporte: «Ella cuenta sin saber cuánto debía haber; usted ve la diferencia» |

**Si preguntan por los impuestos:** «Esos pagos se dejaron fuera de la demo». **Pedidos por entregar:** «Es para lo que se cobra hoy y se lleva mañana».

**Se evita:** decir que emite FEL, que se puede vender sin factura o que la factura puede esperar (en ventas se emite al entregar: Ley del IVA, art. 34); presentar el banco como dinero libre; citar una «ganancia bruta» total, que no sale en pantalla; la declaración o el IVA por pagar, porque las ventas de control no están en el Libro; tarjeta; «No se cobró»; prometer Contabilidad para sus ventas.

#### Oficina contable (20 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–2 | Cambio de empresa y accesos | «Tres clientes, cada uno con su régimen. Su auxiliar solo entra a los que usted le dé.» |
| 2–5 | A: **bandeja de la SAT** | Se registra el DTE del arrendante: IVA y retención. Su partida se abre con «Ver partida», en la ficha del documento |
| 5–8 | A: Libros de compras y ventas y SAT-2237 | Del último mes: IVA de Q2,640.00. «Son los datos para declarar.» |
| 8–10 | A: Retenciones e ISR mensual | Retención de Q150.00 e ISR de Q2,200.00 |
| 10–12 | A: Planillas, la **ordinaria** del último mes | Recibos y, en la misma ficha, «Ver partida». En «Planilla del período» se elige la ordinaria, no la complementaria del aguinaldo, que es la que abre |
| 12–14 | A: **Las ventas se contabilizan solas; el contador liquida los impuestos** | Partidas del último mes con «Venta con factura» en «Buscar por glosa» (salen dos) y se abre la de Hotel Guayabal: Clientes Q28,000.00 contra Ventas Q25,000.00 e IVA débito Q3,000.00. Se busca «de 2026-12» (salen las dos a mano; con el mes a secas saldrían también las compras). Reportes → «Auxiliar por tercero» de Clientes, del mismo mes: Q28,000.00 y Q16,800.00, total Q44,800.00. «Cada factura del libro ya trae su partida, igual que las compras, la planilla y el banco. A usted le quedan dos al mes: la liquidación del IVA y el ISR, porque ahí decide el contador.» |
| 14–16 | Cuadraturas y revisión del último mes | **Poner el corte** en el último día del último mes (la pantalla abre con la de hoy). Cada cuenta comparada: módulo, mayor y diferencia cero (Bancos, Proveedores y las provisiones de Planilla) |
| 16–18 | Balance general, estado de resultados e impresión de libros | **Balance general:** poner la fecha de corte (31/12/2026; abre con la de hoy). **Estado de resultados:** pide un período y abre del 1 de enero a hoy: poner primero la inicial, 01/09/2026, y la final, 31/12/2026. Las firmas son ficticias, con «(ejemplo)». Imprimir y exportar. Si preguntan por los avisos de impresión: «El programa le recuerda lo que falta» |
| 18–19 | Cerrar el último mes | «Se cierra el mes, no el ejercicio.» Solo si la revisión del ensayo salió limpia |
| 19–20 | Servicios Llovizna (B) y Librería Madrugada (C); A es Mantenimientos Jocotal y el selector las ordena por nombre | Una sobre utilidades, y un pequeño contribuyente solo con libros. No se abren Planilla ni los formularios que no aplican |

**Se evita:** decir que los impuestos se asientan solos, que el sistema presenta declaraciones o que **toda** venta se contabiliza sola; registrar una compra sin destino (LC-DP); abrir Contabilidad en C; plantaciones sin Activos fijos.

#### Cifras con la demo del lunes 4 de enero de 2027 (DEMO-6e)

Leídas de la hoja con el reloj adelantado, haciendo en vivo lo de los guiones (sondeo, no queda en el repositorio).

| Guion | Antes | Después |
|---|---|---|
| Finca, cuadrilla | 11 en Capado y 1 en Riego (T-1) | 7, 1 y 4 en Corte de papaya (P-1), 90 cajas |
| Finca, semana sin aprobar (28/12 al 3/1) | Q11,040.70 | |
| Finca, T-1 (minuto 6–7, antes de aprobar) | Registrado 149,570.78; estimado 11,030.54; total 160,601.32 | registrado sin cambio; estimado 12,795.42; total 162,366.20 (suben 1,764.88) |
| Finca, dinero guardado / banco / por pagar | 4,950.00 / 47,054.05 / 10,000.00 | 9,900.00 / sin cambio / sin cambio |
| Comercio, por cobrar | 24,560.00 | 23,560.00 |
| Comercio, por pagar | 20,048.00 (20,854.40 con la compra) | 806.40 |
| Comercio, banco | 43,461.88 (más 2,835.00 guardados) | 24,413.88 |
| Comercio, existencia en bodega | 17,900.00 | 18,434.00 |
| Comercio, margen del cemento / del foco | 8,462.18 / 1,862.11 | 8,487.82 / 1,879.04 |
| Comercio, cierre de caja | esperado 456.00 | contado 455.00, diferencia -1.00 |
| Oficina, B (banco al 4/1/2027; resultado del 01/11 al 31/12/2026; patrimonio al 31/12/2026) | 33,000.00 / 12,000.00 / 37,000.00 | sin cambio |
| Oficina, A con corte 31/12/2026 (resultados del 01/09 al 31/12/2026) | resultado 22,730.64; patrimonio 102,730.64 | sin cambio |
| Oficina, A con la fecha de hoy | patrimonio 102,730.64 | 99,730.64 |
| Oficina, Cuadraturas de A | Bancos 90,672.63; Proveedores 20,010.00; provisiones 856.99, 3,400.00 y 1,700.00; diferencia cero | |

**Cifras de T-1 con el costo real (DEMO-COSTO-REAL, 2026-12-24).** Desde PL-11a a PL-11c, lo de cada planilla aprobada ya no se estima: entra en «Gastado» de la siembra. Calculado a mano desde los datos de la demo y las reglas
(jornal, séptimo, asueto, bonificación, IGSS patronal y provisiones, repartidos tarjeta por tarjeta), coincide al centavo con la aplicación, semana por semana.

| T-1, antes de guardar el día | Cargada para el 21-12-2026 | Cargada para el 4-1-2027 |
|---|---:|---:|
| Compras, repartos y jornales de temporada | 37,818.10 | 37,818.10 |
| Ocho planillas aprobadas | 111,236.68 | 111,752.68 |
| **Registrado** | **149,054.78** | **149,570.78** |
| Estimado (semana sin aprobar) | 15,001.53 | 11,030.54 |
| **Total** | **164,056.31** | **160,601.32** |
| Total tras guardar el día | 165,821.19 | 162,366.20 |
| Antes de estos pasos: registrado / estimado / total | 37,818.10 / 129,719.12 / 167,537.22 | 37,818.10 / 124,424.46 / 162,242.56 |

El total baja porque las ocho semanas aprobadas cuestan menos de lo que se estimaba de ellas:

| Línea (solo esas ocho semanas) | 21-12: estimado → registrado | Diferencia | 4-1: estimado → registrado | Diferencia | Por qué |
|---|---|---:|---|---:|---|
| Jornales y destajo | 66,560.00 → 66,560.00 | 0.00 | 65,792.00 → 65,792.00 | 0.00 | Es lo mismo |
| Séptimo | 11,093.33 → 11,568.84 | 475.51 | 10,965.33 → 11,558.60 | 593.27 | En una semana con asueto el séptimo promedia también el asueto |
| Asuetos | 0.00 → 2,884.24 | 2,884.24 | 0.00 → 3,626.60 | 3,626.60 | No se estiman. Siguen lo ganado la semana anterior; el del 20 de octubre, sin semana anterior, va a la persona y no a T-1 |
| Bonificación | 5,055.56 → 4,701.44 | -354.12 | 4,997.22 → 5,264.64 | 267.42 | La semana con asueto paga la semana entera (sube); la planilla no pasa de 250.00 al mes por persona (solo pega en la carga del 21-12) |
| IGSS patronal (10.67 %) | 8,285.61 → 8,644.02 | 358.41 | 8,190.01 → 8,640.10 | 450.09 | Por los asuetos y su séptimo |
| Prestaciones | 23,723.09 → 16,878.14 | -6,844.95 | 23,449.36 → 16,870.74 | -6,578.62 | El estimado usa 30.55 %, que trae indemnización; la finca de la demo no la reserva y la planilla provisiona 20.83 % |
| **Total** | 114,717.59 → 111,236.68 | **-3,480.91** | 113,393.92 → 111,752.68 | **-1,641.24** | |

El aguinaldo que pasa de su provisión va al destino de la persona, no a T-1, y antes tampoco se estimaba.

**Desde BONI-1 (2026-12-28).** La bonificación va una vez por fecha. El asueto del 1 de noviembre de 2026 cae en domingo: esa semana paga
7 días (58.33) y no 8 (66.67) a cada una de las 12 personas, y el mes completa los 250.00 en la última semana (16.68 en vez de 8.34). La planilla suma lo mismo; en
T-1, cargada para el 21-12-2026, cambia el reparto entre semanas (24 centavos más). La tabla de arriba es la anterior.

**Desde ASU-PROM (2026-12-28).** El promedio del asueto cuenta también el asueto pagado de la semana anterior: el del 1 de noviembre baja de 131.00 a 130.50 = (655.00 + 128.00) ÷ 6
a dos personas y de 132.30 a 131.58 a otras dos. T-1 cargada para el 21-12-2026: registrado 149,052.48, total 164,054.01 y banco 41,002.23 (2.92 menos pagados: 2.44 de asuetos, 0.20 de aguinaldo y 0.28 de cuota patronal). Cargada para el 4-1-2027 no cambia, salvo la semana
que se aprueba en vivo, que pasa 13,736.30 a registrado (antes 13,738.10).

**El centavo.** La pantalla redondea una sola vez el total de lo pendiente, así que lo que sube un día depende de lo que ya había: en medio asueto son 110.30 (no 110.31) y en día completo 1,764.88 (no 1,764.89). La hoja ahora
saca la subida igual: estimado de antes más el día, menos el estimado de antes.

**Pendiente:** el factor de prestaciones de la demo (30.55) no concuerda con su provisión de indemnización en «ninguna»: cambiarlo mueve el costo de los jornales de temporada y con él M-1 y S-1, y es decisión aparte.

### 12. Archivos

| Archivo | Cambio |
|---|---|
| `servidor/src/demo/comando.ts`, `entorno.ts`, `bases.ts`, `servir.ts` | Nuevos: órdenes, barreras, crear, copiar y borrar bases |
| `servidor/src/demo/calendario.ts`, `identidades.ts`, `cliente.ts`, `cuentas.ts` | Nuevos: fechas, datos ficticios, cliente de la API sin `expect`, alta de cuentas, roles y usuarios |
| `servidor/src/demo/finca/`, `comercio/`, `oficina/` | Nuevos: `datos.ts` (tablas de este documento), `cargar.ts` en partes por módulo y `comprobar.ts` |
| `servidor/src/demo/**/*.prueba.ts` | Nuevos |
| `servidor/tsconfig.construccion.json` | Excluye `src/demo` |
| `servidor/package.json`, `.gitignore` | Las cinco órdenes; la carpeta de archivos de la demo |
| `CLAUDE.md`, `docs/PLAN.md` | Las órdenes nuevas, al terminar |

`src/pruebas-api/soporte` sirve de modelo, pero **no se importa**: usa `expect` y a veces SQL de propietario. Rigen los límites de siempre: funciones de 25 líneas y archivos de 200.

**Migraciones:** ninguna. Si un paso descubriera que falta algo, los números libres hoy son Planilla `0127` (PL-IRTRA usó el `0126`), Cultivos `0077`, Contabilidad `0034`, Ventas y cobros `0038`, Inventarios `0039`, Bancos `0053`, Libro de compras `0048`, Libro de
ventas `0011` y core `0046`. **Un defecto de la aplicación no se arregla dentro de DEMO**: se anota y va en su propio paso.

### 13. Pasos

| Paso | Qué | Depende | Commits |
|---|---|---|---|
| **DEMO-1** | Órdenes, barreras, bases, `demo:servir`, **prueba con un celular real**, calendario, identidades, cliente y las tres cuentas vacías con sus usuarios. **Hecho (2026-12-23), salvo el celular.** Decisiones: B2 rechaza además una conexión con parámetros; `demo:servir` compila la PWA con `vite build`, escucha solo en `127.0.0.1` y retiene una conexión, para que reponer y borrar se nieguen con ella abierta; soporte es `soportedemo`, con una contraseña al azar que no se guarda; el rol del dueño conserva el nombre «Propietario»; la sección fiscal rige «desde el inicio»; la siembra del superacceso pasó a `core/identidad/sembrar-superacceso.ts`. Pendientes: **prueba en un celular real (dueño)**, con `adb reverse tcp:3110 tcp:3110` desde Windows (lo explica `demo:servir`; desde Windows ya responde `localhost:3110`); en DEMO-2 y 3, asignar finca, grupos, cajas y bodegas a cada usuario, poner la configuración por empresa (tope directo, tarifas) y las funciones de Ventas y cobros, y revisar que quien autoriza como segunda persona pueda hacerlo recién creado y con la contraseña que le puso el dueño; las órdenes en `CLAUDE.md` las anota el coordinador | — | 1) barreras y bases; 2) servir y prueba del celular; 3) calendario e identidades; 4) cuentas, roles y usuarios |
| **DEMO-3** | Comercio y su comprobación. **Hecho (2026-12-23)**, en `servidor/src/demo/comercio/`. Decisiones: los cuatro meses entran por la caja directa del sistema, con la bodega de la tienda; «Caja del mostrador», sus accesos (caja y bodega, para la cajera) y las cuatro funciones se ponen al final, para abrir el turno en vivo; el efectivo se deposita el último día que se abre de cada semana, salvo el del último día de todos; la carga inicial no se cierra; el margen de la tabla del punto 7 quedó con las líneas reales (24 ventas al mes, IVA redondeado por línea); la carga completa con dato alterado y venta en vivo de la cajera corre a pedido (`DEMO_COMPLETA=1`). Pendientes: el tope del cobro directo solo lo puede poner soporte (`configuracion.gestionar` es solo de superacceso) y la demo lo pone así, contra el «soporte solo da de alta» del punto 9; la hoja de cifras queda para DEMO-5; comprobar después de vender en vivo ya no cuadra (es lo esperado: `demo:reponer`) | 1 | 1) catálogos y saldos iniciales; 2) compras y ventas; 3) cobros, depósitos y caja; 4) comprobación |
| **PL-IRTRA** | Paso de Planilla, fuera de DEMO: casilla `aplicaIrtra` por empresa (punto 18). **Hecho (2026-12-23).** Decisiones: igual que el INTECAP (nace encendida, sin vigencia; el motivo, de 10 a 300, solo se guarda apagada; el guardado exige `aplicaIrtra`); migración `0126`; apagada, no hay línea de IRTRA en recibos ni finiquitos ni entra en las cuotas omitidas; el aviso a la actividad agrícola sale de los datos patronales guardados, haya o no trabajadores, y no bloquea; quedan aclaradas las ayudas del factor de cuotas de Cultivos y de `param.irtra_pct` y `param.intecap_pct`. Pendientes: **confirmar el Acuerdo 3-2024 del IRTRA** (una persona, antes de enseñar la finca); las planillas y finiquitos calculados y sin aprobar conservan sus cifras hasta calcularse de nuevo (como con el INTECAP); la contingencia usa la casilla de hoy también para los períodos anteriores (como el INTECAP); DEMO-2 apaga la casilla de la finca | — | 1) servidor y migración; 2) pantalla |
| **DEMO-2** | Finca y su comprobación. **Hecho (2026-12-23)**, en `servidor/src/demo/finca/`. Decisiones: cortes de papaya de 2026 en lunes; la configuración de la finca y el tope de 5,000.00 los pone soporte; la provisión de indemnización va en «ninguna» (sin porcentaje legal cargado Planilla no calcula); la oficina registra fichas y precios, y la dueña aprueba planillas, autoriza pagos a proveedores y las ventas de contado sobre el tope; el intermediario paga el 11 de diciembre y el otro comprador el 21 (con el pago del intermediario después del 14, el banco bajaba a 9,651.65 el 19); el corte para silo termina y se cosecha el viernes 16 de octubre, para que sus 12 jornales entren en el costo de S-1; presupuesto de P-1 de 48,000.00; la carga completa con dato alterado corre a pedido (`DEMO_COMPLETA=1`). Con el lunes 4-1-2027 (reloj adelantado solo para sondear): banco 27,054.05, mínimo 24,110.37 el 7 de diciembre (con el saldo inicial corregido a 170,000.00 son 47,054.05 y 44,110.37), M-1 68,806.24 (ganancia 8,193.76), S-1 19,566.72 (1,433.28), aguinaldo 3,746.46, IGSS de noviembre 6,719.04, 360 jornales y recibo de 911.05 también en las semanas del 8, Navidad y Año Nuevo; las diferencias de centavos con el punto 18 son del redondeo por labor y por persona. Medido con la demo entera: cargar 106 s, comprobar 13 s, reponer y borrar 1 s. Corregido en la revisión: el banco se compara por concepto y día contra las tablas y los recibos; el costo de M-1 y S-1, al centavo, y su ganancia en Rentabilidad; los insumos de M-1 y S-1 se aplican cuando toca; cada labor propia va a su rubro; el primer corte de papaya lleva 2 jornales y 10 de malezas; el saldo inicial es 170,000.00. Pendientes: confirmar el Acuerdo 3-2024 del IRTRA; cargar de verdad las fechas de enero (hoy la aplicación rechaza lo futuro); la hoja de cifras va en DEMO-5 | 1, 3 y PL-IRTRA | 1) catálogos, parcelas y saldos iniciales; 2) siembras, compras y cosechas; 3) cuadrilla, planillas y aguinaldo; 4) ventas, cobros e impuestos; 5) comprobación; 6) S-1 |
| **DEMO-4** | Oficina y su comprobación. **Hecho (2026-12-24)**, en `servidor/src/demo/oficina/`. Decisiones: nomenclatura y enlaces se importan por Excel (la nomenclatura queda en `almacenamiento-demo/nomenclatura-de-la-oficina.xlsx`); el rol Auxiliar registra además las fichas de personal y ve los puestos, para que la contadora apruebe; en B registra y autoriza la contadora (queda auditado como autorización de lo propio); de B queda cerrado el primer mes; el IGSS se declara, presenta y paga desde Planilla; la provisión de indemnización va en «ninguna»; la bandeja lleva fechas del mes que sigue al último, sin pasar de `--dia`; con `--dia` en diciembre de 2026 los meses son agosto a noviembre, el aguinaldo es 3,409.32 y el banco de A termina en 85,671.32. Las cuentas de los grupos 1.1 y 2.1 van como corrientes, y la comprobación exige que al último cierre de A y B el activo y el pasivo no corrientes estén en cero. La comprobación acepta los dos avisos fijos de Planilla en las cuadraturas (ver pendientes) y nada más; el aguinaldo queda en Sueldos por pagar al cierre de noviembre. Medido con la demo entera y `--dia` 2026-12-24: cargar 114 s, comprobar 14 s, reponer 1.4 s, borrar 0.5 s. Con el reloj adelantado al 20-1-2027, solo en una prueba, salen las cifras del punto 8 (A 90,672.63 en diciembre, 86,537.63 al 20; B 33,000.00; C 33,100.00). Pendientes, cada uno en su propio paso: (1) la nota de Bancos no lleva tercero, así que el cobro no abona al cliente en el auxiliar de Clientes (con agosto a noviembre el auxiliar suma 179,200.00 cargados y ningún abono; el mayor, 44,800.00): solo se comprueba el total y lo cargado por cliente; (2) Planilla pone en toda cuadratura, aun sin empleados (B), sus avisos de «sin auxiliar» y de especie, así que `pendientes` nunca va vacío; (3) A lleva tres provisiones: la de indemnización va en «ninguna» porque el opcional simplificado no la deduce (PL-PROV ya cargó el 8.33 %); (4) las fechas de enero no se cargan de verdad hasta que lleguen | 1 y 2 | 1) nomenclatura, enlaces y apertura; 2) meses de A y su bandeja; 3) C; 4) cierres y comprobación; 5) B |
| **DEMO-5** | Unir: las tres juntas, copia y reposición, hoja de cifras y tiempo medido. **Hecho (2026-12-24)**. La orden completa, la copia y la reposición ya venían de DEMO-1 a 4; se sumó la hoja (`servidor/src/demo/hoja/`). Decisiones: `demo:cargar` escribe `almacenamiento-demo/hoja-para-la-reunion.md` después de comprobar y antes de copiar, y dice cuánto tardó; la hoja lee las cifras por la API con los usuarios de cada empresa, lleva usuarios y roles sin contraseñas y qué abrir en cada minuto; `demo:reponer` no la vuelve a escribir (sigue valiendo). La comprobación compara ahora contra cifras escritas los seis márgenes del comercio, el resultado (12,000.00) y el patrimonio (37,000.00) de B y cada cuenta de gasto de A; el gasto de aguinaldo de A es 3,400.00 cuando el último mes es diciembre y 3,409.32 de agosto a noviembre. En la finca, el insecticida de M-1 se reparte en sus dos fumigaciones (4 y 4; la factura y el costo no cambian) y el fungicida de la papaya va en «Control fitosanitario»; una prueba a pedido anula una labor de M-1, vuelve a cerrar y exige que fallen el costo y la ganancia. Medido con la demo entera y `--dia` 2026-12-24: cargar 68 s, comprobar 11 s, reponer 1 s. Con el reloj adelantado al 4-1-2027 (sondeo, no queda en el repositorio) la carga pasa y la hoja da las cifras de los guiones. Pendientes: (1) la advertencia de pg «client.query() when the client is already executing a query» no es de la demo, que pide una cosa a la vez: son `Promise.all` de módulos dentro de una sola transacción (lista en la bitácora de `docs/PLAN.md`); (2) el agrónomo confirma las dos medias aplicaciones de insecticida; (3) los pendientes de DEMO-2 y DEMO-4 siguen | 2, 3 y 4 | 1) comprobación; 2) hoja de cifras; 3) documentos |
| **DEMO-6** | Recorrido en el navegador y correcciones | 5 | Uno por pantalla corregida |
| **DEMO-6a** | Correcciones del primer recorrido en Ventas y cobros, caja e Inventarios (C1 y F8, C2, C3, C4, C7, C8, C10, C16 y F13, C17, F4). **Hecho (2026-12-24)**, sin migraciones, permisos ni cambios de cálculo. Decisiones: el mostrador y el pedido muestran «Motivo de control» desde el principio porque el servidor lo dice; quien mueve dinero o cuenta en la caja lee medios y conceptos por `GET /cuentas-por-cobrar/caja/catalogos`, sin el permiso de cada catálogo (la cajera de la demo no necesita `conceptos-de-caja.ver`); turnos, comprobante, movimientos y arqueos dicen el nombre de la persona; al cerrar queda un resumen de lo contado, sin los medios que quedaron en cero; las fechas del encabezado de los reportes de Inventarios salen en pantalla y papel con el formato de la empresa; el Kardex dice «Salida por venta n.º 97» (el número del documento de Inventarios, no el `CV`). Pendientes: (1) DEMO-6e: C9, C15 (cobrar desde «Cobrar»), C10 (abrir el Kardex con la fecha de inicio), C13 (quitar Menú del día a la cajera) y guion del arqueo ciego (C8); (2) después: el Excel de esos reportes aún lleva la fecha `aaaa-mm-dd`; el Kardex con el `CV` de la venta pide guardar ese número; la pregunta del cheque rechazado todavía nombra al responsable por su usuario (función de la base); otros números `n/año` del servidor (castigos, devoluciones) no quitan el `/0` | 6 | Ventas y caja; Inventarios |
| **DEMO-6b** | Correcciones del primer recorrido en Planilla, El día de la cuadrilla y Cultivos (F2, F3, F5, F6, F9, F10 y F14). **Hecho (2026-12-24)**. Decisiones: el recibo de pago multiplica solo si da el importe y si no escribe la cantidad y una nota (además de los tres textos acordados, «Monto ajustado», «Incluye el recargo de la hora extra» y el porcentaje de la suspensión); sus fechas van `dd/mm/aaaa` y el NIT con guion, también en el Excel de la planilla, y la constancia no cambia; la rentabilidad se filtra por ciclo (pantalla, papel, Excel y enlace «Ver rentabilidad» en la ficha, desde la siembra sin pasar de 366 días) y en «por parcela» lo cosechado y su costo por unidad van delante del dinero; la lista de cambios de la aprobación va plegada con su cantidad y cuántos mueven dinero. **Pendiente:** el abogado laboral lee los textos del recibo; F1 y F7 (guion, hoja y datos, DEMO-6e); F9 «Sin presupuesto», F14 en pantalla, F15, F16, F17 y O13 quedan para «Después» | 6 | Recibo, rentabilidad, aprobación |
| **DEMO-6c** (hecho 2026-12-24) | Correcciones del recorrido en Libro de compras, Libro de ventas, Cuentas por pagar, Contabilidad y Bancos: O1, CT-TER-A, O3 a O6 y F11, O7 a O11, C5, C6, C11 y C18. Decisiones: el concepto da el tipo de la línea; el aviso legal de O7 no se toca; «Ver partida» solo en la ficha de la compra (las ventas no tienen ese enlace); la glosa lleva el concepto solo en movimientos nuevos; la tabla de los libros deja el total fijo y avisa que sigue a la derecha. Pendiente para DEMO-6e: datos y guion (C5, C11, O5, O11); los avisos de Cuadraturas que arma Planilla; el contador lee los textos del SAT-2046 y SAT-2237 | 1 | Uno |
| **DEMO-6d** | Inicio y menús (F12, C14, O15, C12). **Hecho (2026-12-24)**. Decisiones: Inicio muestra «Lo de todos los días» (hasta 10 tarjetas con el nombre de su módulo) y «Todas las pantallas» (un bloque cerrado por módulo, con su cuenta y las secciones del menú); con 10 pantallas o menos salen todas como tarjetas; cada módulo marca sus principales en su menú (`destacada`, salen dos como máximo) y el turno entre módulos lo da `ordenEnInicio` (Planilla, Cultivos, Ganadería, Ventas y cobros, Inventarios, compras, ventas, por pagar, Bancos, Contabilidad y después los demás en el orden del menú, con Empresas, Cuenta y Soporte al final); «El día de la cuadrilla» cuenta para Planilla aunque el menú lo muestre en Cultivos; Por cobrar se destaca con la cartera encendida y, si no se ve, entra Caja; la guía completa no sale en Inicio (los avisos fiscales fijos sí) y «Guía de inicio» del menú la abre hasta salir de Inicio; en el menú, Proveedores y Categorías piden además un permiso de proveedores, compras o pagos, y Plazos pide ver documentos por pagar (rutas y permisos no cambian). Pendientes: F18 y O14 no llevan código (rol y guion; el menú según el régimen va después); en DEMO-6e, los roles de la demo (C8, C13, F18), dejar hechos con datos reales los pasos de la guía que falten y decir en el guion que Inicio ya no trae todos los accesos sueltos; falta verlo en el navegador a 360 px | 6 | 1) Inicio y guía; 2) menú de proveedores; 3) documentos |
| **DEMO-6e** | Datos, roles, guiones y hoja (F1, F3, F6, F7, F17, F18, C5, C8, C9, C10, C11, C13, O2, O5, O7, O11, O12, la guía de Inicio y los menores de DEMO-5). **Hecho (2026-12-24)**, solo en `servidor/src/demo` y documentos, sin migraciones ni permisos nuevos. Decisiones: la factura del último mes queda autorizada y en contraseña con fecha del día; los cuatro conceptos de egreso de la finca son no asignables (con ellos Rentabilidad queda sin líneas sueltas, sin tocar el concepto de Planilla); `fincaoficina` sin retenciones y la cajera sin Menú del día; la cajera sigue **sin** `conceptos-de-caja.ver` (6a lo resolvió de otra forma); para la guía de B se agregó `oficinaayudante`; firmas ficticias en A y B; el guion sigue la pantalla real (Cuadraturas enseña las cuentas comparadas y la compra tiene «Ver partida»); la hoja lee la propuesta de la cuadrilla con el caporal, da antes y después, la compra para copiar, la fecha de corte y «sin dato» en vez de Q0.00; una prueba a pedido (`hoja/carga-completa.prueba.ts`) exige todas las cifras y hace en vivo lo del comercio y el documento del arrendante. Corregido en la revisión (2026-12-24): la hoja da el estimado y el total de T-1 antes y después de guardar el día (`hoja/subida-de-t1.ts`), las dos fechas del estado de resultados y el corte de Cuadraturas; la prueba a pedido guarda también el día de la cuadrilla. Pendientes: (1) el costo estimado de T-1 cambiaba en centavos entre dos cargas iguales (el redondeo de Planilla contra las labores de toda la finca, en orden de id): resuelto en DEMO-6g; (2) Cuadraturas muestra Proveedores y las provisiones en negativo, como la pantalla; (3) cronometrar a 360 px el día de la cuadrilla y el resto del segundo recorrido en el navegador | 6a a 6d | 1) datos, roles y comprobación; 2) hoja; 3) documentos |
| **DEMO-6f** | Menores que importan de DEMO-6a a 6d y correcciones del abogado laboral, del contador y de seguridad. **Hecho (2026-12-24)**, sin migraciones, permisos ni cambios de cálculo. Decisiones: el arqueo ciego no manda los medios esperados y no declarados; «Cuadra» solo si cuadran efectivo, cheques y los demás medios (también en la tarjeta del arqueo); soporte lee el catálogo de la caja; el aviso de abrir turno depende del permiso de abrirlo; `pideMotivoAlEntregar` solo para una empresa inscrita; el recibo no deduce ni multiplica un monto ajustado a mano, dice «1 día ×» solo del séptimo entero, explica con la fecha de la semana y lo que ya pagó otra planilla, distingue el permiso con goce y, cuando no puede explicar la bonificación, no afirma que fue el tope; el SAT-2046 no habla de crédito ni débito fiscal (solo cambian los nombres en pantalla); el auxiliar muestra lo sin tercero de antes del rango aunque se anule; «Nuevo pago» dice que nada espera pago; el retiro sin chequeras propone nota de débito; el Excel de saldos dice «Sin conciliar todavía»; «Guía de inicio» cierra el menú en el celular. Pendientes: (1) antes del primer cliente con embargos, la glosa de un cheque suelto a la cuenta de retenciones a terceros no debe llevar beneficiario ni concepto (con CT-TER-B; mientras, la demo no paga un embargo así); (2) la auditoría de Ventas enseña lo esperado de turnos y arqueos sin `arqueos.ver-esperado`; (3) preguntar al representante si los pendientes de Cuadraturas dejan de decir la causa de la salida; (4) hoja «Avisos» en el Excel del SAT-2237 (opcional, contador); (5) pruebas de CT-TER-A de la nota de crédito de Bancos a Clientes y de una cuenta que pide tercero con líneas de ambas clases; (6) ver en el navegador la guía en el celular y el recibo impreso | 6 | Caja, recibo, formularios de la SAT, Inicio |
| **DEMO-6g** | Lo que quedaba de la auditoría de Ventas, las Cuadraturas, el cierre de caja y el centavo del costo estimado. **Hecho (2026-12-24)**, sin migraciones ni permisos nuevos. Decisiones: turnos y arqueos son recursos sensibles de la auditoría y piden `arqueos.ver-esperado` aunque la empresa no cuente a ciegas (sin él salen sin detalle ni motivo); Cuadraturas y el cierre nombran a quien tiene la indemnización retenida y su causa solo con `planilla.trabajadores.ver` y si la ficha está en su alcance, y si no dicen cuántas relaciones son y que se ve en Planilla, en Trabajadores; la confirmación de cierre dice el mismo resultado que el resumen; «sin declarar» vale solo en el arqueo parcial (el de cierre sigue diciendo faltante) y se guarda en el propio arqueo, así que los anteriores siguen diciendo faltante; el estimado redondea solo las labores de la siembra pedida. Pendientes: (1) paso aparte para el empate de Planilla entre embargos notificados el mismo día y entre préstamos o deudas del mismo concepto (`lector-de-descuentos-de-calculo.drizzle.ts` lee sin orden): **puede cambiar a quién se le paga**; para préstamos basta un desempate fijo (fecha de inicio, creación e id) y para embargos lo decide antes el `abogado-laboral-guatemala`; (2) los repartos que mueven un centavo entre renglones según el id (cierre y división de ciclos, foto de existencias, combos) quedan como están | 6 | Ventas, Planilla, Cultivos |
| **DEMO-6h** | El campo de número que entregaba un número a un formulario de texto (2F1 y toda su clase) y el motivo del rechazo al pagar la planilla (2F4). **Hecho (2026-12-24)**, sin migraciones, permisos ni cambios de importes. Decisiones: `CampoTexto` entrega siempre texto (también con `tipo="number"`, enlazado a mano) y quien declara número usa `CampoNumero`; vue-tsc rechaza un campo numérico en `CampoTexto` y uno de solo texto en `CampoNumero`, el generador ya escribe `CampoNumero` y una prueba de guardia cierra las salidas; el rechazo del pago nombra a todas las personas sin cuenta (tres y «y N más») y se ve en la barra fija, junto a «Pagar». Pendientes: (1) ver en el navegador el retiro, el saldo inicial de activos y el pago rechazado, y teclear `1.05` en un abono; (2) avisar quién no tiene cuenta antes de confirmar (después, ya acordado) | 6 | 1) campos de número; 2) rechazo del pago |
| **DEMO-6i** | Segundo recorrido: 2O1, 2O4, 2O5, 2O6, 2O7 y 2F6, 2C1, 2F5, 2C3 y 2F10, y los bajos 2F7, 2F9, 2F11, 2F12, 2C4, 2C6, 2C7, 2O8, 2O9 y 2O13 (serie). **Hecho (2026-12-24)**, sin migraciones, permisos, configuración ni cambios de importes. Decisiones: la columna fija del libro de ventas es la del total («Total» o «Ingresos del mes»), no la última; se definen los tonos que faltaban en la raíz (`campo-950` y siete de `trigo`) y una prueba no deja usar uno sin definir; en el PDF de los libros la fecha va `dd/mm/aaaa` y serie, número y NIT nunca se recortan (se achican o van en dos renglones; columnas más anchas a costa del nombre); la ficha de la planilla tiene «Ver partida» y la glosa dice número-año; «Por recibir» propone por descripción (recibida antes a ese proveedor, o el artículo activo de ese nombre) o nada; Inicio sigue la tabla del representante (Planilla pasa a 750, Bandeja a marca 3, la cuadrilla solo con Cultivos o Ganadería); 2F5 queda en la hoja y el guion («Saldos por proveedor»); 2C3 y 2F10 no cambian (mínimo dos decimales); al recargar el Mostrador con venta sin cobrar el navegador pregunta. Pendiente: 2O12 (tildes) y 2O14, por ser de Contabilidad; ver en el navegador y en papel el PDF de los libros, el modo oscuro con los tonos nuevos y Inicio. | DEMO-6g | Uno por grupo |
| **DEMO-6j** | Contabilidad tras el segundo recorrido: 2O2, 2O3, el mensaje del cierre, 2O8, 2O9 y las tildes de 2O12. **Hecho (2026-12-24)**, sin migraciones, permisos ni cambios de importes. Decisiones: ninguna glosa ni motivo nuevo lleva un código (tampoco el nombre del evento que anuló); las partidas guardadas no se reescriben; Cuadraturas y el cierre restan lo asentado en otra fecha (dictamen del contador: asentada después, baja asentada después y, solo en Proveedores, compra anulada después) y piden motivo solo por lo que sobra; lo explicado por completo solo avisa; el detalle no muestra la glosa de Bancos, Caja chica ni Cuentas por liquidar, que puede llevar nombres; los mensajes dicen «acreedor» o «deudor» con separador de miles (la tabla de la pantalla sigue con signo); «Sueldo del mes completo» en el recibo; la bandeja de DTE (compras y ventas) invita a cargar solo si nunca se cargó ninguno. Pendiente: que Cuentas por pagar deje de contar en cortes pasados lo anulado por error de captura y el aviso al registrar una factura de un mes cerrado (preguntas 2 y 3 del contador, para el representante); Ventas y cobros necesitará la misma regla al conectarse a Contabilidad; kárdex, Cultivos, Activos fijos y Planilla, sin revisar para las conciliatorias; los casos de compra de inventario (15 a 17) solo se prueban en el dominio | 1 |
| **DEMO-6k** | Guiones y hoja tras el segundo recorrido (2F2, 2F3, 2C2, 2C8, 2O11 y lo del guion de 2O6 y 2O10). **Hecho (2026-12-24)**, solo en `servidor/src/demo` y documentos, sin migraciones, permisos ni cambios de cálculo. Decisiones: la hoja saca de la pantalla qué labores son por hora y dice cuántas horas poner (4 en medio día); solo en un día completo promete que T-1 sube; los billetes salen de las denominaciones de la caja; las empresas van con nombre y letra; las cifras de B y C, con su fecha; la planilla se elige por su número; «Si preguntan cómo se paga» trae el retiro de efectivo, que la carga completa prueba (aprobar, retirar y repartir); el estimado de T-1 se exige al centavo con el 21-12-2026 y, con el reloj en el lunes 4-1-2027, `hoja/lunes-de-ensenar.prueba.ts` exige 124,424.46 antes y 126,189.35 después. La revisión sumó las líneas de 2C1 («Revise que diga Cemento (saco) y ponga 10», en los minutos de la compra) y de 2F5 («Saldos por proveedor: Por pagar», con su ruta en el menú). Pendientes: 2O6 y el retiro (2F1) dependen de sus arreglos en la aplicación |  — | 1 |
| **DEMO-6l** | Que quien nunca vio el programa enseñe siguiendo la hoja (3F1, 3F2, 3F3, 3F6, 3F7, 3C2, 3C3, 3O2 y 3O3). **Hecho (2026-12-24)**, solo en `servidor/src/demo`, una prueba del cliente y documentos, sin migraciones, permisos, rutas ni cambios de la aplicación. Decisiones: la hoja deja la tabla y da, por minuto, una lista corta de pasos (camino del menú, pestaña, botón, a quién elegir y qué escribir) y otra de cifras; empieza diciendo si ese día **sí o no** sirve para enseñar; entre «» va solo lo escrito en la pantalla y entre “ ” lo que se dice. Los nombres citados están en `demo/hoja/pantallas.ts` y `nombres-en-pantalla.ts`, y `cliente/src/modulos/hoja-de-la-demo.prueba.ts` falla si un camino del menú, un botón o un campo cambia. En medio día manda elegir «Se fue antes o así quedamos». T-1: día completo Q1,764.89, medio asueto Q110.31 (solo quien regó la mañana) y asueto nada, con las reglas de Planilla y probado contra la aplicación. **Pendiente:** recorrer la hoja nueva en el navegador (los rótulos se comprueban contra el código, no el orden de los toques) y cronometrarla; los hallazgos del tercer recorrido que son de la aplicación (3F4, 3F5, 3F8 a 3F11, 3C1, 3C4 a 3C8, 3O1 y 3O4 a 3O7) no son de este paso | 6k | 1 |
| **DEMO-6m** | Tercer recorrido: 3C1, 3F4, 3F5, 3F8, 3F9, 3C4 a 3C8, 3O1, 3O4 a 3O7 y 3F11. **Hecho (2026-12-24)**, sin migraciones, permisos ni cambios de importes. Decisiones: la rotación no dejaba fuera las ventas a propósito (el reporte es anterior a ellas); cuentan ventas, consumos, salidas especiales y salidas a producción, netas de lo anulado y devuelto, y no traslados, ajustes ni devoluciones a proveedor; no hay puntos de reposición ni días de cobertura, y «sin movimiento» y «último movimiento» ya contaban todas las clases. El costo tecleado de un sobrante solo se pide, y se guarda, si no hay con qué valorarlo (`GET /inventarios/ajustes/costo-de-referencia`, con `inventarios.ajustes.crear`). Un número sin año no escribe «0-» ni «-0» (`numeroConAnio` y `anioConNumero` en cliente y servidor, y `nullif` en las consultas); las glosas y documentos ya guardados no se reescriben. En los libros en pantalla la columna anterior a la fija se ensancha para no quedar cortada; en PDF, serie, número y NIT que no caben van en dos renglones con la misma letra. Pendiente: ver en navegador y en papel 3F8, 3C5, 3C6 y 3O1; «Consumos por destino» sigue siendo solo consumo (las ventas no tienen destino) y no resta lo devuelto de obra; los ajustes ya registrados conservan el costo tecleado, y si la referencia desaparece antes de aprobar hay que registrar de nuevo. | DEMO-6i | 10 |
| **DEMO-6n** | Ensayo general con el reloj en el 4 de enero (4F1 a 4F5, 4C1 a 4C5, 4O1 a 4O7). **Hecho (2026-12-24)**, sin migraciones, permisos, rutas ni cambios de importes. Decisiones: (4C1) en todo el cliente la coma de miles bien puesta se entiende («1,000.00», «Q1,000», con espacios) y al servidor le llega «1000.00»; la mal puesta («1,5», «1,00», «10,00.5») no se adivina: sale un error bajo el campo y no se envía nada. **Cambia** que antes la coma se aceptaba como decimal en varios campos: ahora el decimal es solo el punto. `sinMiles` y `numeroEscrito` (`core/utilidades/numero-escrito.ts`) son la única lectura; la usan `aCentavos` y `tipoEscalado` del core, los `centavosDe` de cuentas por liquidar, por pagar, caja chica y contabilidad, los `aCentavos` de bancos, libro de compras, libro de ventas, partes a mano y recepciones, `cantidadEnDiezmilesimas`, `porcentajeEnCentesimas`, `precioEscrito`, `esCantidadPositiva`, `esMontoValido`, el fondo de turnos y los conteos. Los campos son de texto con teclado decimal (`CampoTexto`, `CasillaDeNumero`), y `ClienteHttp` no envía nada mientras haya un número mal escrito en pantalla, así que un inválido tratado como cero no llega a guardarse. (4C2, 4C4, 4C5, 4F5) «Saldo inicial» con nombre y una prueba que exige etiqueta a toda clase de documento; salir en blanco no pregunta; el vuelto se ve junto a los botones en el celular; los títulos no se cortan. (4O1, 4O2, 4O5) la fila del PDF crece con sus renglones, el resumen va bajo el período y el encabezado se achica antes que cortarse; las filas por hoja y los folios no cambian, y lo ya emitido no se regenera. (4O6) la partida automática sin referencia muestra «Registro de origen:» y su glosa; no se guarda nada. (4O7) al mostrar e imprimir, el Debe va primero; un borrador se muestra como se escribió. (4F1-4F4, 4C3, 4O3, 4O4) la hoja dice cómo repartir el retiro, dónde sale el costo por quintal, qué labor elegir, dónde está el total por pagar, qué responder al cerrar diciembre y cómo se llaman las cifras en pantalla; el guion sigue cerrando diciembre. **Pendiente:** confirmar con el representante del usuario que el decimal sea solo el punto (celulares cuyo teclado solo trae coma); mirar en un celular real; el PDF del Libro de ventas no se abrió como archivo (lo cubre la prueba de alturas); la captura y el respaldo de 4O6 se ven solo en pantalla, no hay columna de respaldo en el Diario impreso. | DEMO-6m | — |
| **NUM-2** | Ningún monto ni cantidad mal escrito vale cero, se redondea ni cambia sin que se vea. **Hecho (2026-12-24)**, solo cliente, sin migraciones, permisos ni rutas. Decisiones: una lectura estricta (`cifra-escrita.ts`: sin signo menos, con los decimales que se guardan, sin redondear) y una revisión propia en los campos de número (`revisar`), que muestra el error bajo el campo al salir de él e impide enviar; corregidos partidas, liquidaciones, jornales, libro de ventas (coma de miles), 5N1 a 5N3, el aviso del saldo transcrito, libro de compras (montos, galones, ajuste de retención), aplicaciones de insumos, pesos y metas de ganadería, sumar al escanear o tocar y el contador de personas; los botones de más y menos no reemplazan lo mal escrito; en el celular el motivo de no poder cobrar se repite junto a los botones. Pendientes: falta verlo en pantalla (celular y modo oscuro); las superficies escritas en m² con 3 o 4 decimales se siguen convirtiendo a 2, que es como se guardan; los pesos en libras se convierten a kilos con 2 decimales, como siempre | | |
| **NUM-2b** | Hallazgos de pantalla de NUM-2 (dos altos, medios y bajos). **Hecho (2026-12-24)**, solo cliente, sin migraciones, permisos ni rutas. Decisiones: ninguna sección se cierra sola (`DetallePlegable` abre por un error o un dato y solo la persona la cierra; una prueba prohíbe enlazar `open` en un `<details>`); el aviso de `CasillaDeNumero` baja a su propio renglón y un `fieldset` puede encogerse (reglas en `estilos.css`); el error de lo escrito manda sobre el del formulario y sale al salir del campo (billetes, cheques y otros medios del turno, libro de ventas, mostrador, ajuste, conteo, «Monto que cubre», anticipo, fondo, tope, fondo inicial y horas de la cuadrilla); con una cifra mal escrita no se dice «cuadra» ni se muestran sumas ni totales (arqueos, líneas de compras y ventas, cobro), y el cobro no pide decir de qué es un anticipo; al liquidar, el otro monto queda vacío en vez de salir de una cifra a medias; la fila de la partida y la del cheque se alinean arriba. Pendientes: verlo en la aplicación (celular, teclado táctil y modo oscuro; el ancho de la casilla y del `fieldset` se comprobó con una maqueta en Chromium, no con las pantallas); las horas extra y unidades de las novedades, las partes del reparto y las aplicaciones de insumos siguen sin probar | NUM-2 | — Corrección de la revisión: el borrador de El día de la cuadrilla se envía aunque haya una casilla mal escrita (`admiteNumerosMalEscritos`; esa cifra viaja vacía); guardar el día sigue impedido. |
| **NUM-2c** | Hallazgos de pantalla de NUM-2b. **Hecho (2026-12-24)**, solo cliente, sin migraciones, permisos ni rutas. Decisiones: con una cifra mal escrita se dice «hay cifras por revisar» y no hay total, resta ni «cuadra» (partida, mostrador, pedido y entrega, pagos, jornales de la labor, reparto y partes del costo, tarjeta del día); recepción, entrada manual, reparto, «Monto a asignar», área tratada, peso y condición corporal, metas del lote, jornada de cuadrilla, novedades y «Misma cantidad a todos» usan la revisión común; en la grilla la columna se ensancha para el aviso; lo que se revisa antes de enviar (cobro y registro de labor, aplicación, cosecha y pérdida) se quita al corregirlo; con una casilla mal escrita el día ya no dice que se puede guardar; «Anotar cada trabajador» sin jornaleros manda a Cultivos, Jornaleros solo a quien puede registrarlos; el ajuste usa una columna que puede encogerse en el celular. Pendientes: verlo en la aplicación (celular, teclado táctil y modo oscuro; el ancho del ajuste se comprobó con una maqueta en Chromium); quedan campos de número de otras pantallas sin la revisión común (entre ellos pesos de manga, ventas, compras y destete, leche y suministros en Ganadería) | NUM-2b |
| **DEMO-COSTO-REAL** | La hoja y el guion con el costo real de T-1 tras PL-11a a PL-11c. **Hecho (2026-12-24)**, solo en `servidor/src/demo` y documentos, sin migraciones, permisos ni cambios de cálculo. Decisiones: el cálculo a mano coincide con la aplicación, así que no se corrigió el sistema; T-1 pasa al minuto 6–7, antes de aprobar la planilla, porque al aprobar cambian sus cifras; la subida se calcula como la redondea la pantalla. Pendientes: el factor de prestaciones de la demo (punto 11); la suite a pedido comprueba la aprobación, pero el guion no se recorrió en el navegador | PL-11c | 1 |
| **DEMO-OFICINA** | Las ventas de la oficina después de VCJ-12 corta. **Hecho (2026-12-25)**, sin migraciones, permisos, rutas ni eventos nuevos. Decisiones: la oficina sigue **sin** Ventas y cobros; la factura sin cartera se asienta contra Clientes si todo lo liquidado es por cobrar o de banco (y sus rebajas y devoluciones) y suma el total; una partida por factura; consumidor final va a Clientes sin tercero; la ficha del Libro de ventas tiene «Ver partida»; la factura que después entra a la cartera avisa que no se repita su partida. **Pendientes (antes de la primera oficina contable):** efectivo y saldo a favor sin cartera (hoy sus roles son solo de Ventas y cobros); retenciones que hace el cliente (pide un evento nuevo). **Después:** tarjeta, compensación, especie y sin contraprestación; al activar la cartera, avisar de las facturas ya cobradas por Bancos antes de ingresarlas; decir en Cuadraturas que Clientes no se compara sin cartera | 4 | La regla y «Ver partida»; la carga, la comprobación y el guion |
| **EJ-QUESERIA** | Quesería de ejemplo (§7 de `PRODUCCION-VARIOS.md`). **Hecho (2026-12-31)**, sin migraciones, permisos, rutas ni eventos nuevos. Se carga aparte: `npm run demo:cargar -w servidor -- --queseria` (va en la misma base, después de las tres; sin la opción la demo y su hoja quedan como antes, y una prueba lo comprueba). Decisiones: cuenta «Lácteos y Carnes El Potrerito (ejemplo)», «Quesería El Potrerito (ejemplo)», pequeño contribuyente, solo la dueña (`queseriaduena`), sin Contabilidad ni Ganadería; cuatro artículos (leche, queso, crema, suero); tinas de lunes, miércoles y viernes de las cuatro semanas anteriores al día de la carga, con tres rendimientos de ejemplo; el mes anterior queda cerrado; en vivo: el lote con una libra dañada y su aprobación, «Q25 de queso» y el flete que llega tarde (Q30.00). La guía de Inicio deja sin hacer «roles» y «usuarios» porque trabaja sola. Los impuestos quedan fuera (no hay pagos del 5 %). **Pendientes:** PRO-8g con cada módulo apagado; validar precios y rendimientos con una quesería real; recorrer en el navegador los pasos en vivo de la hoja | PRO-8, VENTA-MONTO | La carga, la comprobación, la sección de la hoja y sus pruebas |
| **EJ-CARNICERIA** | Carnicería de ejemplo (§7 de `PRODUCCION-VARIOS.md`), en la misma cuenta de la quesería. **Hecho (2026-12-31)**, sin migraciones, permisos, rutas ni eventos nuevos. Se carga con `npm run demo:cargar -w servidor -- --carniceria` (implica `--queseria`; sin la opción, o solo con `--queseria`, todo carga como antes). Decisiones: «Carnicería El Potrerito (ejemplo)», persona individual, IVA general, ISR opcional simplificado, sin retener; tres personas que solo entran a ella: `carniceriadueno` (todos los permisos y nombrado dueño por soporte), `carniceriacorte` (anota lotes, sin ver costos) y `carniceriacajera` (mostrador, caja y conteos); 12 artículos en libras, perecederos y sin lotes; precios redondos con IVA, así que las cifras de los casos A, G e I se recalcularon (res: lomos Q1,496.69, primera Q3,059.89, molida Q2,483.39, costilla Q1,064.31, hueso Q455.36 y sebo Q80.36 de Q8,640.00); dos canales de res y una de cerdo en cuatro semanas, y la de res del día queda sin despiezar; dos conteos de vitrina, el segundo separa 2.36 lb de merma y 0.14 de faltante; el dictamen es un PDF hecho por la carga que dice «no sirve ante la SAT», igual que su emisor y sus condiciones; en vivo: despiece con 2 lb dañadas y su aprobación, chicharrón, «Q25 de chicharrón» y el conteo (0.6 lb de merma y 0.4 de faltante). «Segunda y molida» es un solo artículo que sale directo de la canal (sin receta propia de molida) y el hueso de res y de cerdo es el mismo, por el tope de 12. **CARN-D (2027-01-01):** la cajera puede fiar (solo en su rol), el comedor tiene límite de Q2,500.00 y la hoja enseña a pasarlo; el proveedor de canales es «Destace Barranco» y el emisor del dictamen, una «institución de ejemplo». **Pendientes:** validar precios y rendimientos con un carnicero antes de enseñarla; recorrer en el navegador los pasos en vivo de la hoja; el faltante del conteo queda marcado «Requiere factura» y la merma «IVA por confirmar», a la vista; PRO-8g con cada módulo apagado | PRO-8, INV-MERMA, VENTA-MONTO | La carga, la comprobación, la sección de la hoja y sus pruebas (`DEMO_COMPLETA=1`) |

- **Un paso a la vez**, en el orden de la tabla (comercio antes que finca) y sin quitar turno a PL-DIA-10b, CXC-5d y CXC-6d E y F. Lo programa `programador-backend` y lo revisa Opus.
- **La revisión de las tablas ya se hizo** (`contador-guatemala`, `agronomo-guatemala` y `abogado-laboral-guatemala`): punto 18. Nada frena DEMO-1.
- **Si hay que recortar:** primero S-1, después la empresa B, después el reparto por persona en las planillas pagadas. No se recortan las barreras ni la comprobación.

**Campos de número (DEMO-6h, 2F1).** Había 216 usos de `CampoTexto` de número y Vue entregaba un número en todos, dijera lo que dijera el formulario. 126 declaran número (van con `CampoNumero`, sin cambio de conducta) y 90 declaran texto. De esos 90, **11 rompían de verdad** (llegaban a `.trim()` sin protección y la acción no hacía nada):

| Módulo | Rompían | Llegaban a una función de texto o comparación pero estaban protegidos (`String`, `textoONulo`, manejador propio) |
|---|---|---|
| Planilla | Monto del retiro de efectivo; lo devuelto al liquidar un retiro | |
| Activos fijos | Saldo inicial: costo y depreciación acumulada contable y fiscal | Los demás montos del saldo inicial, los avalúos, la cantidad leída del inventario y los filtros de reportes |
| Inventarios | Año, días y meses sin movimiento de los reportes; costo total de un ajuste | Partes de un costo adicional |
| Bancos | Meses de los cheques caducos | |
| Ventas y cobros | Monto de un ajuste de documento | Cobros y cargos, castigo y recuperación, cruce, pago en caja, devolución y año de los reportes |
| Cuentas por pagar | | Liquidación y reaplicación, monto a aplicar, días de crédito y cargos del pago |
| Contabilidad | | Debe y haber de la partida; folios de la habilitación |
| Cuentas por liquidar, Parcelas | | Lo devuelto y no liquidado; superficie del contrato |

Además, 17 de los protegidos guardaban `String(número)` mientras se tecleaba, y Vue reescribía la casilla: después de «1.0» quedaba «1», así que **1.05 se volvía 15**. También queda corregido.

**Recorrido en el navegador (DEMO-6, `pruebas-qa`):** los tres guiones completos, con los usuarios del guion y en su orden, cronometrados. Finca: el día de la cuadrilla en un celular real, por cable, y con la pantalla a 360 px. En cada pantalla se
revisa que no salga un módulo apagado, un `Q0.00` donde falta un dato, un error en la consola ni texto cortado, y que las cifras sean las de la hoja. Al final se repone la base y se repite una vez, para probar que el segundo cliente ve lo mismo. MOD-VIS-8 (prueba
por perfil) puede apoyarse en estas tres cuentas.

### 14. Pruebas

| Prueba | Espera |
|---|---|
| Barreras B1 a B5 y B7, cada una por separado y en las dos direcciones de la base | Error claro y **ninguna** conexión de escritura |
| `tsconfig.construccion.json` | Excluye `src/demo`; nada fuera de esa carpeta la importa |
| Calendario con `--dia 2027-01-04` | `LB` = 4-1-2027; origen = 2-11-2026; finca desde 1-6-2026; nueve semanas de planilla; 17 cortes, del 7-9 al 28-12 |
| Calendario con 5, 8, 15 y 29 de enero de 2027 | Misma historia de 2026; las semanas agregadas; el corte en el día de la semana de `--dia`; una sola semana sin aprobar |
| Calendario con 1 de febrero y 29 de marzo de 2027 | Avisa que es ensayo |
| Todos los anteriores | Ningún hecho en domingo, asueto o fiesta local; solo medio día el 24 y el 31 de diciembre; ninguno después de `--dia` |
| `--dia` del 13, 14, 18 y 19 de enero de 2027 | Los pagos de enero entran solo desde su día; el IVA y el 5 % de diciembre, nunca |
| `--dia` posterior a hoy | Se niega |
| Identidades | NIT y DPI válidos, sin repetidos y en sus rangos; razones sociales con «(ejemplo)» |
| Tablas de datos, sin base | Con el 4-1-2027. M-1: 68,806.24 y 8,193.76. S-1: 19,566.72 y 1,433.28. Finca, con jornal parejo: 47,823.63 y mínimo 44,550.17, y nunca bajo 15,000.00 con el 11, 18, 19, 25 y 29 de enero; con cuatro cortadores fijos, 47,054.23 y 44,110.49, con tolerancia de unos centavos por el redondeo de cada recibo. Pagos de enero: A 86,537.63 y comercio 44,826.88. Comercio, diciembre: 46,296.88 / 24,560 / 20,048 / 17,900. A, diciembre: 90,672.63 y 111,230.64. B: 33,000.00, 12,000.00 y 37,000.00. C: 33,100.00 |
| Cada empresa con PostgreSQL de pruebas y `--dia 2026-12-21`, fijo. **A pedido, fuera de la suite común** | Carga completa y comprobación en verde, con las cifras propias de esa fecha |
| `cliente.ts` ante un 429 | Espera y reintenta; con cualquier otro error, se detiene |
| Comprobación con un dato alterado (un cobro de más, una factura de venta anulada) | **Falla** y dice cuál cifra |
| Cargar dos veces, a pedido | Mismas cifras |

**Por qué el 21 de diciembre de 2026:** es una fecha ya pasada, así que la prueba no depende del reloj; su historia cabe entera en 2026, donde empiezan las cifras legales (H11), y cubre el aguinaldo de la finca y de A, la fiesta local y un asueto entre semana. No
cubre la semana de Navidad ni la de Año Nuevo: esas se comprueban en la primera carga de enero.

Las pruebas con base usan `BD_PRUEBAS` y su prefijo, no `arrancar_demo`: el cargador recibe la aplicación ya armada y no decide a qué base se conecta. `origen` y `origen_desde` se fijan por empresa al cargar la finca (`demo/finca/configuracion.ts`), no en un archivo de instalación.

### 15. Convivencia con lo que está en curso

| Paso | Efecto |
|---|---|
| PL-DIA-10 (unido) y PL-DIA-10b | Cambian textos y pantallas de la cuadrilla. DEMO-2 usa la API; el guion y DEMO-6 esperan a que se una PL-DIA-10b |
| CXC-5d y CXC-6d E y F | Tocan cobros y depósitos. DEMO-3 y la parte de ventas de DEMO-2 se programan ya y se vuelven a comprobar al unirlos |
| PL-11b y PL-11c | **Unidos.** La demo ya fija `origen` por empresa (el archivo de instalación ya no lo trae) y las cifras de T-1 son las de DEMO-COSTO-REAL (punto 11) |
| VCJ-12 | **Unido y aplicado** (DEMO-OFICINA): se quitó la partida de ventas de A y de B; quedan la del IVA y la del ISR |
| VCJ-9 | Cambia lo que se dice de la factura electrónica en el comercio |
| SOP-1b y SOP-1c | Limitan más a soporte. No afectan: solo da de alta |
| Cables y pantes (bloque 2) | Otra cuenta más adelante, con la misma base de trabajo |

**Se aplaza sin riesgo para las cifras:** calendario agrícola según la época, cuarta empresa, archivos adjuntos, caja chica, activos fijos, conciliaciones bancarias, pago de impuestos en el comercio, demo en internet y simular el reloj.

### 16. Decisión del representante

> **Respuesta del representante del usuario (2026-12-23)**
>
> **Decidido; el dueño puede cambiarlo.** Son datos de la demo: no cambian valores de fábrica ni reglas del programa.
>
> 1. **D3:** se dice abiertamente que faltan la factura electrónica, la contabilidad automática de ventas y el aguinaldo y Bono 14 por lote, y que el sistema prepara los datos de las declaraciones pero no las presenta. En finca y comercio: «Este comprobante no sustituye la factura. Mientras se conecta el certificador, la factura se emite aparte».
> 2. **D4:** la finca activa «Silo» y vende «Maíz picado para silo (verde)» a un ganadero, sin merma de fermentación. Se carga al final, fuera del guion principal, y es lo primero que se recorta.
> 3. **D5:** regímenes según el contador. Agente de retención del ISR: Sí en la ferretería, A y B; No en la finca y C. Del IVA: No en todas. INTECAP apagado en la finca (Decreto 17-72, art. 28), factor patronal 11.67. La finca paga su 5 % mensual. En `diseno-planilla.md`, C14 se anota con este dictamen; la semilla no cambia.
> 4. **D6:** tres partidas mensuales (ventas, IVA e ISR), con las cuentas y comprobaciones del contador.
> 5. **D7:** datos del agrónomo, con 55 qq de maíz por manzana. M-1: costo 69,069.10, venta 77,000.00, ganancia 7,930.90 antes del 5 % del IVA. S-1: 20 t por manzana. Papaya: 30 a 80 cajas en los seis primeros cortes y 90 en los 11 siguientes. Tabaco: 5 manzanas con semillero o pilones. Se agrega el riego.
> 6. **D8:** seis días de ocho horas en la finca, en jornada diurna. En el comercio y la oficina, 44 horas pagadas como 48.
> 7. **Jornales de junio a octubre:** con séptimo (tarifa 159.05, bonificación 9.72), netos de la cuota laboral y con pago mensual al IGSS. Esa cuadrilla fue de temporada, terminó el 31 de octubre y se le pagan sus prestaciones; el abogado laboral confirma el monto. Los 12 de Planilla son otras personas.
> 8. **Planillas:** pagadas hasta la semana del 21 al 27 de diciembre; la del 28 de diciembre al 3 de enero se aprueba en vivo. Zacapa con fiesta local el 8 de diciembre. Los asuetos se pagan y nadie trabaja en ellos.
> 9. **Aguinaldo:** se paga completo al 30 de noviembre, antes del 15 de diciembre, en la finca, el comercio y la empresa A. Si la ruta no lo permite, se dice que está provisionado y no que está al día.
> 10. **Comercio:** en Chiquimula, dos personas de Q4,200.00 más Q250.00, con IGSS.
> 11. **Oficina:** A es «Mantenimientos Jocotal, S.A. (ejemplo)», en Chiquimula, con retención de Q150.00 en el alquiler y pago directo del ISR autorizado. B pasa a utilidades: 33,000.00, 12,000.00 y 37,000.00. Rige el guion del contador, con tres DTE ficticios.
> 12. **Ventas de contado:** `cobros.tope_directo` en Q5,000.00 en la finca y el comercio, con motivo; lo mayor pide a la segunda persona. La cajera no recibe permisos para fechas pasadas.
> 13. **Fechas:** `--dia` nunca posterior a hoy; para enseñar, del 4 al 31 de enero de 2027; fuera de ahí, solo ensayo. Las pruebas usan una fecha pasada fija.
> 14. **Celular:** cable USB, probado en DEMO-1; alternativa, https local. Dos perfiles del navegador.
> 15. **Guion:** en el tabaco, capado o deshije; riego a Q16.00 la hora; papaya a Q6.50 la caja; se registra la cosecha de papaya antes de venderla. En el comercio se cita «Ventas por producto» y su Margen, no «ganancia bruta».
> 16. **Orden:** DEMO-1, comercio, finca, oficina, DEMO-5 y DEMO-6, un paso a la vez y sin quitar turno a PL-DIA-10b, CXC-5d y CXC-6d E y F. Las cargas completas no entran a la suite común.
> 17. **Los saldos de banco de los puntos 6, 7 y 8 se recalculan.** El banco inicial de la finca sube lo necesario para que nunca baje de Q15,000.00; no se quitan costos. Con las tablas recalculadas, el contador, el agrónomo y el abogado laboral las revisan una vez antes de cargar.
>
> **Queda para el dueño:** D1 y D2. Ninguna frena la programación.

**Con VCJ-12 corta (DEMO-OFICINA, 2026-12-25)** la decisión 4 queda en dos partidas al mes (IVA e ISR): la de ventas sale sola.

**Lo que cambió después, con la revisión del punto 18:** en la decisión 3, el factor patronal es 10.67; en la 5, M-1 cuesta 68,806.28 y gana 8,193.72; en la 9, la ley solo exige la mitad del aguinaldo en diciembre. La respuesta se deja como se dio.

**Lo que decide el dueño** (ninguna frena):

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | ¿La demo se enseña en una computadora suya o en internet, para que el cliente la pruebe solo? | Su computadora. En internet habría que pagar un servidor y hacer otra revisión de seguridad; las barreras B1 a B3 no lo permiten |
| D2 | ¿La demo espera a los tres pasos que faltan (PL-DIA-10b, CXC-5d y CXC-6d E y F)? | Programarla ya; enseñar la oficina cuando esté lista, la finca al unir los tres y el comercio al unir los dos de Ventas y cobros |

**Solo él puede ayudar:**

- Prestar un celular Android con su cable para DEMO-1.
- Confirmar con su papá ocho datos sin fuente guatemalteca: precio de la tonelada de maíz picado, precio de la caja de papaya, jornales por manzana, fechas del tabaco, precios actuales del abono y el maíz, cuántos quintales tapisca una persona al día, si la
  desgranadora recibe la mazorca con tuza y cuánto gasta el semillero por manzana.

Si no hay respuesta, se sigue con lo decidido aquí.

### 17. Dictámenes de los especialistas (2026-12-23)

> **Cifras posteriores de DEMO-2 (rigen en el guion):** el banco inicial de la finca es 170,000.00, así que los saldos de banco de esta sección suben 20,000.00 (final 47,823.63 y mínimo 44,550.17 con jornal parejo). M-1 cuesta 68,806.24 y gana 8,193.76; S-1 cuesta 19,566.72 y gana 1,433.28, por el redondeo por labor.

Los cuatro pidieron corregir. Lo aceptado ya está en los puntos anteriores; aquí queda lo que **no** se siguió y lo que se precisó al recalcular.

**Descartado** (los números son los de la decisión del punto 16):

| Propuesta | De | Por qué no |
|---|---|---|
| 50 qq por manzana en M-1 | Agrónomo | Con el séptimo y los costos que faltaban quedarían unos Q1,310.90. Se usan los 55 que él mismo ofreció, sin quitar costos (decisión 5) |
| Finca en Gualán | Abogado | Las fuentes no coinciden en la fecha de su feria. Se queda en Zacapa y la fiesta local se registra y se enseña (decisión 8) |
| Saltarse la semana del 8 de diciembre, o no anotar trabajo en las dos últimas | Agrónomo y arquitecto | PL-DESC-a ya paga el asueto. Se pagan todas menos la última terminada (decisión 8) |
| Decir que el aguinaldo solo está provisionado | Contador | La ley exige la mitad en la primera quincena de diciembre; la demo paga el 100 %, que también cumple (Decreto 76-78, art. 2). Su frase queda de reserva (decisión 9) |
| Mantener el INTECAP en la finca | Abogado | El contador sí leyó el art. 28 del Decreto 17-72, y el abogado le dejó la decisión |
| Quitar S-1 y la empresa B | Arquitecto | S-1 es el caso de la finca de referencia, y B es la única sobre utilidades. Se programan de últimas y son lo primero que se recorta (decisiones 2 y 11) |
| Avisar solo fuera del 1 de enero al 15 de febrero | Agrónomo | Por la época alcanza, pero en febrero la oficina ya cruza dos ejercicios. Rige del 4 al 31 de enero (decisión 13) |
| Destajo de papaya a Q4.50 | Abogado | El agrónomo propuso Q6.50 con cuatro personas, que pasa el mínimo con holgura (decisión 15) |
| Incluir al caporal en la planilla | Abogado | Se usó su otra salida: es familiar de la dueña, sin sueldo (también lo decidió el representante) |
| Insumos de papaya cada dos meses | Agrónomo | Era su mínimo. Se usa la compra mensual, que es la que prefiere |
| Pilones de tabaco comprados | Agrónomo | Dio a elegir. Se carga el semillero como labor, con jornales que ya estaban, para no inventar otro precio |

**Precisado al recalcular** (ya revisado, punto 18):

| Punto | Cambio | Motivo |
|---|---|---|
| Jornales antes de Planilla | 360 en lugar de 362 | El abogado pidió semanas completas. Bajan los de P-1 y T-1; M-1 y S-1 no cambian |
| Su pago | Por quincena, no por mes | Es el mismo art. 92 que el abogado citó para noviembre |
| Banco inicial de la finca | 150,000.00 | Lo pide la regla del representante de no bajar de 15,000.00 |
| Fechas en enero | La historia de 2026 es fija y `--dia` solo agrega semanas | Si todo se corriera con `--dia`, cambiarían la época de siembra, el aguinaldo y las cifras de cada reunión |
| Clientes de servicio de la ferretería | `retiene_isr` en falso y pago directo autorizado | Es el hallazgo 3 del contador en A, que también le aplica |
| 24 y 31 de diciembre | Medio día trabajado por la mañana | El asueto de ley es desde el mediodía. Así nadie trabaja en él |

**Por cotejar con el texto oficial antes de enseñarlo:** Acuerdo 3-2024 del IRTRA; Acuerdos 256-2025 y 244-2026 (salarios mínimos); Decretos 76-78 y 73-2008, leídos en transcripciones; reformas de la LAT posteriores a 2017; días inhábiles de la SAT; y las
fiestas del 8 de diciembre en Zacapa y del 15 de agosto en Chiquimula, con cada municipalidad. La LAT (arts. 46 a 49) y la Ley del IVA (arts. 29, 34, 47 y 52) ya se cotejaron en ediciones de 2017.

### 18. Revisión de las cifras (2026-12-23)

> **Cifras posteriores de DEMO-2 (rigen en el guion):** el banco inicial de la finca es 170,000.00, así que los saldos de banco de esta sección suben 20,000.00 (final 47,823.63 y mínimo 44,550.17 con jornal parejo). M-1 cuesta 68,806.24 y gana 8,193.76; S-1 cuesta 19,566.72 y gana 1,433.28, por el redondeo por labor.

El contador, el agrónomo y el abogado laboral revisaron las tablas. Los tres pidieron corregir, con ajustes. En lo laboral manda el abogado y en lo fiscal, el contador. Las cifras se recalcularon con un guion aparte que primero reprodujo las anteriores
(26,855.96 y mínimo 24,012.58), con un calendario de pagos supuesto. No se corrió la aplicación.

**Lo que cambió**

| Cifra | Antes | Ahora | Por qué |
|---|---:|---:|---|
| Factor de cuotas patronales de la finca | 11.67 | **10.67** | La agricultura no paga IRTRA (contador) |
| M-1: cuotas patronales | 3,067.12 | **2,804.30** | Lo mismo |
| M-1: costo; por quintal | 69,069.10; 156.98 | **68,806.28; 156.38** | Lo mismo |
| M-1: ganancia | 7,930.90 (10.3 %) | **8,193.72 (10.6 % de la venta)** | Lo mismo |
| S-1: mano de obra; costo; ganancia | 7,995.50; 19,620.50; 1,379.50 | **7,941.74; 19,566.74; 1,433.26** | Lo mismo |
| Cuotas de junio a octubre | 8,870.20 | **8,332.61** | Lo mismo |
| Cuotas de noviembre | 7,096.32 | **6,666.24** (6,719.04 con los cortadores) | Lo mismo |
| Banco de la finca: final; mínimo | 26,855.96; 24,012.58 | **27,823.63; 24,550.17** | Lo mismo. El mínimo sigue siendo el 7 de diciembre |
| Diferencia por el destajo de papaya | Unos 650 | **Unos 770** | Faltaban los asuetos, las cuotas y el aguinaldo (abogado) |
| Aguinaldo de la finca | 3,711.96 | 3,711.96 o **3,746.44** con cuatro cortadores fijos | Se calcula con lo devengado (abogado) |
| Prestaciones de la cuadrilla | 16,423.31 el 31 de octubre | **1,044.89** el 15 de julio y **15,378.42** el 31 de octubre | El Bono 14 de junio vence en julio (abogado) |
| Insumos de T-1 | 22,400.00 en noviembre | **2,400.00** en septiembre y **20,000.00** en noviembre | El semillero se compra antes (agrónomo; el reparto es su estimación) |
| Cosecha de M-1 | Octubre | **6 de noviembre**, ya desgranada | En octubre solo hay mazorca (agrónomo) |

**No cambiaron:** los 360 jornales, su neto, las ventas y el 5 % de la finca, el recibo de 911.05, y las tablas del comercio, A, B y C, que el contador rehízo y dio por correctas. Partir las prestaciones y los insumos del tabaco no mueve el banco final ni su mínimo.

**También cambiaron, sin mover esas tablas:** los asuetos de la cuadrilla de temporada, la localidad y las fiestas, el calendario del tabaco (siete labores), los pagos de enero, el texto del pago directo del ISR, la fila de compradores, el motivo del INTECAP, el
comercio sin impuestos en ningún mes, el ISR anual y el ISO de B, la jornada de A, las tres cifras de T-1 y P-1 y las frases de los guiones.

**IRTRA: qué se sabe.** El contador lo dejó condicionado al Acuerdo 3-2024. Un boletín de Valenzuela Herrera & Asociados sobre ese acuerdo (Diario Oficial del 5-8-2024, vigente al día siguiente) pone agricultura y ganadería entre las
[actividades no afectas](https://www.valenzuelaherrera.law/boletines/actividades-economicas-sujetas-al-pago-del-impuesto-de-recreacion). Coincide con el Acuerdo 1-2023, y por eso las tablas ya van sin IRTRA. **Es fuente secundaria:** falta leer el acuerdo o preguntar al IRTRA antes de DEMO-2.

**Paso PL-IRTRA (propuesta; va en Planilla, con la revisión del contador):**

- `planilla.datos_patronales`: `aplica_irtra boolean not null default true` y `motivo_sin_irtra text` (admite nulo, de 10 a 300 caracteres), con `check (aplica_irtra or motivo_sin_irtra is not null)`, igual que el INTECAP. Las empresas de hoy quedan en `true`: nada cambia para ellas.
- El motor la respeta donde hoy usa `irtra_pct`: recibo, finiquito, cuotas omitidas y reporte de contingencia. Los recibos y declaraciones ya aprobados no se recalculan.
- Sin tabla, índice, política RLS, permiso ni Excel nuevos: usa los de Datos patronales y su misma auditoría. La tasa de la instalación no se toca.

**Dictamen del contador sobre PL-IRTRA (2026-12-23, noche): correcto con ajustes. Entra en la lista de la demo porque hoy da cifras equivocadas.**

- Quién paga depende de la actividad, no del número de trabajadores (Decreto 1528, art. 12: la Junta Directiva del IRTRA dice por acuerdo qué actividades están afectas). Hoy el programa lo cobra a toda empresa que cotiza: infla la cuota patronal, el pasivo, el costo de la siembra, el pago del IGSS, las cuotas omitidas y la contingencia. El neto del trabajador no cambia.
- La casilla nace **encendida** en toda empresa, sin fecha de vigencia. No se apaga sola ni se prorratea en una empresa mixta.
- Ajuste 1: si la actividad es agrícola y la casilla está encendida, avisar: «La agricultura y la ganadería normalmente no pagan IRTRA. Revíselo con su contador».
- Ajuste 2: la ayuda de `cultivos.jornales.factor_de_cuotas_patronales` dice 10.67, 11.67 o 12.67 según lo que pague la empresa.
- Ajuste 3: la ayuda de las fórmulas aclara que `param.irtra_pct` sigue valiendo 1 con la casilla apagada, igual que el INTECAP.
- Ajuste 4: motivo de la finca de ejemplo: «Actividad agrícola, no afecta al impuesto de recreación». No se cita el artículo del Acuerdo 3-2024 hasta leerlo; reemplaza al motivo de la tabla del punto 3.
- **Sin confirmar en fuente oficial:** la lista de actividades del Acuerdo 3-2024 (solo un boletín de un bufete), las empresas mixtas y si hubo reformas. Una persona puede abrirlo en «Afiliados» de irtra.org.gt o preguntar al IRTRA antes de enseñar la finca.
- **PL-INTECAP (después de la demo, antes del primer cliente agropecuario con 10 o más permanentes):** el art. 28 del Decreto 17-72 grava solo a los permanentes (más de un año sin interrupción) y el motor lo calcula sobre todos. Tres opciones: toda la planilla, solo permanentes, no paga. Confirmar antes cómo lo cobra el IGSS en el recibo.

**Si PL-IRTRA no llega a tiempo o el acuerdo dice otra cosa:** se usan las cifras de la columna «Antes» en todo lo que dice IRTRA, con el factor 11.67. Con los cortadores: cuota de noviembre 7,152.53, banco 26,083.15 y mínimo 23,572.90. No se enseña el desglose de cuotas de la finca, se quita la
respuesta del IRTRA del guion y no se afirma que las fincas lo pagan. No se mezclan los dos juegos de cifras.

**Contradicciones entre especialistas**

| Punto | Qué rige |
|---|---|
| Cuotas de la finca: el abogado y el agrónomo las dieron por buenas al 16.50 % y 11.67 %; el contador quita el IRTRA | El contador: es un impuesto. Los dos solo comprobaron la multiplicación |
| Con qué fecha se anota la semana con asueto: el agrónomo, el último día trabajado; el abogado, otro día de esa semana y nunca el asueto | Las dos se cumplen con el último día trabajado. El abogado confirmó que el asueto es el sexto jornal pagado |
| Cuota y banco con cortadores: el abogado calculó 7,152.53 y 56 de cuotas | Su método, con la tasa del contador: 6,719.04 y 53. El total sigue en unos 770 |

**Descartado**

| Propuesta | De | Por qué no |
|---|---|---|
| Pagar 11,197.96 a la cuadrilla, sin indemnización | Alternativa que el abogado calculó y no recomienda | La causa del trabajo subsiste; mostraría una finca expuesta a una demanda |
| Bajar el maíz a Q160.00 | Alternativa del agrónomo | Él recomienda dejar Q175.00 y decir que es un precio de ejemplo. Se coteja antes de cargar |
| Subir los jornales de tapisca de 40 a entre 44 y 55 | Referencia del agrónomo | Los aceptó en 40 si se tapisca con tuza, como ya dice el texto |
| Poner `irtra_pct` en cero | Salida posible | Dañaría a la empresa A, que sí lo paga. El contador también la descarta |
| Cargar los impuestos del comercio | Alternativa del contador | Sus ventas de control no están en el Libro y el ISR saldría mal. Se dice que quedaron fuera |
| «Ganó Q7,930.90», «Q156.98» y banco de 26,855.96 en el guion | Agrónomo | Sus frases entran, con las cifras sin IRTRA |

**Por resolver** (nada frena DEMO-1 ni el comercio)

| Pregunta | Para | Recomendación |
|---|---|---|
| ¿Se hace PL-IRTRA antes de DEMO-2? | Representante | Sí. Si no hay tiempo, el juego de cifras de reserva |
| Si el maíz de noviembre de 2026 en La Terminal está por debajo de unos Q195.00, ¿se baja el precio? | Representante | No: Q175.00 como precio de ejemplo |
| La semana del 29 de junio cuenta en julio: ¿el Bono 14 del 15 de julio debe incluir los jornales del 29 y 30 de junio? | Abogado laboral | Dejar 1,044.89 y pagar esos dos días con el resto, salvo que él pida moverlos. No cambia el total ni el banco final |
| El punto 5 dice que la historia de 2026 no cambia con `--dia`, pero también que el corte de papaya cae el mismo día de la semana. Si no es lunes, cambian los cortes de noviembre (cinco lunes, cuatro viernes) y con ellos las ventas, el 5 %, el aguinaldo de los cortadores y el banco. Las cifras de aquí valen para los lunes | Quien programe DEMO-1, con el arquitecto | Dejar en lunes todos los cortes de 2026 y mover solo el de la semana que se enseña |
