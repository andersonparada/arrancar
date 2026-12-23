# Ampliación: precio de las labores por hora, día o destajo (puntos 7 a 11)

Se suma al dictamen anterior y **corrige tres cosas de él**. El veredicto sigue: **correcto con ajustes**, pero el requisito del dueño agrega una pieza que hoy no existe: un **catálogo de precios por labor**.

**[P]** práctica, sin fuente. **[F]** fuente leída. **[C]** código. **[O]** opinión.

## Correcciones a mi dictamen anterior

| Dije | Queda así |
|---|---|
| «No use horas en el campo salvo para horas extra» (§2) | **Retirado.** Cada labor puede ser por hora, día o destajo |
| «Partir el día nunca cambia el pago» (§2) | Vale solo si todas las labores son por día con el jornal de la persona. Si una va por hora, por destajo o con precio propio por día, la parte **sí** cambia el pago |
| «Una novedad de día por persona» (§8, n.º 4) | Una por persona **y precio**, sin pasar de un día entre todas. Si dos labores tienen distinto precio por día, se parte solo en medios: Planilla no acepta cuartos |

## Lo que hoy impide pagar por hora [C]

1. **Ocho horas ordinarias se rechazan.** `validarHoras` suma lo anotado a la jornada de 8 y corta en 12: en jornada diurna solo caben **4 horas**. La clase `horas` está pensada para horas extra.
2. **Quien solo tiene horas queda con cero días laborados.** `diasLaboradosDeJornalero` cuenta `dias` y `unidades`, no `horas`. Afecta el séptimo, la bonificación y la revisión del mínimo.
3. Falta una regla para que **jornal y horas ordinarias del mismo día no se paguen dos veces**. Lo que pase de la jornada es hora extra, y lo decide el sistema, no el caporal.

---

## 7. Cómo se fija el precio

**Quién y cuándo**
- [P] Lo fija el dueño o el administrador, mirando lo que pagan los vecinos. El caporal lo **anuncia**, no lo decide.
- [F] Un pacto bananero dice que nadie de supervisión puede cambiar los precios pactados (art. 46, [Bananera Guatemalteca Independiente](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-suscrito-entre-la-compa-a-bananera-guatemalteca-independiente-sociedad-an-nima-y-el-sindicato-de-trabajadores-de-la-empresa-taylor-presa-y-compa-a-limitada-2013-2016/)).
- [F] Otro obliga a informar **antes de asignar el trabajo** si se paga por hora, pieza, tarea o destajo (art. 24, [Frutera del Motagua, 2011](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-de-condiciones-de-trabajo-celebrado-entre-la-empresa-frutera-del-motagua-sociedad-anonima-y-el-sindicato-de-trabajadores-bananeros-de-izabal-sitrabi-2011-2014/)). Coincide con lo que pide el dueño.

**Cada cuánto cambia** [P]
- Por día y por hora: una vez al año, con el salario mínimo.
- Destajo de cosecha: varias veces por temporada, a veces por semana. Sube cuando falta gente o queda poco fruto.
- Limpias y otras tareas: según cómo esté el terreno.

**De qué depende**

| Factor | ¿Varía? | Ejemplo |
|---|---|---|
| Labor | Siempre | |
| **Dificultad o variante** | Mucho | [F] Frutera del Motagua (art. 32): fertilizar 1 saco por acre, Q13.65; 4 sacos, Q28.56 |
| Temporada o fecha | Mucho en cosecha | [P] Primer corte, pleno y repela |
| Siembra o lote | A veces | [P] Pendiente, monte alto, lejanía |
| Finca | A veces | [P] Otra zona, otro mercado de mano de obra |
| **Persona** | Por día y hora, sí. En destajo, casi nunca | [P] El tractorista gana otro jornal; la caja vale igual para todos |

**Recomendación [O]: un «Precios de labores» en Planilla**, con:
- labor y variante opcional («Abonada, 2 sacos»);
- forma: día, hora o destajo, con su unidad;
- precio con 4 decimales ([F] hay tarifas de Q0.4407 por racimo);
- **vigente desde**;
- finca, siembra o lote, solo si es distinto.

Gana lo más específico: lote, siembra, finca y, al final, el general. La mayoría solo llenará el general.
- **Por día y por hora:** por omisión «el jornal de cada persona»; precio propio solo si la labor paga distinto.
- **Destajo:** el precio de la labor, igual para todos.

**Choques [C]**
- El precio está en el concepto de Planilla o en la condición de la persona, no en la labor.
- `conceptos.valor` no tiene vigencia. Si el precio cambia el jueves, al recalcular el borrador también cambian lunes a miércoles. Debe regir **el precio de la fecha trabajada**.
- `tipos_de_labor` de Cultivos no tiene forma de pago ni unidad. El precio debe ir en Planilla, para que sirva a todo rubro.

---

## 8. Unidades usuales

| Labor | Unidad | Origen |
|---|---|---|
| Corte de café | Quintal, libra | [F] |
| Cosecha y empaque de banano | Caja | [F] Frutera del Motagua |
| Limpia en café | Cuerda: 3 por tarea en plantación adulta, 2 en áreas nuevas | [F] [Finca Los Ángeles, 2014](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/convenio-colectivo-de-condiciones-de-trabajo-celebrado-entre-la-coalicion-de-trabajadores-de-la-entidad-compa-a-agropecuaria-los-angeles-sociedad-anonima-y-la-entidad-compa-a-agropecuaria-los-angeles-sociedad-anonima), art. 18 |
| Siembra de árboles de sombra | Pilón: 40 por tarea | [F] La misma |
| Zanjas y canales | m² o m³ | [F] Frutera del Motagua |
| Corte de papaya, tomate, chile | Caja o canasta | [P] |
| Tabaco: corte y ensarte | Surco, vara, sarta o cuje | [P] El nombre cambia por zona |
| Milpa: limpia, abonada, dobla, tapisca | Tarea de terreno, cuerda, surco, quintal, red | [P] |
| Trasplante, ahoyado, tutorado | Planta, hoyo, surco | [P] |
| Vivero | Bolsa, bandeja | [P] |
| Fumigación | Bomba, tonel | [P] |
| Cercas | Poste, metro | [P] |
| Riego, tractor | Hora o turno | [P] |

- **La cuerda y la tarea no miden lo mismo en todas partes.** [F] En Finca Los Ángeles la cuerda es de 25 × 25 varas (art. 12); en otras zonas es otra [P]. Cada empresa escribe la medida de la suya.
- Aceptar decimales. El catálogo de unidades debe ser editable.

---

## 9. Dos formas de pago y labor sin precio

**Sí, es común.** [P] Una limpia va por tarea normalmente y por día si el monte está muy cerrado. En el mismo corte hay cortadores por caja y acarreadores por día.
- [F] En Finca Los Ángeles los trabajos se hacen «por día o por tarea como lo disponga la administración» (art. 10).

**Para la pantalla**
- La tarjeta de labor muestra su forma habitual: **«Corte · por caja»**.
- Si la oficina configuró dos, el caporal elige con un toque entre **esas**. No inventa formas.
- Si en el mismo corte hay unos por caja y otros por día, son **dos tarjetas**. Es más claro que cambiar persona por persona.
- El caso «tarea que vale el jornal» se configura «por día», con la medida como dato opcional.

**Si falta el precio**
- [P] El caporal anota el trabajo y pregunta después. El trabajo ya se hizo.
- [O] Que **se pueda guardar** y quede **«precio pendiente»**, nunca en Q0.00. Si se rechaza, vuelve al cuaderno.
- Avisar a la oficina ese mismo día con una lista: «Corte de papaya, por caja: 12 personas, 180 cajas, sin precio».
- **No calcular ni aprobar** la planilla con precios pendientes. [C] Hoy el cálculo falla con `ValorDeConceptoFaltante` hasta ese momento, tarde y con un código de concepto.
- Para cumplir «configurar antes»: las labores con precio salen primero, y las que no lo tienen se marcan al elegirlas.

---

## 10. Destajo: ¿se reconoce además el día o un mínimo?

**Práctica** [P]: normalmente **no** se paga el día además del destajo. Muchas fincas pagan solo lo producido, aunque no llegue al mínimo. Es común, no es correcto.

**Norma** [F]
- El salario no puede ser menor que el mínimo (CT art. 91). Al fijar el mínimo deben tomarse medidas para que no salga perjudicado quien gana por pieza, tarea o destajo (art. 103) ([Código de Trabajo](https://www.pronet.net.gt/bases/leyes/libro12/cdtd2-1.html)).
- Mínimo agrícola 2026: Q124.64 diarios en el departamento de Guatemala y Q119.21 en el resto ([resumen del acuerdo](https://caeasesorias.com/queda-oficializado-el-salario-minimo-2026/), fuente secundaria). El de 2027 hay que cargarlo cuando se publique.

**Cómo lo resuelven las empresas** [F]
- Bananera Guatemalteca Independiente, en una clase de trabajadores, compara el destajo **de la semana** con la jornada ordinaria y paga la diferencia (art. 20).
- Frutera del Motagua completa el mínimo cuando la causa no es del trabajador (art. 29).

**Recomendación [O]**
- No sumar el jornal al destajo. **Comparar y completar**: una línea «Complemento al mínimo» que la oficina ve y acepta.
- [C] Hoy el sistema solo **avisa** y pide motivo al aprobar.
- Si se compara por día, por semana o por período, y si el complemento es obligatorio: lo define `abogado-laboral-guatemala`.
- El caporal no ve ni decide nada de esto.
- [C] Una persona a destajo que vino medio día cuenta como **un día entero** laborado. Eso puede dar un falso «bajo el mínimo» y un séptimo de más. Permitir marcar «medio día» sin que pague jornal.

---

## 11. ¿Debe ver los precios el caporal?

| Dato | ¿Lo ve? | Por qué |
|---|---|---|
| Forma y unidad («por caja») | **Siempre** | Sin eso no sabe qué anotar |
| Precio del destajo | **Sí, con permiso propio** | [P] Él se lo dice a la gente antes de empezar; si no lo ve, lo dice de memoria y vienen los reclamos |
| Jornal o sueldo de cada persona | **No** | Dato personal, y no lo necesita |
| Total del día por persona o por labor | **No**, por omisión | No es su trabajo |
| Cambiar un precio | **Nunca en el campo** | Control interno |

- Hace falta un permiso separado, por ejemplo «ver precios de labores». [C] El de hoy, `planilla.montos.ver`, abre también los salarios.
- [O] Sugerirlo encendido para el caporal. **Ninguna pantalla de campo lleva casilla de precio, ni siquiera opcional.** [C] Hoy «Registrar labor» muestra «Tarifa del jornal» en «Más datos» a quien tiene permiso: no debe pasar a la pantalla nueva.
- Todo cambio de precio queda en la auditoría.

---

## Efecto en la meta y casos de prueba

La meta de **3 minutos se mantiene**: el precio no agrega toques. Escribir horas cuesta como una cantidad, unos 5 s por persona; conviene «Mismas horas a todos».

Casos que se suman:
1. Labor por hora de 8 horas: se acepta, cuenta un día y no paga recargo.
2. 4 horas de riego por hora y medio día de limpia: no se paga doble.
3. 10 horas: 8 ordinarias y 2 extra, separadas por el sistema.
4. El precio del corte cambia el jueves: lunes a miércoles no se mueven.
5. Precio general y otro para un lote: gana el del lote.
6. Mismo corte, unos por caja y otros por día.
7. Labor sin precio: se guarda, la oficina la ve y la planilla no se aprueba.
8. Destajo bajo el mínimo: sale el complemento.
9. Caporal sin permiso: no recibe precios **ni en la respuesta del servidor**.

## Preguntas

**Al dueño** (una más): **¿El precio de una misma labor es igual en toda la finca, o cambia por siembra, lote o momento de la cosecha?** Recomiendo permitir las dos: precio general y excepciones opcionales.

**Al `representante-del-usuario`:** ¿guardar una labor sin precio, como pendiente? Recomiendo **sí**. El dueño dijo que los precios se configuran antes; esto cubre el olvido sin perder el día.

**Al `abogado-laboral-guatemala`:** complemento al mínimo y su período, pago por hora ordinaria, y medio día a destajo.

## Límites

- Los convenios son de 2011 a 2014 y dos son de banano: sirven por la **forma** de fijar precios, no por los montos.
- Del pacto de Bananera Guatemalteca Independiente leí solo la primera parte; sus tablas de precios quedaron fuera.
- No encontré tarifas publicadas de tabaco, milpa ni papaya: esas unidades son [P] y hay que confirmarlas en la finca.

**Archivos** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`):
- `planilla/dominio/reglas-de-novedad.ts` (tope de horas)
- `planilla/dominio/calculo/dias.ts` (días laborados)
- `planilla/dominio/calculo/tarifas.ts` (de dónde sale el precio)
- `planilla/dominio/calculo/minimo.ts` (aviso del mínimo)
- `planilla/infraestructura/persistencia/conceptos.tablas.ts`
- `cultivos/infraestructura/persistencia/tipos-de-labor.tablas.ts`
