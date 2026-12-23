# Dictamen: «El día de la cuadrilla» frente al trabajo real de una finca

**Veredicto: correcto con ajustes.** La idea es la forma natural de anotar el día y la meta de 3 minutos es alcanzable. Antes de diseñarla hay que resolver cinco cosas:
1. Proponer también las **labores** del día anterior, no solo la gente.
2. Separar **lo que se paga** (una vez por persona y día) de **cómo se reparte el día** entre labores.
3. Distinguir la tarea que vale el jornal de la tarea que se paga por unidad.
4. Dar lugar al trabajo que no es de ninguna siembra; hoy no se puede registrar.
5. Dejar corregir sin anular a mano.

**Cómo leer las marcas**
- **[P]** práctica del oficio, sin fuente citable. Las cantidades son mi estimación y hay que confirmarlas con un caporal.
- **[F]** fuente consultada.
- **[C]** leído en el código o en el diseño.
- **[O]** mi opinión.

---

## 1. Cómo se anota hoy

| Qué | Práctica [P] |
|---|---|
| Dónde | Cuaderno o libreta. En fincas más ordenadas, una hoja semanal con nombres en filas y días en columnas: «1», «½» o «F», y la labor abreviada al lado |
| Cuándo | Pasa lista al empezar. Reparte la gente por frente. Mide o cuenta al terminar la tarea o al pesar. Completa el cuaderno al final de la jornada o en su casa. Muchos entregan a la oficina una vez por semana, antes del pago |
| Qué anota el caporal | Quién vino, en qué labor y lote, medio día si se fue, y cuánto hizo quien va por tarea (tareas, surcos, cajas, quintales) |
| Qué completa la oficina | Precio, total, anticipos, descuentos, IGSS, motivo formal de la falta, a qué cultivo se carga y la planilla de pago |
| Dónde se pierde información | En la labor y el lote. La asistencia casi siempre está bien, porque de ella depende el pago; el «dónde» se reconstruye de memoria el sábado |

- [F] El buscador devolvió extractos de tesis de la USAC que describen al caporal como quien mide las tareas, las encarga y revisa que se cumplan. También una que propone reporte diario y asistencia para probar que el trabajador pagado existe. **No pude abrir esos PDF ni confirmar de cuál es cada extracto**: úselos solo como indicio.
- [F] El patrono con 10 o más trabajadores permanentes lleva libro de salarios (CT art. 102). Lo vi solo en extractos ([leydeguatemala.com](http://leydeguatemala.com/codigo-de-trabajo/todo-patrono/4894/), que no respondió al abrirlo). Que lo confirme `abogado-laboral-guatemala`.

**Para la pantalla:** pide solo lo que el caporal ya sabe: quién, qué, dónde, cuánto del día y cuánta tarea. Lo demás lo pone el sistema o la oficina.

---

## 2. Labores por persona, partes del día y mezcla de pago

**Cuántas labores [P, estimación]**
- Lo común es **una** labor en todo el día.
- Es frecuente tener **dos**, una antes y otra después del almuerzo o al terminar la tarea.
- Tres o más es raro: regador, tractorista, bodeguero, gente de «mandados».
- Una cuadrilla de 30 suele tener de 3 a 6 frentes. Las 6 labores de la meta son un día cargado: buen caso de prueba, no el diario.

| Cultivo [P] | Cómo se parte el día |
|---|---|
| Tabaco | Corte de hoja en la mañana y ensarte en galera después: **dos labores casi fijas**, y el ensarte a menudo por unidad |
| Milpa | Un solo frente. Limpia y abonada por tarea de terreno; ensilado en días de «todos a lo mismo» |
| Papaya | Corte por la mañana, luego deshoje, limpia o empaque. El corte se cuenta por caja |
| Café | En cosecha, todo por peso, persona por persona. Fuera de cosecha, limpia y poda por tarea o cuerda |
| Hortalizas | El más partido: corte temprano, luego riego, tutorado o fumigación |

**La palabra «tarea» tiene dos sentidos. Es lo más importante de este punto.** [P]

| Caso | Qué se paga | Qué se guarda |
|---|---|---|
| A. Jornal | El día o medio día | 1 o ½ día |
| B. **Tarea que vale el jornal**: termina su medida y se va | **Un día**, aunque salga a las 11 | 1 día. La medida es dato opcional |
| C. **Por unidad** (caja, quintal, surco, tarea) | Cantidad × precio | Cantidad, **sin** jornal |
| D. Mixto: medio día de jornal y luego por unidad | ½ jornal + cantidad | Las dos cosas |

- [F] La ley admite pagar por unidad de tiempo o de obra: «por pieza, tarea, precio alzado o a destajo» ([CT art. 88](https://www.icnl.org/resources/library/codigo-del-trabajo)).
- [F] El corte de café se paga por quintal. En la mala cosecha de 2014 una persona cortaba 0.5 quintal al día, cuando antes llegaba a uno ([FEWS NET, enero 2014](https://fews.net/latin-america-and-caribbean/guatemala/food-security-outlook/january-2014)). Por eso las cantidades **aceptan decimales**.

**Hallazgos en el código [C]**
- **Riesgo de pagar doble.** En «Asistencia de la cuadrilla», tocar «Todas vinieron el día completo» y luego escribir unidades crea **dos** novedades: `dias` y `unidades` (`novedades-de-captura.ts`). A una persona mixta le paga el jornal **y** la tarea. A una de destajo puro, sin tarifa por día, le puede fallar el cálculo.
- **No hace falta marcar el día a quien va por unidad:** el cálculo ya cuenta un día laborado cuando hay unidades (`calculo/dias.ts`).

**Para la pantalla**
- Cada labor dice cómo se paga: **«Por día»** o **«Por unidad»**, propuesto según el tipo de labor y la última vez. El caso B va como «Por día».
- Si se toca a una persona en una segunda labor «por día», el día se parte solo en ½ y ½. Con tres queda ½ + ¼ + ¼; con cuatro, ¼ cada una. Un toque en la parte la cambia.
- **Partir el día nunca cambia el pago:** es un solo día para Planilla y varias partes para el costo.
- No use horas en el campo salvo para horas extra. En limpieza y vigilancia sí hacen falta.

---

## 3. Qué proponer y qué no pedir

**Proponer**
1. El **último día trabajado de esa cuadrilla**, no «ayer»: el lunes propone el sábado.
2. **Las labores de ese día con su siembra y su gente**, como tarjetas editables. Suele ser lo que más ahorra: muchas labores duran varios días.
3. Asistencia: todos presentes; se toca solo a quien faltó.
4. Las labores y siembras recientes como fichas. Si la siembra tiene un solo lote, no se pregunta.
5. La unidad de cada labor (caja, quintal, surco, tarea, cuerda).
6. «Misma cantidad a todos», para tareas iguales; luego se corrige a quien hizo más o menos.
7. Botones para todos: **«Medio día para todos»** (lluvia, sábado) y «Nadie trabajó».

**Cuidado [O]:** lo propuesto es un borrador con la leyenda «Propuesto según el sábado 19». Las **cantidades no se copian nunca**. Si todo queda copiado y nadie lo mira, el sistema fabrica datos falsos.

**No pedir en el campo**

| Dato | Quién lo pone |
|---|---|
| Tarifa, precio, total | Oficina. Mostrarlo solo con permiso de montos |
| Concepto de pago (hoy está en la pantalla del caporal [C]) | Configurado por labor |
| IGSS, DPI, NIT | Ficha del trabajador |
| Rubro o cuenta de costo | El tipo de labor |
| Área en m² (hoy en «Más datos» [C]) | Nadie en el campo. Si interesa, en manzanas, cuerdas o tareas |
| Motivo legal de la falta | La oficina. El caporal toca «Faltó» o «Pidió permiso» |
| Hora de entrada y salida, insumos, máquina | No aquí; insumos y máquina tienen su registro |

**Ajuste sobre las faltas [C]:** hoy se elige un solo motivo para todos los que faltan. Debe ir por persona y poder quedar «por clasificar». Llamar injustificada a una falta tiene efectos laborales: que lo vea el abogado.

---

## 4. Orden natural y trabajo sin siembra

**Labor y luego personas.** [P] El caporal piensa por frente: «estos ocho al corte, estos cinco a la limpia». Son unas 6 decisiones y 30 toques, en vez de 30 decisiones.

Orden recomendado:
1. ¿Quién faltó?
2. Tarjetas de labor: se ajustan las propuestas y se agregan las nuevas.
3. Al abrir una labor sale la lista de gente: **primero los que aún no tienen labor**; los demás abajo, con el nombre de su labor.
4. «Todos los que quedan», en un toque.
5. Un contador fijo: «26 de 28 con labor. Faltan: Juan, Pedro».
6. Revisar y guardar.

**La vista por persona** queda para corregir: tocar a Juan muestra su día completo. Para pesar café o contar cajas sirve la lista de nombres con cantidad, teclado numérico y «siguiente».

**Lista de nombres:** orden fijo, por nombre o como el cuaderno, y con apodo. Entre jornaleros hay muchos nombres repetidos [P].

**Quien no trabajó en una siembra**
- Es de todos los días: cercas, caminos, limpieza general, bodega, galera, ganado, guardianía.
- [C] **Hoy no cabe**: `labores.ciclo_id` es obligatorio. El diseño (§3.14) lo manda al destino de la condición del trabajador, pero no da dónde anotar **qué** hizo.
- Recomiendo un botón **«Trabajo general»** al lado de las siembras, con lista corta y editable, que pide solo la finca o localidad.
- El costo va a los gastos comunes de la localidad, o a Ganadería si es de ganado. La cuenta la define `contador-guatemala`, incluido el trabajo en la casa del dueño.
- **Se puede guardar sin labor.** Una persona presente sin labor no debe trabar el pago: queda «sin labor» y la oficina la completa.

**Otros casos comunes**
- **Gente con sueldo** (tractorista, el propio caporal): se le asigna labor para el costo, sin crearle día. [C] Hoy el sistema rechaza anotarle días, y está bien.
- **Persona prestada de otra cuadrilla:** «Agregar a alguien», con buscador. Si otro caporal ya la anotó, avisar: «Juan ya tiene ½ día con Pedro».
- **Persona nueva:** alta rápida sin salir de la pantalla.
- **Cuadrilla de contratista:** solo cuántas personas y qué cantidad, sin nombres.

---

## 5. Corregir, varios días y falta de señal

**Corregir**
- Es normal al día siguiente: «Pedro sí vino», «eran 14 cajas». [P]
- [C] Hoy lo registrado queda con candado en la pantalla de asistencia; hay que anularlo aparte.
- **Para la pantalla:** abrir el día, cambiar y guardar. El sistema anula y reemplaza por dentro y guarda quién cambió qué.
- El caporal puede corregir mientras ninguna planilla haya tomado ese día. Después, solo la oficina, con el mensaje «Ese día ya está en la planilla del 15 al 20».

**Varios días juntos**
- Va a pasar cada semana. Ponga una tira con los días del período (L M M J V S): lleno, a medias o vacío.
- «Guardar y seguir con el martes»: el martes propone lo del lunes.
- No permita un solo guardado para «toda la semana igual». Sería la vía rápida a datos inventados.
- [C] El envío de novedades tiene un tope de 200. Una semana de 30 personas son 180 días más las cantidades: hay que **guardar por día**.

**Sin señal (la decisión de trabajar solo con conexión se respeta)**
- El cuaderno sigue en el campo; se pasa al celular donde haya señal: casco de la finca, almuerzo, casa. Por eso hay que medir **pasar del cuaderno al celular**.
- La pantalla carga todo al abrir y solo necesita señal para guardar. Si el envío falla, **no borra nada**, dice «Todavía no se ha guardado» y ofrece «Reintentar».
- El reintento no debe duplicar. [C] Asistencia ya usa clave de envío; en Cultivos no encontré ninguna: hay que agregarla.
- Riesgo real: entra una llamada, el teléfono cierra la página y se pierden 30 personas. Recomiendo un **borrador en el servidor** que se guarda al terminar cada labor, mientras haya señal. No contradice la decisión.
- Una **hoja semanal para imprimir**, con los nombres en el mismo orden de la pantalla.
- La oficina debe poder anotar por el caporal, y debe quedar quién lo hizo.

---

## 6. ¿Son razonables los 3 minutos?

**Sí para una cuadrilla por día; no para 30 personas por unidad.** Son estimaciones mías, no mediciones: unos 2 s por toque buscando el nombre, 8 s por labor nueva, 5 s por cantidad.

| Escenario | Estimado | Meta que propongo |
|---|---|---|
| Igual al día anterior, 1 o 2 faltas | 30–60 s | 1 min |
| 30 personas, 6 labores, 8 cantidades, con propuesta | ≈ 2 min 30 s | **3 min** |
| Lo mismo desde cero | ≈ 3 min 10 s | 4 min |
| 30 personas con cantidad distinta cada una | ≈ 4 min 30 s | 5 min |
| Semana atrasada, 6 días | 10–15 min | 15 min |

[C] Hoy, el detalle de una labor pide unos **3 toques por persona** (agregar, abrir la lista, elegir), más la asistencia aparte. Con la idea nueva es **uno**, o ninguno si se repite.

**Casos de prueba**
1. Día repetido con 2 faltas.
2. Día cargado: 30 personas, 6 labores, 4 personas en dos labores, 8 por unidad, 3 en trabajo general y 1 con sueldo.
3. Tabaco: 20 en corte por la mañana; 12 pasan a ensarte por unidad y 8 a limpia.
4. Corte de café: 30 pesos distintos, con decimales.
5. Lluvia: medio día para todos y uno que se fue antes.
6. Lunes después de sábado, con 5 personas nuevas (medir aparte el alta).
7. Persona prestada que anotan dos caporales el mismo día.
8. Corregir ayer: una falta que no era y una cantidad mal.
9. Semana atrasada desde el cuaderno.
10. Se corta la señal al guardar y se reintenta: sin pérdidas ni duplicados.
11. 10 caporales guardando a la vez entre 5 y 6 de la tarde.
12. **Pago:** jornal, tarea que vale jornal, por unidad y mixto. El recibo debe dar exacto y el costo por labor sumar lo pagado.

**Cómo medir**
- Teléfono barato, pantalla chica, datos móviles y letra grande.
- Una persona que no hizo el sistema, copiando de una hoja escrita a mano.
- Desde que abre la pantalla hasta «Guardado». Cinco intentos: valen la mediana y el peor.
- **Un guardado rápido con un error no cuenta.** Comparar siempre contra la hoja.

---

## 7. Qué es del campo y qué sirve a todos

| Concepto general | Campo | Construcción | Limpieza | Carga |
|---|---|---|---|---|
| **Dónde** | Siembra y lote | Obra y nivel | Cliente o sede | Bodega, camión o viaje |
| **Labor** | Chapeo, corte, ensarte | Fundición, levantado | Vidrios, pisos | Carga, descarga, estiba |
| **Unidad** | Caja, quintal, surco, tarea, cuerda | m², metro lineal | Área o servicio | Bulto, tonelada, viaje |
| **Parte del día** | Medio o cuarto | Medio u horas | **Horas o turno** | Viaje u horas |
| **Trabajo general** | Cercas, caminos | Limpieza de obra | Bodega de insumos | Orden de bodega |

- La pantalla debe vivir en **Planilla**, con un «dónde» que cada módulo aporta. Si vive en Cultivos, no sirve a los demás.
- Sin Cultivos activo tiene que funcionar con «Trabajo general» y lugares propios.
- **Solo del campo:** siembra y lote, tarea de terreno, lluvia, medidas locales y corte ligado a cosecha.

---

## 8. Lo que choca con el código o el diseño (para `arquitecto-de-datos`)

| # | Hallazgo [C] | Corrección |
|---|---|---|
| 1 | `labores.ciclo_id` obligatorio | Registro del trabajo general fuera de `labores`, o ciclo opcional |
| 2 | Jornales solo en medios (tablas, dominio y pantalla) | Cuartos para el **reparto**; el pago sigue en medios |
| 3 | Check `labores_tarifa_de_jornales`: con jornales exige tarifa. §4.2 dice que con origen Planilla va sin tarifa | Cambiarlo en PL-11 o no dejará guardar |
| 4 | Planilla rechaza más de un día por persona y fecha, y menos de medio | **Una** novedad de día por persona, no una por labor |
| 5 | `dias` y `unidades` juntos pagan los dos | La forma de pago de la labor decide cuál se crea (§2) |
| 6 | Un solo concepto de unidades por pantalla | Uno por labor: caja y tarea no valen lo mismo |
| 7 | `trabajadores_de_labor` aún sin `trabajador_id` ni `unidades` | Previsto en §4.2; es requisito |
| 8 | Dos catálogos de personas | PL-JC va **antes**; la pantalla usa solo trabajadores de Planilla |
| 9 | «Jornada de la cuadrilla» (cuántos y luego repartir, §21.6) es otra captura del mismo día | Con nombres, usar esta pantalla. Dejar aquella para contratistas o cuando aún no hay nombres, y evitar que se sumen las dos |
| 10 | Las cajas pagadas y la cosecha se anotan por separado | Ofrecer el total como propuesta de cosecha, sin sumarlo solo: hay rechazo y merma |

---

## 9. Preguntas que solo el dueño puede contestar

1. **En la finca, cuando alguien termina la tarea temprano, ¿gana el jornal completo, o se le paga por cada tarea?** Recomiendo admitir las dos, elegidas por labor. Lo que él diga queda propuesto.
2. **¿Quién va a anotar: cada caporal en su celular, o alguien en la casa con el cuaderno? ¿Hay señal ahí?** Recomiendo diseñar para «al final del día, donde haya señal» y permitir ambas.
3. **¿Puede prestar una hoja real de una semana del cuaderno y a un caporal para una prueba de 20 minutos?** Vale más que todas mis estimaciones.

**Al `representante-del-usuario`** (con mi recomendación):
- Borrador en el servidor: sí.
- Guardar con gente «sin labor»: sí, con aviso.
- Corregir hasta que una planilla tome el día: sí.

**Al `abogado-laboral-guatemala`:** falta «por clasificar», qué se paga en medio día por lluvia, y el mínimo cuando se paga por unidad.

---

## Fuentes y límites

- **Leídas:** [CT art. 88, ICNL](https://www.icnl.org/resources/library/codigo-del-trabajo) y [FEWS NET, enero 2014](https://fews.net/latin-america-and-caribbean/guatemala/food-security-outlook/january-2014).
- **Solo en extractos del buscador:** CT art. 102 y las tesis de la USAC.
- **No encontré** fuente guatemalteca sobre cuántas labores hace una persona al día, ni jornales por labor en tabaco o papaya. Todo eso es [P].
- No corrí la aplicación ni medí tiempos; solo leí código y diseño.

**Archivos clave** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/`):
- `cliente/src/modulos/planilla/composables/novedades/novedades-de-captura.ts`
- `cliente/src/modulos/cultivos/componentes/labores/DetalleDeTrabajadores.vue`
- `servidor/src/modulos/planilla/dominio/reglas-de-novedad.ts`
- `servidor/src/modulos/planilla/dominio/calculo/dias.ts`
- `servidor/src/modulos/cultivos/infraestructura/persistencia/labores.tablas.ts`
- `docs/modulos/diseno-planilla.md` (§3.14, §4.2, §21.6, §21.8)
