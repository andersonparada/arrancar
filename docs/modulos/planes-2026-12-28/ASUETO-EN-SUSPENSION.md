# SUSP-1: el asueto dentro de una suspensión y el primer día de la incapacidad

**Hecho (2026-12-28).** Ver «SUSP-1 hecho» en `../diseno-planilla.md`.

> **Respuesta del representante del usuario (2026-12-28):** el asueto dentro de una suspensión no se paga y se avisa, salvo
> el primer día de la incapacidad del IGSS; cada empresa puede extenderlo hasta el día 3
> (`planilla.suspension.asueto_hasta_el_dia`, predeterminado 1). Ese primer día se paga solo también a jornal, hora, destajo
> y mixto, una vez por racha, en línea propia, con el promedio de la semana anterior, el piso del mínimo configurado y su
> bonificación. No cambia planillas aprobadas. Falta confirmar los Acuerdos 410 y 468 y la maternidad.

## Casos raros anotados (sin corregir)

- El asueto pagado dentro de una racha cuenta como su primer día ya pagado, aunque se haya pagado como día 2 o 3
  (`asueto_hasta_el_dia` mayor que 1) sin que el día 1 tuviera línea (descanso o sin con qué calcularlo): un comienzo
  anotado tarde tampoco se paga y no se avisa.

## Decisiones del representante

1. **Asueto en los días 2 y 3 de espera: no se paga por omisión, y se avisa** («Asueto del 8-dic dentro de una
   suspensión: no se paga»). No pide motivo ni bloquea; no suma a la bonificación ni acredita al séptimo. El ajuste
   `planilla.suspension.asueto_hasta_el_dia` (empresa e instalación, auditado, 1 a 3, predeterminado 1) dice hasta qué día
   de la incapacidad del IGSS se paga. Es la recomendación del abogado, sin norma expresa: por eso es ajuste.
2. **Primer día a jornal, hora, destajo y mixto: se paga solo, con aviso informativo**, con la misma regla que ya rige a
   sueldo fijo (`diseno-planilla.md`: lo paga el patrono). Monto como el asueto (promedio diario de la semana anterior o
   el diario de su condición, con el piso de `planilla.minimo.complemento`; usar el promedio es analogía con el art. 129)
   más una bonificación diaria. Línea «Primer día de incapacidad (a cargo del patrono)», afecta al IGSS; para el séptimo,
   como permiso con goce. Sin con qué calcularlo se avisa para ponerlo a mano. Una vez por racha; un solo pago si es
   asueto; nada si ese día ya tiene trabajo o permiso pagado; no aplica sin cobertura del IGSS. Las planillas aprobadas no
   cambian. El promedio de prestaciones y las vacaciones dejan de contarlo como suspendido solo cuando se pagó.

Nada se escala al dueño.

## Dictamen del abogado laboral (28-12-2026)

**Veredicto: correcto si el día 8 cayó fuera de la suspensión; incorrecto si cayó dentro.** QA-10 no dice qué fechas cubrió la suspensión: hay que verlas en la novedad.

| Día 8 de diciembre | Asueto Q128.00 | Bonificación Q8.33 | Certeza |
|---|---|---|---|
| Fuera de la suspensión (relación vigente) | Sí se paga | Sí, por ser día pagado (D22-2) | Alta / media |
| Dentro, del 2.º día en adelante | No | No | Media-alta |
| Es el primer día de una incapacidad por enfermedad | Un solo salario del día, a cargo del patrono; nunca primer día más asueto | Una sola vez | Media |
| Dentro, sin cobertura del IGSS | No aparte: rige el medio salario por antigüedad (art. 67) | No | Media (opinión) |

**Cómo decide el sistema (leído; no corrí nada).** `dominio/calculo/asuetos.ts` (26-31 y 52-71) paga todo asueto dentro de la relación si la condición lo paga aparte; nunca mira la suspensión. Luego suma ese día a los pagados y `bonificacion.ts` le pone Q250 ÷ 30.
**¿Fue decisión?** No la encontré; parece una omisión. D22-6 paga el asueto «con relación vigente» sin tratar este cruce. D22-2 niega la bonificación en días con subsidio, y hoy el asueto la hace entrar.

**Fuentes.** *Código de Trabajo*, en [WIPO Lex](https://www.wipo.int/wipolex/en/text/493787) (copia, no el Diario de Centro América; la leí en extractos automáticos): art. 66 b, la enfermedad con incapacidad suspende el contrato; art. 67, con IGSS el patrono «debe pagar únicamente las cuotas que ordenen los reglamentos»; art. 127, asueto con goce de salario; art. 129, promedio de la semana anterior. *No leído en texto oficial:* los Acuerdos 410 y 468 (PDF ilegible) y el Decreto 78-89. Que el patrono paga el primer día y el IGSS desde el 4.º (2.º en accidente) sale de [Prensa Libre](https://www.prensalibre.com/economia/pago-del-igss-por-suspension-monto-maximo-duracion-y-en-casos-de-enfermedad-accidente-o-maternidad/), que cita el art. 30 del 468. No hallé norma ni criterio expreso sobre un asueto dentro de la suspensión: es interpretación mía del art. 67.

**Regla exacta para el sistema:**
1. Si una `suspension_igss` o `suspension_sin_cobertura_igss` cubre la fecha (de su inicio, tantos días como su cantidad), el asueto no se paga, no suma a la bonificación **ni acredita al séptimo** (`dias-acreditados.ts`, `asuetosDeLaSemana`, tiene el mismo hueco).
2. Mirar las novedades del período, las previas **y las ya tomadas por la ordinaria** (`yaPagado.novedades`); si no, la complementaria repetiría el error.
3. Excepción: si el asueto es el primer día de la incapacidad del IGSS, se paga ese día una sola vez, con su bonificación. No aplicar a maternidad sin confirmarlo.
4. Fuera de la suspensión, todo sigue igual, aunque haya suspensión en la misma semana. Lo que la empresa quiera pagar de más va como línea voluntaria.

**Hueco relacionado:** a jornal, `dias.ts` (81-82) solo paga lo laborado y los permisos con goce, así que no paga solo el primer día de la incapacidad, aunque §3.8 y §22 dicen que lo paga el patrono. Si la suspensión empezó el lunes 7, ese día es el que se debe, no el 8.

**Riesgos.** *Pagar dentro:* bajo ante el trabajador; el patrono gasta de más, cotiza un día suspendido y puede haber reparo o choque con el subsidio (certeza baja). *No pagar fuera:* alto: salario adeudado, reclamo y multa de la Inspección. *No pagar dentro:* bajo o medio, más discutible en los días 2 y 3, sin salario ni subsidio.

**Pregunta para el representante:** ¿asueto en los días 2 y 3 de espera? Recomiendo no pagarlo por omisión y mostrar el aviso «asueto dentro de una suspensión: no se paga». **Por confirmar:** art. 30 del 468 y art. 8 del 410 en texto oficial, y criterio escrito de la Inspección.

## Casos raros de la última revisión, anotados sin programar

- El asueto que une dos incapacidades cae en la semana siguiente y quedó sin anotar: con un comienzo anotado tarde se pagaría otro primer día.
- La ordinaria pagó el asueto como normal y la complementaria anota después una incapacidad que empezó antes: se paga el primer día y no se avisa
  que el asueto ya se pagó.
- El asueto puesto en Q0.00 a mano no cuenta como primer día ya pagado; sale con aviso de revisar.
