# Restos de Factura electrónica C17 (2026-12-31)

## Pendientes

- Cierre con motivo de la factura rechazada (permiso propio, constancia, otra persona).
- Caso 1 del contador: sustituir en otro mes una factura rechazada por la SAT fuera de plazo, con línea informativa en libro y conciliación; registrar la sustituta hecha por fuera; anular la venta rechazada con la mercadería devuelta sin enviar anulación. Hoy no tiene salida y detiene el apagado; tampoco la rechazada de una venta con nota o devolución viva.
- Caso 2: nota rechazada por la SAT sin sustituir (partida por regularizar, decisión con motivo). Mientras tanto la nota de crédito rechazada sigue rebajando el IVA y el contador lo corrige a mano.
- Segunda persona en la rebaja sin devolver (cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion).
- Avisar al declarar las notas en trámite y las rechazadas sin decidir, pidiendo motivo sin bloquear.
- La anulación por completar debe revisar la ficha del saldo y dejar escoger otra.
- Elegir desde la aplicación la próxima respuesta del simulador (solo empresa de práctica).
- Ofrecer la ficha con el NIT o CUI de la factura al pedir una nota, y llenar la venta nueva al anular y facturar otra vez.
- Bajos sin tocar: el reporte filtrado por usuario incluye anulaciones de otros, y «Facturas que pidió» no suma con «Documentos certificados».
- Esperan certificador real, documentos o especialista: devolución total de lo gravado tras una rebaja que ya usó IVA, cuentas «Devoluciones por regularizar» e «Intereses por mora», crédito fiscal de consumidor final fuera de plazo, anular en la SAT una nota ya emitida.
- Las pantallas nuevas no se han visto en el navegador.
- Coordinador: correr la suite completa al integrar y borrar las bases del prefijo t_fel17.

## De la revisión

- Hallazgo de la ronda: RESUELTO en su causa (visto leyendo, sin correr pruebas). `modulo.prueba.ts:64-70` ahora exige que la única variable del nivel cuenta sea `cuentas-por-cobrar.fel.aviso_de_anulacion_a`, con su razón: falla si otra variable toma ese nivel o si esta lo pierde. `configuracion.ts` sacó la variable de `TOPES_DE_INSTALACION` (línea 207) y corrigió el comentario (líneas 199-202). El efecto del ajuste también tiene prueba por la API en `cuentas-por-cobrar-reporte-de-facturas.api.prueba.ts:118-151`.
- Ejemplos del dictamen rehechos a mano; todos cuadran. Caso 1: Q1,120.00 = 1,000.00 + 120.00; mora 120 × 0.0005 × 20 = 1.20 y, rebajada 85 %, 0.18. Caso 2: Q336.00 = 300.00 + 36.00, y queda IVA de 84.00; Q56.00 = 50.00 + 6.00. Caso 3: 10,000 × 18 % × 20/365 = 98.63, que gravado es 88.06 + 10.57; en la mixta de Q312.00, el interés de Q31.20 se reparte en 11.20 (10.00 + 1.20) y 20.00, y todo gravado es 27.86 + 3.34.
- Interés en venta mixta: el código lo lleva todo como gravado sin preguntar la línea (`dominio/nota-de-venta.ts:97-101`), que es la salida provisional que admite el dictamen. Su prueba de dominio revisa la clase fiscal, pero no encontré una con los montos del ejemplo (Q31.20 = 27.86 + 3.34); conviene agregarla cuando se programe el reparto en dos líneas.
- Con `gravar`, el sistema impide la nota de débito y manda a factura aparte, pero en esa factura el servidor no exige que el interés vaya gravado. Está anotado en el plan.
- El descarte de una devolución guarda en la auditoría si la mercadería ya está en la bodega, pero el servidor lo acepta también con «sí». Es coherente con el dictamen, que pide solo avisar.
- Pendientes ya anotados en FEL-C17 como obligatorios antes del primer cliente que certifique de verdad; no impiden unir porque hoy solo hay simulador: sustituir una rechazada en otro mes y las demás salidas del caso 1, cierre con motivo, nota de crédito rechazada por la SAT que sigue rebajando el IVA (caso 2), segunda persona en la rebaja y aviso al declarar. No se debe activar un certificador real sin ellos.
- Hallazgo de la ronda, corregido (leído, sin correr pruebas): servidor/src/modulos/cuentas-por-cobrar/modulo.prueba.ts exige ahora que la única variable de nivel cuenta sea `cuentas-por-cobrar.fel.aviso_de_anulacion_a`. Falla si aparece otra variable de cuenta o si esa cambia de nivel. La variable salió de TOPES_DE_INSTALACION y el comentario de configuracion.ts ya lo explica.
- La prueba nueva de modulo.prueba.ts ya no comprueba que las demás variables solo usen «empresa» o «instalación»; solo comprueba que no usen «cuenta». Hoy no hay más niveles, así que no cambia nada.
- importar-dte-emitidos.prueba.ts declara el mapa `sustituidas`, pero ningún caso lo llena. El descarte de la rechazada ya sustituida solo lo cubre la prueba por la API (facturacion-fel-sustituir-rechazada).
- El interés de una venta mixta (todo gravado, sin elegir línea) y el ajuste `gravar` solo tienen pruebas de dominio. Ninguna prueba por la API confirma que el documento enviado al certificador y la línea del libro lleven el mismo tratamiento; en el código los dos usan `tratamientoDeLaNota` con el dato del interés.
- Los tres casos de uso de rechazos-fel no toman la venta antes de revisar. Dos toques a la vez en «Entendido» o «No la voy a repetir» pueden dejar dos entradas de auditoría; no se duplica ninguna factura ni nota.
- cliente usar-rechazos.ts y usar-descarte.ts: si otra persona ya atendió el rechazo, sale el error «vuelva a cargar la venta», pero la ficha no se relee sola y el botón sigue a la vista.
- cliente usar-notas-de-venta.ts: al perderse la respuesta de pedir una nota, si también falla la relectura, el error que se muestra es el de la relectura y no el original. La clave de idempotencia evita la nota doble.
- Sigue sin salida, anotado en FACTURA-ELECTRONICA.md como obligatorio antes del primer cliente que certifique de verdad: la factura rechazada por la SAT fuera de plazo, o con nota o devolución viva. Detiene el apagado del módulo y también el cierre de su conexión, salvo que otra conexión activa pueda sustituirla. No es una regresión de esta rama, salvo que ahora el cierre de la conexión también la cuenta, como pidió el representante.

## Dictamen del contador

### Dictamen: cuatro casos pendientes de factura electrónica (31/12/2026)

**Veredicto: correcto con ajustes obligatorios antes de facturar en operación real.** El simulador puede seguir igual.

**Regla que ordena los cuatro casos:**
- Lo que **sube** el IVA no espera documento: en bienes se debe desde la entrega.
- Lo que **baja** el IVA necesita un documento aceptado por la SAT.
- El sistema nunca cambia solo un mes ya declarado.

#### Resumen

| # | Decisión | ¿Impide cerrar el certificador o apagar el módulo? |
|---|---|---|
| 1 | La venta y su IVA se quedan en el mes de la entrega. La sustituta sale con fecha de hoy y **no suma IVA otra vez** | Sí, hasta sustituirla, anular la venta o hacer un «cierre con motivo» (nuevo) |
| 2 | La nota de crédito rechazada deja de rebajar el IVA. La de débito lo mantiene mientras siga el cobro | No. Solo avisa |
| 3 | El interés sigue el tratamiento de la venta. Si es mixta, se **reparte en proporción** | No aplica |
| 4 | Sí se puede descartar, con motivo. Efecto fiscal y contable: ninguno | No |

---

#### 1. Factura rechazada de un mes anterior, con el plazo de certificación vencido

**Lo que dice la norma**
- El DTE solo es válido si la SAT lo acepta (Res. SAT-DSI-1793-2026, art. 7) [1].
- Si el bien se entregó antes de la factura, el impuesto se paga en la fecha de la entrega real (Ley del IVA, art. 4 num. 1) [3].
- La declaración rectificada antes de la audiencia rebaja 50 % de los intereses y 85 % de la mora (Código Tributario, art. 106) [9].

**Ejemplo.** Venta entregada el 15 de diciembre: Q1,120.00 (base 1,000.00, IVA 120.00). La SAT la rechaza. Se sustituye el 20 de enero, con fecha de ese día. Enero tiene además otras ventas por Q5,600.00 (IVA 600.00).

| | Diciembre | Enero |
|---|---|---|
| IVA débito correcto | 120.00 | **600.00** |
| Lo que muestran los DTE de la SAT | 0.00 | 720.00 |
| Conciliación | Falta 120.00: factura rechazada | Sobra 120.00: «IVA ya declarado en 12/2026» |

- Declarar 720.00 en enero sería pagar dos veces los Q120.00.
- Si diciembre se declaró **sin** esa venta, se rectifica diciembre sumando Q120.00. Con 20 días de atraso, la mora es 120 × 0.0005 × 20 = Q1.20, que rebajada queda en Q0.18, más intereses.
- No hay segundo ingreso, cargo, recibo ni salida de inventario.

**Debe hacer el sistema**
1. **Permitir la sustituta en otro mes.** Hoy la frenan `SustitucionFueraDelMes`, `SustitucionEnOtroMes` y la restricción `documentos_periodo_es_el_mes_de_emision`.
2. **Dejar en diciembre el documento del Libro,** marcado «rechazada, sustituida por…», con serie, número, autorización y fecha de la nueva. En enero va una línea informativa **fuera de los totales**, que también sale en la conciliación.
3. **Aplicar la misma regla a la que rechazó el certificador** y se emite con fecha de hoy. Hoy queda en el Libro del mes de la factura: si el IVA ya se declaró en el mes de la entrega, se cuenta doble. Hace falta separar «mes del impuesto» de «fecha de emisión».
4. **Frenar y mandar al contador** en dos casos:
   - cambió el régimen de IVA entre los dos meses;
   - es un servicio que no se había cobrado, porque ahí el IVA puede nacer con la factura válida.

**Deja de impedir el cierre o el apagado cuando ocurre una de estas:**
- **a)** La sustituta está certificada y registrada, por este certificador, por otro o en el portal. Falta poder anotar la hecha fuera.
- **b)** La venta se anuló y volvió toda la mercadería. Hoy la anulación también está bloqueada para la rechazada por la SAT; hay que abrirla sin enviar anulación al certificador. Si el mes se declaró, se rectifica a la baja.
- **c)** **Cierre con motivo.** Pide permiso, motivo, constancia y otra persona. El IVA se queda declarado y la venta marcada para siempre «sin factura válida». Sirve también cuando ya hay una nota o devolución que impide sustituir.

Nunca se libera solo por el paso del tiempo. `CerrarConexion` hoy no cuenta estas facturas: debe contarlas, salvo que otra conexión activa pueda emitir la sustituta.

**Debe solo avisar**
- «El IVA es de diciembre: revise si lo declaró o rectifique.»
- «Entregue la nueva al cliente: la anterior no le sirve para crédito fiscal.»
- Al usar (c): «Cerrar aquí no quita la obligación de facturar». No emitir factura puede llevar a cierre temporal (Código Tributario, arts. 85 y 86) [9].

---

#### 2. Nota que la SAT rechaza después de certificada y no se sustituye

**Lo que dice la norma:** la regla del art. 7 alcanza a todo DTE, incluidas las notas [1]. Lo que sigue es mi conclusión, porque la resolución no regula este caso [2].

**Nota de crédito.** Devolución de 3 de 10 sacos: Q336.00 (base 300.00, IVA 36.00).

| | Con la nota | Rechazada y sin sustituir |
|---|---|---|
| IVA débito de la venta | 84.00 | **120.00** |
| Inventario (+210.00) | Se queda | Se queda |
| Saldo del cliente | Baja 336.00 | **No cambia:** la devolución sí ocurrió |

Partida: Debe *Devoluciones por regularizar* 336.00; Haber *Ventas* 300.00 e *IVA débito* 36.00. Es el mismo estado `por_regularizar` que ya existe para la devolución fuera de plazo. En una rebaja sin mercadería, la persona elige si mantiene el descuento o vuelve a cobrar.

**Nota de débito.** Cobro adicional de Q56.00 (base 50.00, IVA 6.00).

| Decisión | Efecto |
|---|---|
| El cobro sigue | Se mantienen el cargo y los Q6.00 de IVA. Queda «pendiente de documentar» |
| Se deja sin efecto | Se quitan el cargo, la base y el IVA. Lo cobrado queda a favor del cliente y el interés vuelve a «sin documentar» |

Nunca se quita el IVA y se deja el cobro.

**Debe hacer el sistema**
- Marcar la nota como rechazada y dejar de contarla en la rebaja del IVA. Si el mes está abierto, al anotar el rechazo; si está declarado, lo propone y una persona confirma en el mes original.
- Ofrecer «Emitir otra nota».
  - Crédito: la rebaja va en el mes de la nota **válida**. En el ejemplo, diciembre +36.00 y enero −36.00.
  - Débito: el IVA no cambia de mes. Pasados dos meses de la factura, se hace con factura nueva, como ya dice VCJ-15.
- Guardar la decisión con motivo y auditoría.

**Debe solo avisar**
- Que hay que rectificar, si aplica.
- Que hay notas rechazadas sin decidir, al declarar, al cerrar la conexión y al apagar. Es correcto que la migración 0009 no las cuente como impedimento.
- Antes de cerrar la conexión: la nota nueva podría tener que salir por el mismo certificador de la factura (regla de 2020, sin confirmar).
- Que el contador clasifique, al cierre del año, el saldo que quede por regularizar.

---

#### 3. Interés cobrado sobre una venta exenta

**Dictamen: hereda la exención.** Certeza **media**: no encontré criterio de la SAT.

| A favor de heredar | En contra |
|---|---|
| Los recargos financieros se suman al precio de la venta, **aunque se facturen aparte** (Ley del IVA, art. 11 num. 1) [4] | «Servicio» incluye lo remunerado con intereses (art. 2 num. 2) [6] |
| La nota de débito documenta recargos sobre lo ya facturado (art. 29 c) [7] | Las exenciones de intereses del art. 7 son para entidades supervisadas y títulos en bolsa [5] |

Para mí pesa más el art. 11: es la misma operación. Un **préstamo de dinero** aparte no hereda: va gravado.

**Ejemplo, venta exenta.** Q10,000.00 al 18 % anual, 20 días de mora: interés de Q98.63.

| | Base | IVA |
|---|---|---|
| Heredado (recomendado) | 98.63 exenta | 0.00 |
| Gravado (postura prudente) | 88.06 | 10.57 |

**Ejemplo, venta mixta.** Q112.00 gravados + Q200.00 exentos, interés de Q31.20:
- gravado 11.20 (base 10.00, IVA 1.20);
- exento 20.00.

**Error actual:** en una venta mixta la persona **elige una línea** y todo el interés toma ese tratamiento. Si elige la exenta, el IVA baja de Q1.20 a cero. Para el interés eso es incorrecto; para una rebaja de una línea concreta está bien.

**Debe hacer el sistema**
- Heredar clase fiscal y escenario si toda la venta es igual.
- Repartir en proporción si es mixta, sin preguntar la línea. Si aún no puede emitir dos líneas, tratarlo todo como gravado (base 27.86, IVA 3.34).
- Usar el mismo criterio en la nota de débito y en la factura aparte.
- Ofrecer un ajuste por empresa, auditado: `heredar` (predeterminado) o `gravar`. Con `gravar`, el interés de lo exento va en factura aparte, no en nota.

**Debe solo avisar**
- «Exento de IVA no quiere decir exento de ISR: el interés es ingreso.»
- La primera vez: «Confirme este criterio con su contador». Si los montos son importantes, conviene una consulta a la SAT.

En pequeño contribuyente no hay desglose y el interés suma a los ingresos.

---

#### 4. Nota rechazada por el certificador que el usuario no repite

**Dictamen: sí se descarta, con motivo.** Nunca llegó a ser DTE y, por diseño, no movió nada.

**Ejemplo.** Se pide devolver 3 de 10 (Q336.00) y el certificador la rechaza. Al descartarla:
- la factura sigue en Q1,120.00, con IVA 120.00;
- el cliente debe lo mismo;
- el inventario no cambia.

**Debe hacer el sistema**
- Ofrecer «No la voy a repetir» solo si el estado es `rechazada` confirmada. Nunca en `incierta` ni `en_revision`.
- Pedir motivo y guardar quién y cuándo. No hace falta otra persona, porque no mueve dinero ni impuesto (mi opinión).
- Sacarla de «Necesitan que usted haga algo», dejarla en el historial y no tocar Libro, IVA ni cartera.
- Liberar la venta: se puede anular, devolver o pedir otra nota. El interés vuelve a pendiente.
- Cerrar también las de `notas_de_venta` al anular la venta. Hoy solo se cierran las de devoluciones.

**Debe solo avisar, según el caso**
- **Devolución:** «¿La mercadería ya está en la bodega? Entonces no la descarte: corrija y repita la nota». Si se descarta, faltarían Q210.00 en inventario y el cliente seguiría debiendo Q336.00 de más.
- **Débito ya cobrado:** «Ese cobro necesita documento y paga IVA».
- **Rebaja prometida:** «El cliente seguirá debiendo el total».

No impide cerrar la conexión ni apagar el módulo.

---

#### Para `arquitecto-de-datos`
1. Mes del impuesto separado de la fecha de emisión, o los datos de la sustituta dentro del documento original.
2. Cierre con motivo de una factura rechazada: motivo, constancia, quién y quién autorizó.
3. Estado «rechazada por la SAT» y decisión tomada en las notas.
4. Motivo y autor del descarte. Hoy solo existe `atendida_en`.
5. Notas con más de una línea fiscal, para repartir el interés.

#### Preguntas para `representante-del-usuario`
1. ¿Se acepta el cierre con motivo (1c) con otra persona, y el dueño solo con las condiciones que ya existen? Recomiendo que sí.
2. ¿El ajuste del interés nace en `heredar`? Recomiendo que sí, con el aviso.
3. ¿Quién descarta una nota rechazada? Recomiendo quien puede pedirla.

**Orden sugerido:** 4 (corto), 3 (reparto), 1 y 2. El 1 y el 2 son obligatorios antes del primer cliente que certifique de verdad.

#### Qué pude leer y qué no

**Leí:**
- los cuatro documentos completos y mi dictamen anterior (FEL-3);
- partes del código: reglas de sustitución, `CerrarConexion`, migración 0009, preparación de notas y restricciones del Libro. No corrí pruebas;
- las leyes y la resolución, en **resúmenes de transcripciones de terceros**, no en el texto oficial.

**No pude leer:**
- el portal de la SAT (403), el boletín de PwC (403) ni el PDF de la Ley del IVA;
- las «Reglas y Validaciones» vigentes. El plazo de **cinco días** sigue sin confirmar;
- ninguna norma que diga cómo reemplazar un DTE rechazado: según Vesco, la resolución no lo regula [2];
- ningún criterio de la SAT sobre el IVA del interés por mora.

#### Fuentes
1. [Res. SAT-DSI-1793-2026, transcripción](https://financialgroupgt.wixsite.com/empaguate/post/resoluci%C3%B3n-de-superintendencia-n%C3%BAmero-sat-dsi-1793-2026-el-superintendente-de-administraci%C3%B3n-tributa), arts. 3, 6 y 7
2. [Vesco, análisis de la resolución](https://vescco.tax/blog/nueva-resolucion-fel-sat-2026-9-puntos-que-pueden-costarle-el-credito-fiscal/)
3. [Ley del IVA, art. 4](https://notarioguatemala.com/leyes/ley-del-iva/articulo-4/)
4. [Art. 11](https://notarioguatemala.com/leyes/ley-del-iva/articulo-11/) y [art. 12](https://notarioguatemala.com/leyes/ley-del-iva/articulo-12/), que repite la regla para servicios
5. [Art. 7](https://notarioguatemala.com/leyes/ley-del-iva/articulo-7/)
6. [Art. 2](https://notarioguatemala.com/leyes/ley-del-iva/articulo-2/)
7. [Art. 29](https://notarioguatemala.com/leyes/ley-del-iva/articulo-29/)
8. [Art. 17](https://www.jurista.com.gt/laws/ley-iva/articulo-17) (dos meses para registrar las notas) y [art. 40](https://notarioguatemala.com/leyes/ley-del-iva/articulo-40/) (declaración en el mes siguiente)
9. [Código Tributario, arts. 85, 86, 92 y 106](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91))

## Respuesta del representante del usuario (2026-12-31)

### Decisiones del representante: restos de Factura electrónica (31/12/2026)

Todo queda **decidido** y nada se escala. Me baso en leer documentos y código; no corrí pruebas. Los nombres de ajustes y permisos nuevos son propuestos.

#### 1. Correo de una anulación

**Decisión: sí les llega también a los de acceso total que no entran a esa empresa.** Se queda como está: solo usuarios activos y nunca a quien la pidió.
- **Ajuste nuevo:** `cuentas-por-cobrar.fel.aviso_de_anulacion_a`, con `toda_la_cuenta` (predeterminado) o `solo_la_empresa`. Va a nivel cuenta y auditado, para que nadie lo calle desde la empresa sin dejar rastro.
- **Con `solo_la_empresa`:** si no queda nadie a quien escribirle, va a todos los de acceso total.
- **Texto:** agregar «Si no entra a esta empresa, pida acceso para ver el reporte». El correo sigue sin datos del cliente.
- **Aviso dentro de la aplicación:** sigue solo para quien entra a la empresa.
- **Por qué:** es un control contra anulaciones indebidas, y muchos dueños no entran a diario. Si se callara por no estar en la empresa, fallaría justo cuando hace falta. El aviso de credencial ya funciona así.

#### 2. Cómo se descarta

| Caso | Botón | Quién | ¿Motivo? |
|---|---|---|---|
| Aviso de anulaciones de días anteriores | «Entendido» | Cada quien, para sí | No |
| Anulación rechazada | «Entendido» | `ventas.anular` | No |
| Nota rechazada por el certificador | «No la voy a repetir» | Quien puede pedirla: `notas-de-venta.crear`, o `ventas.devolver` si es de una devolución | Sí |
| Factura rechazada | Ninguno: se corrige, se sustituye, se anula o se cierra con motivo (punto 3a) | — | — |

- **Aviso de días anteriores:** se sigue recordando por aparato. Dura 7 días y el riesgo es bajo.
- **Anulación rechazada:** cambia lo hecho en C16. Vuelve a «Necesitan que usted haga algo» hasta que alguien marque «Entendido» o la pida otra vez. Texto: «La venta sigue vigente y su IVA se debe». Si pasa callada, alguien puede creer que la venta ya no existe. Se guarda quién y cuándo, y vale para todos.
- **Nota rechazada:**
  - Solo en estado `rechazada`; nunca `incierta` ni `en_revision`.
  - Sin segunda persona, porque no mueve dinero ni impuesto. Queda auditada y en el historial.
  - Libera la venta, y después se puede pedir otra nota.
  - Si es de una devolución, hay que responder «¿La mercadería ya está en la bodega?». Si dice que sí, se le advierte que lo correcto es repetir la nota; puede seguir y la respuesta queda guardada.
  - Los avisos de débito ya cobrado y de rebaja prometida van como los puso el contador.
- **Al anular la venta:** se cierran también las rechazadas de `notas_de_venta`.
- **Fijo, sin ajuste:** el motivo y que soporte no descarta. Son el rastro del control.

#### 3. Otras dudas

**a) Cierre con motivo de una factura rechazada: sí.**
- Pide permiso propio (`cuentas-por-cobrar.ventas.cerrar-sin-factura`), motivo, constancia y otra persona. El dueño puede solo, con las condiciones de CXC-DG §8.
- El IVA no se quita, la venta queda marcada «sin factura válida» y se avisa que la obligación de facturar sigue. Nunca se cierra por el paso del tiempo.
- Por qué: es lo que recomienda el contador y extiende la respuesta del dueño del 23/12/2026 («si es el dueño puede hacerlo sin problema»).

**b) Interés sobre venta exenta: `heredar` por omisión.**
- Ajuste por empresa, auditado: `heredar` o `gravar`. La primera vez avisa «Confirme este criterio con su contador».
- En venta mixta se reparte en proporción, sin preguntar la línea. Mientras no salgan dos líneas, todo va como gravado.

**c) ¿La rebaja sin devolver pide otra persona? Sí, por omisión.**
- Ajuste por empresa, auditado: `cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion`, en `0` (siempre). Suma las rebajas de la misma venta y sigue las mismas excepciones que la devolución.
- La nota de débito no la pide.
- Por qué: perdona deuda igual que una devolución, que ya nace en `0`. Sin esto, la rebaja sería el atajo.

**d) Nota rechazada por la SAT y sin sustituir.**
- La persona escoge con motivo, sin opción premarcada, y con el permiso de pedir esa nota.
- Mantener el descuento o el cobro no pide otra persona. Dejar sin efecto una nota de débito sí, porque quita una deuda; rige el umbral de (c).
- Lo de un mes declarado solo se propone; una persona confirma.

**e) Avisos antes de declarar.** Incluir las notas en trámite y las rechazadas por la SAT sin decidir. No bloquean; declarar así pide motivo, como ya pasa con las anulaciones en trámite.

**f) Venta que rechazó el certificador después de volver al portal.** Se puede corregir y emitir por la conexión `solo_consulta`, solo si ya se había enviado por ella. La ventana de «Volver al portal» lo dice. Con la conexión cerrada, el mensaje manda a anular o a activar una conexión.

**g) Cerrar la conexión.** Cuenta las facturas rechazadas sin resolver, salvo que otra conexión activa pueda sustituirlas. Las notas rechazadas solo avisan.

**h) Rechazada ya sustituida que llega después en un archivo de la SAT.** Entra descartada con razón propia, «Sustituida», nunca como pendiente. Así no se registra un segundo ingreso.

**i) Anulación por completar.** Pasa por la misma revisión de la ficha del saldo. Si la ficha es genérica, pide escoger otra ahí mismo, sin dejarla trabada.

**j) Elegir la próxima respuesta del simulador: sí.** Solo en la empresa de práctica con el simulador y con `facturacion-fel.conexiones.probar`. Sirve para la demo y para capacitar.

**k) Venta a NIT o CUI sin ficha de cliente.** Al pedir la nota o devolver, se ofrece usar o crear la ficha con el NIT o CUI y el nombre de la factura. No se crea sola.

**l) Anular y facturar de nuevo.** La venta nueva viene llena con lo que el cliente se lleva, para revisar antes de emitir. Evita digitar dos veces.

**m) Se quedan como están:**
- el reporte no se ofrece con Factura electrónica apagada (regla de módulos; se ve al encenderla);
- ningún rol recibe solo los permisos nuevos;
- el saldo por regularizar se aplica a una compra facturada solo con documento de cruce.

**Orden**
1. Punto 2, (j) y (b).
2. (c), (e), (f), (g), (h) e (i).
3. (a) y (d), con los casos 1 y 2 del dictamen.
4. (k) y (l), comodidades que no frenan nada.

Los grupos 1 a 3 son obligatorios antes del primer cliente que certifique de verdad. Nada cambia registros ya hechos ni a las empresas sin certificador.

**No lo decido yo:**
- `contador-guatemala`: la devolución de todo lo gravado cuando una rebaja ya gastó parte del IVA, y las cuentas de «Devoluciones por regularizar» e «Intereses por mora».
- `abogado` y contador: la respuesta 2 del 28/12/2026 (consumidor final fuera de plazo).
- `seguridad`: si el aviso de fin del alta y de recuperación debe llegar a usuarios desactivados. No cambiarlo antes.
- Anular en la SAT una nota ya emitida: esperar los manuales del certificador real.

#### Texto para pegar en `docs/modulos/planes-2026-12-28/FACTURA-ELECTRONICA.md`

> **Respuesta del representante del usuario (2026-12-31): restos de C11 a C16.** El dueño puede cambiarla. Lo configurable es valor predeterminado.
>
> 1. **Correo de anulación:** a todos los usuarios activos con acceso total de la cuenta, entren o no a la empresa, menos a quien la pidió. Ajuste de cuenta, auditado, `cuentas-por-cobrar.fel.aviso_de_anulacion_a`: `toda_la_cuenta` o `solo_la_empresa` (si no queda nadie, va a todos).
> 2. **Descartar:** el aviso de días anteriores, «Entendido» de cada quien, por aparato. La anulación rechazada vuelve a pedir atención hasta «Entendido» (`ventas.anular`, sin motivo) o hasta pedirla otra vez; cambia lo de C16. La nota rechazada por el certificador, «No la voy a repetir», con motivo, por quien puede pedirla, sin segunda persona; nunca `incierta` ni `en_revision`; en devoluciones pregunta si la mercadería ya está en la bodega. La factura rechazada no se descarta. Anular la venta cierra también las rechazadas de `notas_de_venta`. Soporte no descarta.
> 3. **Cierre con motivo de una factura rechazada:** permiso propio, motivo, constancia y otra persona, o el dueño con las condiciones de CXC-DG §8. El IVA no se quita y la venta queda «sin factura válida».
> 4. **Interés sobre lo exento:** por empresa, auditado, `heredar` (predeterminado) o `gravar`, con aviso de confirmarlo con el contador. En venta mixta se reparte en proporción; mientras no salgan dos líneas, todo gravado.
> 5. **Rebaja sin devolver:** pide otra persona desde `cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion` (por empresa, auditado, 0 = siempre), sumando las de la venta y con las excepciones de la devolución. La nota de débito no.
> 6. **Nota rechazada por la SAT sin sustituir:** la persona decide con motivo; dejar sin efecto una nota de débito sigue el umbral del punto 5. En un mes declarado solo se propone. Las notas en trámite y las rechazadas sin decidir se avisan al declarar, que pide motivo y no se bloquea.
> 7. **Conexiones:** lo que el certificador rechazó se corrige también por la conexión `solo_consulta` por la que ya se envió. Cerrar una conexión cuenta las facturas rechazadas sin resolver, salvo que otra activa pueda sustituirlas; las notas solo avisan.
> 8. **Bandeja de la SAT:** la rechazada ya sustituida que llegue después entra descartada como «Sustituida». La anulación por completar revisa la ficha del saldo y deja escoger otra.
> 9. **Simulador:** se elige la próxima respuesta desde la aplicación, solo en la empresa de práctica, con `facturacion-fel.conexiones.probar`.
> 10. **Después, sin frenar:** ofrecer la ficha con el NIT o CUI de la factura al pedir una nota, y llenar la venta nueva al anular y facturar otra vez.
>
> Los puntos 1 a 9 son obligatorios antes del primer cliente que certifique de verdad. No cambian lo ya registrado ni a las empresas sin certificador.
