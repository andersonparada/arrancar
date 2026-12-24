# Empresas de ejemplo para enseñar Arrancar

Tres demostraciones: una finca, un comercio y una oficina contable. Contexto: `docs/DONDE-QUEDAMOS.md`, «Rumbo a la demo» y «LISTA DE LA DEMO».

## DEMO: diseño (2026-12-23)

**Estado:** diseñado, sin programar. Se leyó el código de `integracion-b` (`4bdf2fb0`). No se corrió la aplicación, ninguna prueba ni ninguna consulta a la base. Las cifras se calcularon aparte, con las mismas
fórmulas del código cuando se indica. Lo marcado **[M]** hay que medirlo o confirmarlo al programar.

### 1. En pocas palabras

- Un comando crea una base propia, `arrancar_demo`, y la llena **por la API**, con los usuarios de cada empresa. La base `arrancar` no se toca.
- Borrar la demo es borrar esa base entera. Borrar filas no se puede: la auditoría no se borra y casi nada tiene eliminación.
- **No hay migraciones, tablas, permisos ni configuración nueva.**
- Solo la oficina lleva Contabilidad. La razón está en el punto 2 y manda sobre todo lo demás.
- Seis pasos; tres se programan a la vez.

### 2. Lo que el código no hace todavía y cambia la demo

| # | Hecho comprobado en el código | Consecuencia |
|---|---|---|
| H1 | Contabilidad no tiene reglas para `libro-de-ventas.*` ni `cuentas-por-cobrar.*` (VCJ-12), y el costo de venta queda en espera (`REGLA_DE_VENTA_ACTIVA = false`) | Contabilidad junto con Ventas y cobros e Inventarios daría diferencias en Bancos e Inventario. **Finca y comercio van sin Contabilidad**, como ya decidió el representante (`estudio-modulos-apagados.md` §9) |
| H2 | En la oficina, las facturas de venta tampoco generan partida | Las ventas se asientan con **una partida manual al mes**. Los cobros entran como notas de crédito de Bancos con un concepto enlazado a Clientes, que sí generan partida |
| H3 | Solo hay formas de venta de control; la certificación FEL es VCJ-9 | En una empresa inscrita, cada venta de control lleva motivo; se usa `pendiente_de_fel`. Una venta de control y una factura del Libro **nunca** son la misma venta: duplicaría la deuda |
| H4 | Una factura del Libro de ventas no descarga inventario | En el comercio, la mercadería sale por el mostrador; por el Libro solo van **servicios** |
| H5 | `cultivos.jornales.origen` y `origen_desde` solo existen por instalación (§10.3 de la cuadrilla) | La demo tiene su propio archivo de instalación. La siembra que enseña **ganancia** se trabaja antes de esa fecha |
| H6 | No hay reloj simulable: `creado_en`, `vendida_en` y la auditoría dicen el día de la carga | El guion no abre auditoría, horas ni «registrado el». Simular el reloj se descarta: hay unos 180 `new Date()` y además `now()` en la base |
| H7 | La planilla de aguinaldo y la de Bono 14 están reservadas (`TIPOS_DE_PLANILLA_ACTIVOS` solo trae ordinaria, complementaria y finiquito) | En enero lo van a preguntar. Se responde que la provisión se calcula y que el pago por lote viene después |
| H8 | Los turnos de caja son de hoy | El historial del comercio entra por la caja directa; el turno se abre en vivo |

### 3. Las tres cuentas

**Regla de nombres.** Toda razón social termina en «(ejemplo)», que además sale en lo impreso.

| | Finca | Comercio | Oficina contable |
|---|---|---|---|
| Cuenta y empresas | Finca Las Tres Ceibas (ejemplo) | Ferretería La Vereda (ejemplo) | Contaduría El Tamarindo (ejemplo), con tres empresas: **A** Distribuidora Jocotal, S.A.; **B** Servicios Llovizna, S.A.; **C** Librería Madrugada (todas «(ejemplo)») |
| Persona | Individual | Jurídica | A y B jurídicas; C individual |
| IVA | Pequeño contribuyente | General | A y B general; C pequeño contribuyente |
| ISR | No aplica | Opcional simplificado | A y B opcional simplificado; C no aplica |
| Agente de retención | No | No | No |
| Módulos | terceros, parcelas, inventarios, cultivos, planilla, bancos, libro-de-compras, cuentas-por-pagar, cuentas-por-cobrar | terceros, inventarios, libro-de-compras, libro-de-ventas, cuentas-por-cobrar, cuentas-por-pagar, bancos | terceros, contabilidad, libro-de-compras, libro-de-ventas, cuentas-por-pagar, bancos, planilla |
| Funciones de Ventas y cobros | Cartera, crédito y control de existencias; caja apagada | Las cuatro; la caja se enciende al final de la carga | No lleva |

Los módulos se activan por cuenta. Por eso B y C ven Planilla, aunque no la usan.

**Configuración que se cambia** (todo lo demás queda de fábrica):

| Dónde | Clave | Valor |
|---|---|---|
| Archivo de instalación | `cultivos.jornales.origen` | `planilla` |
| Archivo de instalación | `cultivos.jornales.origen_desde` | `L0 − 63 días` (punto 5) |
| Finca | `cultivos.jornales.tarifa_diaria` | 136.33 (jornal 128.00 + bonificación 8.33) |
| Finca | `cultivos.jornales.bonificacion_diaria` | 8.33 |
| Finca | `cultivos.jornales.factor_de_prestaciones` | 30.55 |
| Finca | `cultivos.jornales.factor_de_cuotas_patronales` | 12.67 |

- El jornal de 128.00 pasa el mínimo agrícola de 2026 (119.21) y el de 2027 (126.36) fuera del departamento de Guatemala. Así nadie cambia de pago en enero.
- `core.correlativos.reinicio_anual` se queda apagado, como viene de fábrica. Encendido, cargar en enero una venta de diciembre pediría la autorización de una segunda persona, venta por venta.
- El destino «Silo» nace inactivo sin Ganadería: el propietario de la finca lo activa. Es el camino previsto, no un atajo.

**Usuarios y roles.** Los nombres de usuario son únicos en todo el servidor y solo llevan letras.

| Cuenta | Usuario | Rol | Puede |
|---|---|---|---|
| Finca | `fincaduena` | Propietaria | Todo; aprueba planillas y retiros |
| Finca | `fincaoficina` | Oficina | Compras, pagos, ventas, cobros, calcular planilla |
| Finca | `fincacaporal` | Caporal | Solo El día de la cuadrilla de su finca, **sin ver montos** |
| Comercio | `tiendadueno` | Propietario | Todo |
| Comercio | `tiendacajera` | Cajera | Mostrador y su caja |
| Oficina | `oficinacontadora` | Propietaria | Todo, en las tres empresas |
| Oficina | `oficinaauxiliar` | Auxiliar | Compras, ventas, Bancos y calcular planilla; solo entra a A y C |

- Quien calcula una planilla no la aprueba (`planilla.aprobacion.misma_persona` sigue apagada): por eso hay dos personas en la finca y en la oficina.
- Soporte solo da de alta las cuentas y activa módulos. Desde SOP-1 no opera (`superacceso_no_opera`), y en la demostración no se usa `supergod`.
- La contraseña sale de `DEMO_CONTRASENA` (mínimo 12 caracteres, obligatoria, nunca en el repositorio). Si un usuario nace obligado a cambiarla, el cargador la cambia por la ruta de siempre.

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

Todo parte del **día de la demo** (`--dia`, por omisión hoy) y de `L0`, el lunes de su semana. Una función pura da las fechas:

- La finca va por semanas desde `L0`; el comercio y la oficina, por meses completos (`M−4` a `M−1`).
- `habil(fecha)`: si cae en domingo, asueto o víspera con medio asueto, usa el día hábil anterior. Asuetos nacionales de `/planilla/parametros/asuetos/calendario`, más 24 y 31 de diciembre completos.
- `semanaLimpia(lunes)`: sin asueto ni víspera de lunes a sábado. **Solo se calculan, aprueban y pagan semanas limpias.** En las demás se anotan los días trabajados y su planilla no se crea.
- Nada lleva fecha posterior al día real en que se corre: el servidor rechaza ventas futuras y los días de cuadrilla son de hoy o antes. Con `--dia` hasta 7 días adelante, la carga llega hasta hoy.

Las fechas de abajo son las del **lunes 4 de enero de 2027** (`L0` = 4 de enero). El calendario de siembra es creíble para una demo entre enero y febrero; en otra época, el tabaco y el maíz saldrían
sembrados fuera de tiempo. Mover el calendario agrícola se aplaza.

### 6. La finca, mes a mes

Finca en Zacapa. Lotes en manzanas: M-1 (8, maíz), S-1 (3, milpa para silo), T-1 (8, tabaco), P-1 (3, papaya). La empresa empieza a usar Arrancar el 1 de junio y **enciende Planilla el 2 de noviembre**. Así ningún jornal se
anota dos veces y El día de la cuadrilla cubre todo lo que se paga por planilla.

| Mes | Qué pasa |
|---|---|
| Junio | Banco Q90,000.00. P-1 entra con saldo inicial de Q46,500.00 y su presupuesto. Se siembra M-1. Compras: insumos de maíz 15,560.00, mecanización 4,800.00 (asignada a M-1), insumos de papaya 3,600.00 |
| Julio | Se siembra S-1 el 20: insumos 5,835.00 y mecanización 1,800.00 |
| Agosto | Labores y aplicaciones |
| Septiembre | Primer corte de papaya, miércoles 9. Desde ahí, un corte por semana: 90 cajas a Q55.00. Insumos 3,600.00. Dobla de la milpa |
| Octubre | Corte para silo (54 t) y venta a un ganadero a Q350.00 la tonelada; picadora 2,700.00. Tapisca de M-1 del 26 al 30: **400 qq**. Mecanización del tabaco 6,400.00 |
| Noviembre | Desde el 2, El día de la cuadrilla: 12 jornaleros. Trasplante de T-1; insumos 22,400.00 y papaya 3,600.00. Ventas de maíz: 160 qq de contado a un coyote y 140 qq al crédito a un intermediario |
| Diciembre | Venta de los últimos 100 qq al crédito. El intermediario paga; el segundo comprador abona 10,000.00. Declaración del IGSS de noviembre. **Se cierra M-1 el 18** |
| Enero | El día de la demo se anota en vivo |

**M-1, la siembra que enseña ganancia** (toda su mano de obra es anterior al 2 de noviembre, con origen Cultivos):

| Concepto | Cálculo | Q |
|---|---|---:|
| Jornales | 176 × 136.33 | 23,994.08 |
| Prestaciones | 176 × 128.00 × 30.55 % | 6,882.30 |
| Cuotas patronales | 176 × 128.00 × 12.67 % | 2,854.30 |
| Insumos | 8 bolsas de semilla × 625 + 16 qq de 15-15-15 × 310 + 16 qq de urea × 295 + 16 L de herbicida × 55 | 15,560.00 |
| Mecanización | Factura asignada | 4,800.00 |
| **Costo** | Q135.23 por quintal | **54,090.68** |
| **Venta** | 400 qq × 175.00 | **70,000.00** |
| **Ganancia** | 22.7 % | **15,909.32** |

El redondeo de las cargas es por labor: repartido en varias labores puede variar unos centavos. La prueba suma las labores reales con `costoDeLabor` y exige igualdad exacta contra esa suma, no contra la tabla.
S-1 cierra casi a la par: costo 17,234.45, venta 18,900.00, ganancia 1,665.55. Sirve para mostrar una siembra que apenas sale.

**Otras cifras al cerrar la carga:**

| Cifra | Q | De dónde sale |
|---|---:|---|
| Ventas | 173,050.00 | Maíz 70,000 + silo 18,900 + papaya 17 × 4,950. Bajo el techo de 500,285 |
| Por cobrar | 7,500.00 | 17,500 − 10,000 |
| Dinero guardado sin depositar | 4,950.00 | El último corte de papaya; los otros 16 se depositaron dos días después |
| Por pagar | 10,000.00 | De los insumos de tabaco se pagaron 12,400 |
| Jornales pagados antes de Planilla | 49,351.46 | 362 × 136.33: junio 84, julio 74, agosto 54, septiembre 50, octubre 100. Notas de débito con el concepto «Jornales de campo» |
| Recibo semanal de quien fue seis días por jornal | 911.05 | 6 × 128.00 + séptimo 128.00 + bonificación 58.33 − IGSS 43.28 **[M]** |
| Banco al final | 67,831.54 | **Solo si los 12 cobraran 911.05 en las seis semanas pagadas** y el IGSS de noviembre fuera 7,526.40. La comprobación usa los recibos reales |

- El saldo del banco nunca baja de Q25,903.04 (10 de septiembre) con esos supuestos.
- Hay siete semanas limpias, del 2 de noviembre al 20 de diciembre. Seis quedan aprobadas y pagadas con retiro, reparto y constancia. **La séptima queda calculada y sin aprobar**, para aprobarla en vivo.
- Las tres formas de pago: por día (limpia, trasplante), por hora (riego) y destajo (corte de papaya por caja). Cinco labores con el jornal, el precio por hora y el destajo ya puestos.
- Seis días de ocho horas: es la jornada que supone el diseño de la cuadrilla; la confirma `abogado-laboral-guatemala` para trabajo agrícola.
- T-1 y P-1 enseñan las tres cifras (registrado, estimado y total) y dicen que no incluyen la mano de obra de la cuadrilla. **No se enseña su ganancia.**

### 7. El comercio, mes a mes

Vende materiales en el mostrador e instala. Seis artículos con existencia: cemento, varilla, pintura, cable, foco y llave.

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
| Existencia al final | 17,900 | 26,850 | 35,800 | **17,900** |
| Por cobrar al final | 16,760 | 16,760 | 20,660 | **24,560** |
| Por pagar al final | 20,048 | 30,072 | 40,096 | **20,048** |
| Banco más dinero guardado | 61,100 | 63,392 | 63,910 | **66,554** |

- Saldos iniciales al 1 de septiembre: banco 60,000.00; existencia 17,900.00; por cobrar 6,720.00; por pagar 11,200.00. Los dos últimos se saldan en septiembre.
- Lo del crédito y las compras se paga el mes siguiente. Cada mes salen además alquiler 3,360.00, luz 560.00 y sueldos 7,000.00; los sueldos son nota de débito, porque la cuenta no lleva Planilla.
- El efectivo se deposita cada semana. El del último día queda guardado: los medios se ven y la suma con el banco sigue siendo 66,554.00.
- Ventas del mostrador: 133,650.00. Sin IVA, 119,330.36; costo 98,450.00; **ganancia bruta 20,880.36**.
- Se reparten en unas 24 ventas al mes. La última lleva el resto, para que cantidades y totales den exacto.
- Sin tarjeta (CXC-5t). Sin impuestos pagados: por eso el banco no se presenta como utilidad.

### 8. La oficina contable, mes a mes

**Empresa A.** Contabilidad desde el 1 de septiembre, con apertura desde la carga: Bancos 80,000.00 contra Capital, que deja en cero el puente de apertura. Cada mes, de septiembre a diciembre:

| Hecho | Q | Cómo llega a Contabilidad |
|---|---:|---|
| Facturas de venta | 40,000.00 + IVA 4,800.00 | Libro de ventas y una partida manual mensual |
| Compras y gastos, alquiler incluido | 18,000.00 + IVA 2,160.00 | Solas, desde Libro de compras |
| Cobro y pago de lo del mes anterior | 44,800.00 y 20,160.00 | Solos, desde Bancos y Cuentas por pagar |
| Planilla: dos personas, sueldos 4,200.00 y 6,000.00 más 250.00 de bonificación cada una | Líquido 10,207.34 | Sola |
| Cuota laboral 492.66 y patronal 1,292.34 | 1,785.00 | Sola; se paga el mes siguiente |
| IVA por pagar | 2,640.00 | En la partida manual; se paga el mes siguiente |
| ISR opcional simplificado: 5 % de 30,000 y 7 % de 10,000 | 2,200.00 | En la partida manual; se paga el mes siguiente |

Las dos personas entran el 1 de septiembre. Con cuatro meses de sueldo en el año, la retención de ISR esperada es cero **[M]**.

| Saldo de A al final del mes | Septiembre | Octubre | Noviembre | Diciembre |
|---|---:|---:|---:|---:|
| Bancos | 69,792.66 | 77,600.32 | 85,407.98 | **93,215.64** |
| Clientes | 44,800.00 | 44,800.00 | 44,800.00 | 44,800.00 |
| Proveedores | 20,160.00 | 20,160.00 | 20,160.00 | 20,160.00 |

En diciembre, el resultado acumulado **antes de provisiones laborales** es Q31,230.64 y el patrimonio, Q111,230.64. Es igual a 93,215.64 + 44,800.00 − 20,160.00 − 2,640.00 − 2,200.00 − 1,785.00. Las provisiones
de aguinaldo, Bono 14, vacaciones e indemnización las calcula la aplicación y bajan los dos. Septiembre, octubre y noviembre quedan **cerrados**; diciembre queda listo para cerrar en vivo.

**Empresa B** (noviembre y diciembre, sin planilla): apertura 25,000.00. Cada mes vende 12,000.00 + 1,440.00 y gasta 4,000.00 + 480.00; IVA 960.00 e ISR 600.00. Bancos en diciembre: **32,400.00**. Resultado 14,800.00 y patrimonio
39,800.00.

**Empresa C** (noviembre y diciembre): solo libros y Bancos, **sin iniciar Contabilidad**. Ventas 18,000.00 y compras 6,000.00 al mes, cuota de 900.00 pagada el mes siguiente. Banco: 10,000.00 al inicio y **33,100.00** al final.

**Nomenclatura.** El sistema no trae una. El cargador importa por Excel unas 45 cuentas y sus enlaces, con las mismas rutas que usaría un contador. El archivo se queda en la carpeta de la demo; ofrecerlo como plantilla del producto
es otra decisión.

### 9. Cómo se carga

```bash
npm run demo:cargar -w servidor -- --dia 2027-01-04   # crea la base, migra, siembra, carga y comprueba
npm run demo:comprobar -w servidor                    # solo la comprobación, sin escribir
npm run demo:reponer -w servidor                      # vuelve a dejarla recién cargada, desde su copia
npm run demo:servir -w servidor                       # API y PWA juntas en :3110, con la base de la demo
npm run demo:borrar -w servidor                       # borra las dos bases y las carpetas de archivos
```

**Cómo funciona:**

1. `entorno.ts` revisa las barreras y arma las variables **antes** de importar la aplicación: `DATABASE_URL` y `DATABASE_URL_PROPIETARIO` hacia `arrancar_demo`, `RUTA_ALMACENAMIENTO` y `RUTA_CONFIG_INSTALACION` en una carpeta propia que ignora Git. En
   el proceso que carga va `NODE_ENV=test`, que hoy solo apaga el registro.
2. Si la base existe, la borra y la crea otra vez, con el orden de `crearBase`: dueño, `grant connect` y `revoke temporary`. Migra y siembra el usuario de soporte.
3. `construirAplicacion()` en el mismo proceso, y todo lo demás con `app.inject`: las mismas rutas, guardias, RLS y casos de uso que la pantalla. **Nada de SQL en los datos.** El único SQL es crear, copiar y borrar bases.
4. Soporte da de alta la cuenta; después cada usuario inicia sesión **una vez** y reutiliza su cookie, porque el inicio de sesión admite 10 intentos por minuto. Las importaciones se quedan en 5 con su ensayo por minuto.
5. Las tres empresas se cargan una tras otra y cada una en orden de fecha. El orden importa: el kardex y los correlativos lo necesitan.
6. Corre la comprobación. **Solo si pasa**, copia la base a `arrancar_demo_copia` y también sus archivos; `demo:reponer` usa esa copia.

- **Es repetible:** cantidades y nombres salen de tablas fijas, sin azar; dos cargas con el mismo `--dia` el mismo día real dan las mismas cifras. Los identificadores sí cambian.
- **Si algo falla,** se detiene en la primera respuesta inesperada y dice empresa, paso, ruta y mensaje. No continúa a medias ni deja copia. No escribe contraseñas ni cookies.
- **Cuánto tarda:** no se ha medido. La cuenta de solicitudes da unas 1,000 (finca 450, comercio 250, oficina 300), más crear y migrar la base. Meta: **menos de 10 minutos** la carga y menos de 1 la reposición **[M]**. No corre a la vez que
  la suite completa.

**Barreras contra producción.** Se revisan todas antes de abrir una conexión de escritura, y también al borrar:

| # | Se niega si |
|---|---|
| B1 | El `NODE_ENV` recibido es `production` |
| B2 | El servidor de la base no es `localhost`, `127.0.0.1` ni `::1` |
| B3 | El nombre de la base no es exactamente `arrancar_demo` o `arrancar_demo_copia`. Está fijo en el código; no hay opción para cambiarlo |
| B4 | La base ya existe y tiene alguna cuenta que no es de las tres |
| B5 | Falta `DEMO_CONTRASENA` |
| B6 | El código no está: `src/demo` queda fuera de `tsconfig.construccion.json`, así que **no llega a `dist` ni a la imagen**. Una prueba lo revisa |

B2 no distingue un túnel hacia un servidor real; B3 y B4 cubren ese caso.

`npm run bd:sembrar -- --demo` se queda como está: crea una cuenta vacía para desarrollo.

### 10. La comprobación automática

Lee por la API con el propietario de cada empresa. Compara en centavos y con tolerancia cero. Termina con error si algo no da.

| Empresa | Qué se compara |
|---|---|
| Todas | Entradas menos salidas de cada cuenta contra el saldo de Bancos; por pagar contra documentos menos pagos; ningún saldo de banco negativo en ninguna fecha |
| Finca y comercio | `cuadre-del-kardex` sin diferencias; existencia por artículo = entradas − salidas, nunca negativa; nada «Por descargar» |
| Finca y comercio | Continuidad de las numeraciones: sin faltantes ni documentos por revisar (se carga en orden de fecha) |
| Finca y comercio | Por cobrar = ventas al crédito y facturas − cobros; `antiguedad` = `saldos-por-cliente`; depósitos de Ventas y cobros = sus movimientos en Bancos |
| Finca | Cada planilla = suma de sus recibos; lo entregado = lo retirado; retiros abiertos, 0 |
| Finca | Novedades de una semana pagada = las de sus días de cuadrilla: ni faltan ni sobran |
| Finca | Costo de M-1 = labores + insumos + asignaciones; 400 qq cosechados = 400 vendidos; ganancia = venta − costo |
| Finca | Ningún jornal con origen Cultivos desde `origen_desde`; ningún día de cuadrilla antes |
| Comercio | Las cuatro columnas del punto 7, mes por mes |
| A y B | Cuadraturas a cada fin de mes: `cuadra: true`, sin diferencias, `sinEnlace` vacío y `pendientes` vacío |
| A y B | Hechos sin partida: 0; balance de comprobación con Debe = Haber; puente de apertura en 0.00 |
| A | Meses `M−4` a `M−2` cerrados; la revisión de `M−1`, sin hallazgos que impidan cerrar |
| A | Libro de ventas del mes = haber de Ventas en su partida manual. **Es el único enlace hecho a mano y por eso se revisa aparte** |
| A | Líquidos y cuotas de Planilla = Sueldos y Cuotas por pagar en el mayor |

Además imprime una hoja con las cifras que el guion menciona, para tenerla a mano en la reunión.

### 11. Los guiones

Antes de cada reunión: `demo:reponer`, `demo:servir`, sesiones ya abiertas en dos ventanas y el celular en la misma red. Al celular no se le instala la PWA: el navegador solo lo permite con `https` o en la propia computadora.

#### Finca (18 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–1 | Inicio | «Esta finca siembra tabaco, milpa y papaya. Los datos son inventados.» |
| 1–6 | **El día de la cuadrilla**, en el celular, como `fincacaporal` | Se anota **hoy**: 12 personas propuestas de la vez anterior, limpia por día, riego por hora y corte de papaya por caja. «Se escribe una vez: de aquí salen el pago y el costo.» El caporal no ve montos |
| 6–9 | Planillas | La semana ya calculada: recibo con séptimo, bonificación e IGSS. La aprueba `fincaduena`. «Quien calcula no aprueba.» |
| 9–13 | Ciclos → **M-1** → Rentabilidad | «Le costó Q135.23 el quintal, lo vendió a Q175.00 y le quedaron Q15,909.32.» |
| 13–14 | Ciclos → T-1 | Costo registrado, estimado y total. «Va en curso; todavía no se habla de ganancia.» |
| 14–17 | Venta de papaya a un coyote y Por cobrar | Venta de contado y el saldo de Q7,500.00 |
| 17–18 | Bancos y Por pagar | Lo que hay y lo que se debe |

**Se evita:** aprobar o pagar la semana de Navidad o Año Nuevo; anotar en domingo, asueto o sábado de medio día; «Vino unas horas»; horas extra en labores peligrosas o a destajo; cambiar a alguien de grupo; comida, montos fijos y comisiones;
renta en especie; la ganancia de T-1 y P-1; vender varios lotes en una línea; cables y pantes.

#### Comercio (17 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–1 | Inicio | «Una ferretería que también instala.» |
| 1–6 | Abrir turno y **Mostrador**, como `tiendacajera` | Venta con vuelto. «Este es un comprobante de control. La factura electrónica se conecta con su certificador; esa parte todavía no está lista.» |
| 6–8 | Kardex del artículo vendido | La existencia bajó sola |
| 8–11 | Por cobrar y Antigüedad de saldos | Quién debe los Q24,560.00; se cobra una parte |
| 11–14 | Compra, recepción y Por pagar | De la factura del proveedor a la bodega y al pago |
| 14–16 | Reportes de ventas | Noviembre y diciembre suben; ganancia bruta de Q20,880.36 en el mostrador |
| 16–17 | Cierre de caja | Conteo y diferencia |

**Se evita:** decir que emite FEL; la declaración o el IVA por pagar, porque las ventas de control no están en el Libro; tarjeta; «No se cobró»; prometer Contabilidad para sus ventas.

#### Oficina contable (20 minutos)

| Min. | Pantalla | Qué se hace y se dice |
|---:|---|---|
| 0–2 | Cambio de empresa | «Tres clientes, cada uno con su régimen. Su auxiliar solo entra a los que usted le dé.» |
| 2–6 | A: registrar una compra | IVA y su partida, al momento |
| 6–9 | A: Planilla de diciembre | Recibos y su partida |
| 9–11 | A: partida de ventas del mes | «Las compras, la planilla y el banco se contabilizan solos. **Las ventas, por ahora, con una partida al mes.**» |
| 11–14 | Cuadraturas y revisión de diciembre | «Bancos, proveedores y planilla contra el mayor: diferencia cero.» |
| 14–17 | Balance general y estado de resultados | Imprimir y exportar |
| 17–18 | Cerrar diciembre | Solo si la revisión del ensayo salió limpia |
| 18–20 | B y C | Otra contabilidad, y un pequeño contribuyente solo con libros |

**Se evita:** decir que las ventas se contabilizan solas; registrar una compra sin destino (LC-DP); abrir Contabilidad en C; plantaciones sin Activos fijos. La compra en vivo lleva fecha de enero, para no mover diciembre.

**En las tres se evita:** `supergod`, la auditoría y las horas de registro, el aguinaldo por lote y cualquier dato real del cliente.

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

**Migraciones:** ninguna. Si un paso descubriera que falta algo, los números libres hoy son Planilla `0125`, Cultivos `0077`, Contabilidad `0034`, Ventas y cobros `0038`, Inventarios `0039`, Bancos `0053`, Libro de compras `0048`, Libro de
ventas `0011` y core `0046`. **Un defecto de la aplicación no se arregla dentro de DEMO**: se anota y va en su propio paso.

### 13. Pasos

| Paso | Qué | Depende | Commits |
|---|---|---|---|
| **DEMO-1** | Órdenes, barreras, bases, calendario, identidades, cliente y las tres cuentas vacías con sus usuarios | — | 1) barreras y bases; 2) calendario e identidades; 3) cuentas, roles y usuarios |
| **DEMO-2** | Finca y su comprobación | 1 | 1) catálogos, parcelas y saldos iniciales; 2) siembras, compras y cosechas; 3) cuadrilla y planillas; 4) ventas y cobros; 5) comprobación |
| **DEMO-3** | Comercio y su comprobación | 1 | 1) catálogos y saldos iniciales; 2) compras y ventas; 3) cobros, depósitos y caja; 4) comprobación |
| **DEMO-4** | Oficina y su comprobación | 1 | 1) nomenclatura, enlaces y apertura; 2) meses de A; 3) B y C; 4) cierres y comprobación |
| **DEMO-5** | Unir: las tres juntas, copia y reposición, `demo:servir`, hoja de cifras y tiempo medido | 2, 3 y 4 | 1) orden completa; 2) copia y servir |
| **DEMO-6** | Recorrido en el navegador y correcciones | 5 | Uno por pantalla corregida |

- DEMO-2, 3 y 4 van **a la vez**: cada uno trabaja en su carpeta y con su base de pruebas. Lo programa `programador-backend` y lo revisa Opus. `contador-guatemala` valida los puntos 7 y 8 y los regímenes; `agronomo-guatemala`, el punto 6.
- **Si hay que recortar:** primero la empresa B, después S-1, después el reparto por persona en las planillas pagadas. No se recortan las barreras ni la comprobación.

**Recorrido en el navegador (DEMO-6, `pruebas-qa`):** los tres guiones completos, con los usuarios del guion y en su orden, cronometrados. Finca: el día de la cuadrilla en un celular real y con la pantalla a 360 px. En cada pantalla se
revisa que no salga un módulo apagado, un `Q0.00` donde falta un dato, un error en la consola ni texto cortado, y que las cifras sean las de la hoja. Al final se repone la base y se repite una vez, para probar que el segundo cliente ve lo mismo. MOD-VIS-8 (prueba
por perfil) puede apoyarse en estas tres cuentas.

### 14. Pruebas

| Prueba | Espera |
|---|---|
| Barreras B1 a B5, cada una por separado | Error claro y **ninguna** conexión de escritura |
| `tsconfig.construccion.json` | Excluye `src/demo`; nada fuera de esa carpeta la importa |
| Calendario con `--dia 2027-01-04` | `L0` = 4-1-2027; origen = 2-11-2026; finca desde 1-6-2026; semanas limpias: 7, del 2-11 al 20-12 |
| Calendario con 2 y 5 de enero, 1 de febrero y 29 de marzo de 2027 | Ningún hecho en domingo, asueto o víspera; ninguno después de hoy |
| Identidades | NIT y DPI válidos, sin repetidos y en sus rangos; razones sociales con «(ejemplo)» |
| Tablas de datos, sin base | M-1: 54,090.68 y 15,909.32. Comercio, diciembre: 66,554 / 24,560 / 20,048 / 17,900. A, diciembre: 93,215.64 y 111,230.64. B: 32,400.00 y 39,800.00. C: 33,100.00 |
| Cada empresa con PostgreSQL de pruebas | Carga completa y comprobación en verde |
| Comprobación con un dato alterado (un cobro de más, una partida de ventas de menos) | **Falla** y dice cuál cifra |
| Cargar dos veces | Mismas cifras |

Las pruebas con base usan `BD_PRUEBAS` y su prefijo, no `arrancar_demo`: el cargador recibe la aplicación ya armada y no decide a qué base se conecta. `origen_desde` se pone allí como lo hacen hoy las pruebas de la cuadrilla con Cultivos.

### 15. Convivencia con lo que está en curso

| Paso | Efecto |
|---|---|
| PL-DIA-10 | Cambia textos y pantallas de la cuadrilla. DEMO-2 usa la API; el guion y DEMO-6 esperan a que se una |
| CXC-5d y CXC-6d E y F | Tocan cobros y depósitos. DEMO-3 y la parte de ventas de DEMO-2 se programan ya y se vuelven a comprobar al unirlos |
| PL-11b y PL-11c | Al pasar `origen` al nivel empresa, el archivo de instalación con esas claves **impide arrancar**. Ese paso debe cambiar aquí el archivo por la configuración de la empresa; la finca podrá entonces enseñar ganancia en T-1 |
| VCJ-12 | Al contabilizar ventas y cobros, se quita la partida manual de A: dejarla duplicaría los ingresos |
| VCJ-9 | Cambia lo que se dice de la factura electrónica en el comercio |
| SOP-1b y SOP-1c | Limitan más a soporte. No afectan: solo da de alta |
| Cables y pantes (bloque 2) | Otra cuenta más adelante, con la misma base de trabajo |

**Se aplaza sin riesgo para las cifras:** calendario agrícola según la época, cuarta empresa, archivos adjuntos, caja chica, activos fijos, conciliaciones bancarias, pago de impuestos en la finca y el comercio, demo en internet y simular el reloj.

### 16. Preguntas abiertas

| # | Para | Pregunta | Recomendación | ¿Frena? |
|---|---|---|---|---|
| D1 | Dueño | ¿La demo se enseña en una computadora suya o en un servidor en internet que el cliente pueda probar solo? | En su computadora. En internet haría falta otra revisión de seguridad y las barreras B1 a B3 no lo permiten | No: DEMO-1 a 5 son iguales |
| D2 | Dueño (ya anotada) | ¿La demo espera a PL-DIA-10, CXC-5d y CXC-6d E y F? | Programar DEMO ya; enseñar la finca y el comercio cuando se unan | No |
| D3 | Representante | ¿Se dice abiertamente que la factura electrónica y la contabilidad de ventas faltan? | Sí, con las frases del punto 11. Callarlo se descubre en la primera semana | No |
| D4 | Representante | El silo sin Ganadería está inactivo de fábrica. ¿La finca lo enseña? | Sí, como venta de forraje a un ganadero. Es lo primero que se recorta si estorba | No |
| D5 | Contador | ¿Finca como pequeño contribuyente que vende a coyotes con comprobante de control `pendiente_de_fel`; comercio y empresa A en general con opcional simplificado? ¿El INTECAP aplica a la finca? | Sí a los regímenes. Si el INTECAP no aplica, la cuota de noviembre baja | DEMO-2 y DEMO-4, solo esos datos |
| D6 | Contador | ¿La partida manual de ventas de A con IVA e ISR del mes está bien armada? | Sí; validar cuentas y nombres con la nomenclatura | DEMO-4 |
| D7 | Agrónomo | ¿Son creíbles 50 qq por manzana a Q175, 22 jornales por manzana, 90 cajas semanales de papaya en 3 manzanas, 18 t de silo por manzana y el tabaco trasplantado en noviembre en Zacapa? | Ajustar las tablas de `datos.ts`; la comprobación recalcula todo | DEMO-2, solo esos datos |
| D8 | Abogado laboral | ¿Seis días de ocho horas es la jornada correcta para los jornaleros agrícolas de la finca? | Sí; si no, cinco días y medio no sirve (el guion evita el sábado de medio día) y se pasa a cinco | DEMO-2, solo la cuadrilla |
