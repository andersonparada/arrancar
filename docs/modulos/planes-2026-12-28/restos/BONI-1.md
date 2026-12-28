# Restos de BONI-1 (28-12-2026)

- Resuelto, precio por día mayor que el jornal: `precioDeLoPagado` copia lo pagado entre las horas de la parte anotada, no entre las editadas. Cuenta: Q150.00 ÷ 8 h = Q18.75; 8 × 18.75 × 1.5 = Q225.00. La prueba de API del 19-04-2026 daría Q192.00 sin el arreglo.
- Resuelto, medio asueto con día y unidades: `pagadoQueLlevaRecargo` aparta la mañana. Cuenta: Q328.00 − Q64.00 = Q264.00; ÷ 4 h = Q66.00; × 4 × 1.5 = Q396.00, más la mañana Q64.00 = Q460.00. Antes daba Q556.00. Hay prueba de dominio (26,400 y 13,200 centavos) y de API (Q396.00).
- Resuelto, ordinaria más complementaria: la corrección es lo que cuenta toda la fecha menos lo que ya contaron las aprobadas (común, asueto, séptimo y recargo). A mano: (a) 6 + 1 = 7; (b) 1 + 6 = 7; (c) 6 + 1 = 7. Las tres pruebas fallarían con el código anterior, que daba 7.17, 8 y 7.17.
- Resuelto, finiquito: `libresDe` limita lo libre a quienes tienen recibo en ese finiquito. La prueba de API deja libre el domingo 10-05-2026 de otra persona del grupo y aprueba el finiquito; sin el arreglo saldría `dias_comunes_en_descanso`.
- Quincena del ejemplo (1 al 15 de diciembre de 2026), rehecha a mano y conforme con las reglas del motor: 12 días × Q128.00 = Q1,536.00; asueto Q128.00; recargo 8 × 16 × 1.5 = Q192.00; séptimos Q106.67 (640 ÷ 6) y Q160.00 (960 ÷ 6); bonificación 14.83 días = Q123.61. Total Q2,246.28, igual al dictamen. Lo anterior también cuadra: Q2,158.61. Ninguna prueba cubre la quincena completa, solo la semana del asueto; convendría agregarla.
- Al integrar: la migración `0220_boni1_dias_en_descanso` choca en número con `0220_pl_20c2_relaciones_por_persona`, que ya está en union-c. Hay que regenerarla con el número siguiente, junto con su snapshot y el `_journal.json`.
- Caso raro: lo ya pagado de asueto se guarda por semana, no por fecha. Si una semana tiene un asueto pagado y después se agrega otro, la complementaria da por contada también la bonificación del segundo (hasta Q8.33 de menos por persona). `calcularAsuetos` ya tenía esa limitación.
- En ASUETO-TRABAJADO.md dos pendientes se contradicen: uno dice que en medio asueto con solo unidades el botón recarga todo lo producido, y otro que esas unidades sin parte del día no se marcan. Lo escrito a mano nunca lleva parte del día, así que el primero no ocurre desde el botón. Conviene dejar solo el segundo.
- Siguen anotados como pendientes, sin frenar: en una aprobada el aviso continúa aunque ya se haya pagado por complementaria y la diferencia no incluye el séptimo; y el abogado debe confirmar «Descansó otro día» y los artículos citados.
- Revisión hecha leyendo el código y con cuentas a mano; no se corrieron pruebas ni se pudo ejecutar `git diff`. Se leyeron los archivos de la rama directamente, sobre todo los de los cuatro hallazgos y sus dependencias; no se revisaron las pantallas.
- Revisión hecha solo leyendo el código, sin correr pruebas. Los cuatro hallazgos se corrigieron en su causa: (1) y (2) en `precioDeLoPagado` y `pagadoQueLlevaRecargo`, con pruebas de API Q150.00 → Q225.00 y medio asueto con día y cajas = Q396.00 más la mañana, y una de dominio; (3) en `otorgadoYaPagado` y el recargo de `yaPagado.novedades`, con pruebas de ordinaria + complementaria contra el cálculo completo para (a), (b) y (c); (4) en `libresDe` con `finiquito`, con prueba de API. Por lectura, cada prueba fallaría sin su arreglo.
- Al integrar: la migración choca de número. La rama trae `0220_boni1_dias_en_descanso.sql` y union-c ya tiene `0220_pl_20c2_relaciones_por_persona.sql`. Hay que renumerar la de BONI-1 y rehacer su snapshot y la entrada de `meta/_journal.json` (y el número citado en PLAN.md y ASUETO-TRABAJADO.md); no basta con resolver el conflicto de texto.
- `arreglos-de-dia-comun.ts`: si lo anotado quedó pagado en Q0.00 (concepto con valor 0, o una fecha fuera de la relación laboral), «Pagar con recargo» responde siempre «Calcule la planilla…» aunque ya esté calculada. Hay salida: «No trabajó» y anotar a mano el trabajo en descanso; el mensaje podría decirlo.
- En medio asueto con solo unidades cuya parte escrita pasa de medio día, el botón recarga todo lo producido, también la mañana: paga de más, no de menos. Ya está anotado como pendiente en ASUETO-TRABAJADO.md.
- `otorgadoYaPagado` mira el asueto ya pagado por semana, no por fecha: si una semana tiene un asueto pagado y después se agrega otro en la misma semana, ese segundo se da por contado en la bonificación. Es el mismo criterio que ya usaba `calcularAsuetos` (`yaHabiaPago`), y es raro.
- «No trabajó» y «Pagar con recargo» anulan novedades con solo `planilla.novedades.crear` y `planilla.planillas.calcular`. Es lo decidido (punto 6 de la respuesta del representante) y queda en la auditoría con motivo.
- `DiasComunesEnDescanso.sinDescansoMovido` hace una consulta por cada día movido, y `delDia` varias por fecha. Con los volúmenes de una quincena no pesa.
- En la planilla aprobada, el aviso de lo pagado sin recargo sigue apareciendo aunque ya se haya pagado con una complementaria. Está anotado como pendiente.

Pendientes de quien programó:

- El abogado debe confirmar la salida «Descansó otro día» y cotejar los artículos 121 y 126 a 129 con el Diario de Centro América.
- La pantalla nueva no se probó en el navegador ni tiene prueba de componente; solo está probada su lógica.
- En una planilla aprobada el aviso sigue aunque ya se haya pagado por complementaria, y la diferencia no incluye lo que suba el séptimo. La complementaria no se crea desde el panel.
- El descanso sale de la fecha ancla del grupo: una quincena anclada en jueves marca los miércoles.
- Las unidades anotadas en medio asueto, sin parte del día, no se marcan.
- No hay importación por Excel de días ni de unidades (solo montos de aguinaldo y Bono 14), así que no hay ensayo que ajustar.
- Faltan pruebas de API propias para sueldo fijo, por hora y medio asueto.
- Al unir con SEP-2 y con la pantalla del Bono 14, revisar FichaDePlanilla.vue, usar-carga-de-la-planilla.ts y revision.api.ts, y el número de la migración 0220.
- La suite completa la corre el coordinador al integrar; las bases del prefijo t_boni1 quedan por borrar.
- En un medio asueto con solo unidades (sin día) y el día entero, el botón sigue recargando todo lo producido, también la mañana. No era parte del hallazgo; quedó anotado en ASUETO-TRABAJADO.md.
- En una planilla aprobada, la diferencia que se avisa sigue sin incluir el séptimo (ya estaba anotado).
- Falta correr la suite completa al integrar.
