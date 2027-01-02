# Primer cliente (una finca): lista cerrada

Respuesta del representante del usuario, 2026-12-24.

| Grupo | Trabajos | Claves de la lista que cubre |
|---|---|---|
| **Antes del primer día** | **30** con GOCE-0 (2026-12-28) y 4 tareas sin código | 22 |
| **Primer mes** | **14** y 4 tareas sin código | 13, más el resto de PL-11c |
| **Solo si lo usa** | **79** en 27 preguntas, más 1 que no estaba en la lista | 84 (5 repetidas) |
| **Después** | **67** | 68 (1 repetida) |

Total: 187 claves. Comprobé en el código que «De Planilla» sigue bloqueado en las empresas reales y que la reserva para indemnizaciones nace encendida. Lo demás lo tomo de los documentos y de los especialistas.

> **Respuesta del dueño (2026-12-24).** Acepta el recorte. La primera finca es la de su papá. **Lleva la contabilidad dentro de Arrancar**, así que el supuesto que sigue ya no vale: los pasos de la pregunta 16 van antes de su primer cierre de mes.

**Supuesto de partida:** la finca empieza **sin Contabilidad**, y su contador recibe los libros en Excel. Las ventas y los cobros todavía no hacen partidas solos (VCJ-12). Así 15 pasos salen del camino. Si la finca la quiere, esos pasos van antes de su primer cierre.

## Empieza de cero (2026-12-28)

> **Decisión del representante, tras lo que contó el dueño:** no hay empleados ni nomenclatura; inicio propuesto el 1 de febrero de 2027. Antes del primer
> día no hay programas nuevos, salvo terminar INST-11 e INST-12n y ampliar el Excel de cuentas (PLANTILLA-FINCA-2). BONI-1 vuelve a hacer falta con el
> primer trabajador. Pasos, preguntas y lo que toca al dueño: `docs/modulos/planes-2026-12-28/EMPEZAR-DE-CERO.md`.

La hoja de alta de esta finca está abajo, en «Alta de una finca que empieza de cero».

## Cerdos y reses (2026-12-27)

Detalle, preguntas para el papá, alta, roles y recorrido: `docs/modulos/planes-2026-12-26/FINCA-GANADO.md`.

> **Respuesta del representante del usuario (2026-12-27): la primera finca tiene cerdos y reses.** Sustituye el supuesto de solo tabaco, milpa y papaya, y el orden de huevos y camadas decidido ese mismo día. Entran en «Antes del primer día» dos trabajos (quedan 26): el precio escrito al vender, porque cada animal se vende a su precio, y GAN-LABOR, que agrega «Con los animales» a «¿En qué se trabaja?» para que ese jornal no se reparta entre las siembras. También entran, sin código, el conteo y la carga del hato y las cuentas de ganado, que propone `contador-guatemala` y firma el contador de la finca. PL-GA no se programa como está diseñado: los jornales se anotan una sola vez, en Planilla. GA-2 sigue en «Después», lista antes del 1 de enero de 2028; durante 2027 el contador hace a mano una partida al mes. La compra de animales va a una cuenta de activo biológico, no a gasto; la venta se anota en Ganadería (cabezas) y en Ventas y cobros (dinero). Orden: precio al vender y GAN-LABOR; H1 y H2, y pausa; Bono 14; camadas; el resto de huevos; diseño de GA-2. Si hay gallinas y no cerdas de cría, huevos va antes; si solo engorda, camadas baja al final. Se supone una finca pequeña de carne hasta que el papá conteste cinco preguntas. Principios: no anotar dos veces a la gente, no dar cifras malas y no frenar el arranque por lo que tiene salida manual. Nada se escaló; el dueño puede cambiarlo.

## Antes del primer día

### Tanda 0. Esta semana, de noche (1)
1. **SUITE-2027:** correr todas las pruebas con el reloj en enero de 2027 y corregir lo que falle, antes del 31 de diciembre.
   **Hecho (2026-12-24).** `herramientas/probar-en-fecha.sh "2027-01-05 09:00" …` mueve el reloj de Node y de un PostgreSQL propio. Cliente: 7,313 de 7,313 en verde. Servidor: 24,686 pruebas en seis partes; 29 archivos fallaban por la fecha y ya pasan (también el 31 de enero). Los 35 repetidos incluyen 6 que fallaron por la primera versión del arnés, no por la fecha.
   - *Decisiones:* no hubo fallas del sistema, solo de pruebas que daban por hecho que todo ocurría en 2026: lo de «hace unas semanas» cae en enero en el ejercicio anterior y se trata como tal, que es lo correcto. Donde los datos son de 2026 se fija el reloj de la aplicación (`pruebas-api/soporte/reloj.ts`); donde son relativos a hoy, no se sale del ejercicio. No se usa libfaketime: con él PostgreSQL dejaba de cortar por `statement_timeout` y `lock_timeout`; `herramientas/reloj-desfasado/` solo mueve la hora.
   - *Pendientes:* una siembra abierta deja de avisar «falta anotar la renta en especie» en cuanto vence el contrato (el aviso es por contrato vigente hoy, `diseno-cultivos.md`): que lo vea el `agronomo-guatemala` antes de usar rentas en especie. `planilla-reportes-retiros` volverá a fallar en marzo de 2027 (planillas fijas de marzo de 2026 y reportes de hasta 366 días). No se probaron fechas posteriores a enero.

### Tanda 1. Planilla y Cultivos: del día de la cuadrilla al costo de la siembra (5)
2. **PL-PROV-0:** la reserva para indemnizaciones nace apagada y con aviso, como ya decidió el dueño.
3. **PL-11a:** repartir el recibo entre las labores del día.
4. **PL-11b:** pasar el costo real a la siembra y quitarlo al anular.
5. **PL-11c, parte corta:** desbloquear «De Planilla» por empresa, con su fecha. Si la siembra ya está cerrada, un mensaje claro.
6. **CU-9c:** pantallas para cargar, corregir y quitar lo ya gastado en una siembra en marcha, con palabras de finca.

### Tanda 2. Ventas y cobros: la venta al intermediario (2)
7. **CXC-DG-C:** registrar la salida del efectivo guardado (banco, gasto, dueño) y contarlo. Antes, el contador y seguridad revisan el apartado 9 del diseño.
8. **VCJ-9, parte corta:** una venta con factura hecha en otro sistema, que en un solo registro saque la cosecha de bodega, vaya al Libro de ventas y cree un solo cobro. **Se quita si la finca no está inscrita en el IVA.**

### Agregados el 2026-12-26 (2), por el recorrido de la semana completa
17. **SABADO-2:** horario corto de la semana por empresa y cuadrilla. Sin él, quien se va antes en un sábado corto se mide sobre 8 horas y cobra de menos. **Hecho (2026-12-26)**; visto en pantalla y publicado (`diseno-dia-de-la-cuadrilla.md` §6.4).
18. **CORREGIR-PAGO:** corregir en un solo paso un pago en efectivo que sí se entregó, con su fecha real. Antes del primer pago real. **Hecho (2026-12-26);** revisado por `seguridad`, visto en pantalla y publicado.

### Agregados el 2026-12-26 (3), por el ensayo del alta real y el recorrido de pagos
19. **ALTA-CAMPO:** el costo de la cuadrilla llega a la siembra aunque la labor se cree en Planilla; aviso de días sin anotar y de salario mínimo sin comparar; la Oficina pone precio a una labor nueva y abre los días del caporal.
20. **ALTA-HOJA:** la hoja de alta en el orden real, con quién hace cada paso; caja «Venta directa» sin bodega.
21. **BLOQUEO-30:** inactivar a quien nunca pudo autorizar ya no impide autorizarse a la única persona con permiso.
22. **COSTO-ANULADO:** el costo de una cosecha y el reparto de la bolsa no cuentan una planilla anulada después (segundo ensayo del alta). **Hecho (2026-12-26),** `diseno-dia-de-la-cuadrilla.md` §31.
23. **ALTA-3:** sábado olvidado con horario corto fijado, tope de cobro para que la Oficina venda sola, trabajadores sin afiliar al IGSS y la hoja completa. **Hecho (2026-12-26);** falta verlo en la aplicación (ver «ALTA-3: cómo quedó»).
24. **ALTA-4:** la contraseña que una persona le pone a otra es temporal (también la inicial); registrar al cliente desde «Venta con factura»; «Anotar su DPI» en la ficha del trabajador; el aviso «datos incompletos» dice qué falta; y la hoja. **Hecho (2026-12-26);** revisado por `seguridad`; falta verlo en la aplicación y volver a cargar la demo (ver «ALTA-4: cómo quedó»).

### Agregado el 2026-12-28: goce de vacaciones (1)
30. **GOCE-0:** el saldo inicial admite los días de vacaciones ya gozados por adelantado del año de servicio en curso al corte (pantalla y Excel) y el finiquito los resta del derecho. Un saldo mal cargado en enero se paga mal después. **Hecho (2026-12-28)** (`diseno-planilla.md`, «GOCE-0 hecho»). Al cargar la finca, **preguntar** si hay alguien de vacaciones, por salir o con días adelantados este año: con alguien de vacaciones o por salir en las primeras semanas, GOCE-1 (`planes-2026-12-28/GOCE-DE-VACACIONES.md`) también va antes del primer día. Mientras no esté GOCE-1, un goce no se paga como monto en «Vacaciones gozadas».

### Tanda 3. Servidor (7; puede avanzar a la par de las tandas 1 y 2)
9. **INST-6:** servidor, dominio y https (lo contrata el dueño).
10. **R-7 (hecho, 2026-12-24; hallazgos de `seguridad` corregidos el 2026-12-26):** que la aplicación no conozca la clave maestra de la base. Va antes de meter datos reales.
11. **INST-2 (hecho, 2026-12-24):** construir y probar la imagen de producción actual.
12. **INST-3 (hecho, 2026-12-24):** restaurar un respaldo completo, una vez, y escribir cómo se hizo.
13. **INST-4 (hecho, 2026-12-24; falta elegir el destino):** copia diaria y cifrada fuera del servidor.
14. **INST-1 (hecho, 2026-12-24)** (es lo mismo que `docs/INSTALACION.md`): guía corta para instalar, asegurar el servidor, actualizar con respaldo previo, volver atrás y restaurar. Incluye revisar RUTA_CONFIG_INSTALACION y proteger la cuenta de soporte.
15. **INST-8:** ensayar el alta con los roles de dueño, oficina, caporal sin montos y contador externo que consulta y exporta, sin pagar ni anular.

#### Tanda 3: cómo quedó (2026-12-24)

| Paso | Estado | Decisiones | Pendiente |
|---|---|---|---|
| R-7 | Hecho | `arrancar_dueno` sin superusuario; superusuario `postgres` solo en su contenedor. Servicios `migrar` y `sembrar` de un solo uso. La app no arranca en producción con la clave del dueño, la de soporte o un rol que se salte RLS. Prueba que migra todo desde cero con un dueño común | Los dos hallazgos de `seguridad` (parches de contenedores y freno del inicio de sesión) se corrigieron el 2026-12-26: `diseno-rls-de-core.md`, «R-7: revisión de seguridad» |
| INST-2 | Hecho | Comprobación repetible `infra/pruebas/probar-instalacion.sh` (proyecto y puertos propios). Puertos, `URL_PUBLICA` y etiqueta `VERSION` configurables. Ningún `.env` entra al contexto de la imagen | Probar con el dominio y el certificado reales (INST-6) y en un celular |
| INST-3 | Hecho | Un paquete por respaldo, con conteos tomados de la misma foto que el volcado y huella de cada archivo; `restaurar` se niega si hay datos | Ensayo en el servidor real |
| INST-4 | Hecho | Cifrado `age` con llave pública en el servidor; destino = carpeta con marca `.destino-arrancar`; lo atrasado se copia después | **Dueño:** elegir destino (disco, otro equipo o nube) y guardar la llave privada. Aviso si falla (INST-5) |
| INST-1 | Hecho | `docs/INSTALACION.md`. Soporte: contraseña larga, se borra de `.env`, se cambia al entrar; si se pierde, se crea otro usuario de soporte | Sin segundo factor para soporte; no hay orden para restablecer su contraseña |
| INST-CIERRE | Hecho | Lo vencido se borra salvo las copias más nuevas; sin cuentas no hay mensual; huellas sobre lo empaquetado; `verificar` un paquete antes de borrar; cada copia externa lleva firma HMAC (`RESPALDO_CLAVE_FIRMA`, en `.env`); un destino caído no hace fallar el respaldo local; «Actualizar» y «Volver atrás» detienen la app y van encadenados; base en red interna; 256 candados; 5433 de desarrollo solo en 127.0.0.1. Ensayados con los bloques de la guía: instalar, soporte, contraseñas, actualizar, volver atrás (con y sin migraciones) y restaurar en una instalación nueva | La inmutabilidad del destino solo se documenta (quien tome el servidor borra las copias y tiene la llave de firma); la firma no distingue una copia vieja auténtica; aviso de fallo (INST-5); revisión de `seguridad`; recrear los contenedores de desarrollo para que tome 127.0.0.1 |
| INST-5 | Hecho (2026-12-25) | `respaldo.sh` escribe fechas y código de etapa en un volumen que la app solo lee (archivo, no tabla: sirve aunque falle la base y no se restaura con ella). Más de 26 horas, fallo, nunca, sin copia externa o estado ilegible avisan. Soporte ve el detalle; en la empresa, el permiso `respaldos.ver` ve «al día» o «avise a soporte». Sin `RUTA_ESTADO_DEL_RESPALDO` no se vigila | Sin correo ni vigilante externo (cómo sumarlos, en `INSTALACION.md`); no avisa con el servidor caído; correr `infra/pruebas/probar-instalacion.sh` con el volumen nuevo y mirarlo en el servidor real; revisión de `seguridad` |

> **Respuesta del representante del usuario (2026-12-25): aviso de respaldos (INST-5).** Si solo falta configurar la copia externa, lo ve soporte; la empresa no ve aviso ni «Los respaldos están al día». Cualquier otra falla la ven los dos. La copia externa sigue siendo requisito antes de entregar. Es fijo, sin clave: no es elección de negocio, sino de quién puede resolverlo.

### Tanda 4. Una sola prueba (1)
16. **Recorrido de la finca**, en un Android real y contra el servidor instalado. Reemplaza cinco pruebas: PL-QA, PL-8g (prueba), CU-QA, INV-QA y DEMO-CEL.
    - Una semana de cuadrilla con jornal, destajo y anticipo, y su pago en efectivo.
    - Compra y aplicación de abono.
    - Corte de papaya y venta al intermediario.
    - Costo y ganancia de la siembra, comparados con un cálculo a mano.

### Sin código (4)
- **Hoja de alta:** las preguntas de abajo y la configuración de finca. Entre otras cosas: bloquear la cosecha sin producción esperada, factores de cuotas y prestaciones, labores con precio y roles.
- **Carga inicial firmada por la finca:** trabajadores con su fecha de ingreso y lo que se les debe, bodega contada, parcelas, siembras en marcha, por cobrar y por pagar.
- **Regla y hoja de papel para cuando no haya señal.**
- **Cotejar los salarios mínimos de 2027 con el Diario Oficial.** Ya están cargados, pero marcados «por cotejar».

## Desacuerdos resueltos

| Tema | Decisión y por qué |
|---|---|
| PL-11 (abogado: primer mes) | **Antes.** Hoy obliga a anotar a la gente dos veces, y el dueño pidió anotarla una sola vez. Lo de siembra cerrada y fin de mes baja al primer mes. |
| PL-ASU, domingos y asuetos (agrónomo: antes) | **Primer mes, el primero de la lista.** El sistema no paga mal en silencio: detiene la aprobación y se resuelve con «Se pagó aparte». **Sube a «antes» si trabaja en domingo más que el regador y el guardián.** |
| VCJ-9 (agrónomo: primer mes) | **Antes, solo la parte corta.** Anotar la venta y la factura por separado duplica la deuda, y es la venta normal. |
| CXC-DG-C | **Antes.** Abrir y cerrar turnos de caja en la finca es un trabajo que nadie hará, y sin salidas el efectivo sale inflado desde la primera semana. |
| Embargos | **Solo si lo usa.** Retener ya funciona; falta la pantalla para pagar lo retenido. |
| PL-DIA-13, horas extra a destajo (agrónomo: primer mes) | **Solo si lo usa,** como dicen el contador y el abogado. |
| PL-DIA-19 (contador: solo si lo usa) | **Primer mes,** sin lo de dos fincas. Evita anotar como falta a quien no se llamó. |
| CU-5f y CU-5g | **CU-5g, primer mes; CU-5f, solo si lo usa.** Con CU-9c lo anterior entra en un solo monto. |
| CC-18, CC-1b, CU-TXT y CU-9e (agrónomo: primer mes) | **Después.** Se cubren con la configuración del alta, la revisión de medidas, la capacitación y una buena carga inicial. |
| Archivo del IGSS (contador: primer mes) | **Después.** Con 30 personas se digita desde el resumen; basta una guía. |
| EM-2.14 (contador: después) | **Primer mes.** De esa fecha dependen todos los saldos y hoy el cambio no deja rastro. |
| Pruebas completas por módulo | **Después.** Antes de entregar, solo el recorrido de la finca. |

## Primer mes (14)

**Planilla (7)**
1. **PL-ASU:** recargo por trabajar en descanso o asueto. **Hecho y publicado (2026-12-25).**
2. **PL-8g-R, parte corta:** deshacer con motivo una entrega de efectivo marcada por error. **Hecho (2026-12-25, PL-MES-1).**
3. **PL-CU-FI:** corregir la fecha de ingreso de una persona. **Hecho (2026-12-25, PL-MES-1).**
4. **PL-DIA-12:** clasificar faltas, sus dos reportes y la hoja semanal. **Hecho (2026-12-25).**
5. **PL-DIA-19, parte corta:** «Vino unas horas» y «Hoy no le tocaba». **Hecho (2026-12-25).**
6. **PL-IGSS-MIN:** cuota mínima del patrono, antes de la primera declaración con jornaleros afiliados.
   **Hecho en alcance corto (2026-12-25), ver `diseno-planilla.md` §44.** Lo que dice el dictamen del abogado laboral (2026-12-25, anotado en PL-MES-1):
   - La cuota mínima sigue vigente: Acuerdo 1520 de la Junta Directiva (reforma los arts. 4 y 5 del 1421), Acuerdo
     Gubernativo 239-2022, Acuerdo 31/2022 de Gerencia (prorrateo) y Resolución 08-SGF/2026, num. 1. El expediente
     6688-2022 de la Corte de Constitucionalidad aparece sin lugar según vLex; no se leyó.
   - Base mínima: el salario mínimo por su factor (hora 243.3333; día 30.4167; mes 1.00). Si el salario es menor, el
     patrono paga la diferencia.
   - Ejemplo (CE2 2027, mínimo Q3,843.44 por verificar; 4.83 % + 10.67 %): mes completo con 15 días pagados y salario de
     Q1,895.40, diferencia del patrono de Q301.94; si ingresó el 16 de abril, Q62.84 (con la fecha mal escrita como 1 de
     abril, Q360.70).
   - Se calcula por persona y por mes, solo sobre el salario afecto, en una línea propia que no sale en el recibo.
   - La planilla semanal da diferencias falsas: el `contador-guatemala` decide qué días entran en cada mes.
   - Dudas abiertas: qué circunscripción del mínimo aplica y cómo se prorratea. Manda la cifra del portal del IGSS
     (IGSS 2412-1224).
   - Riesgo: nota de cargo con recargo por gastos administrativos del 5 % (hasta Q3,000) y mora.
   - Recomendación: calcularla y mostrarla como estimación, con la cifra del portal editable con motivo.
7. **PL-11c, el resto (hecho, 2026-12-25):** trabajo que llega con la siembra cerrada y aviso de fin de mes (§19.23 del diseño de la cuadrilla). Lo del 31 de diciembre, antes de diciembre de 2027.

**Cultivos y Empresas (4)**

8. **CU-5g** y 9. **CU-5gc (hechos, 2026-12-25):** no sumar dos veces una compra que ya venía en el saldo inicial. Se marca «Ya está contado».

10. **EM-2.14** y 11. **EM-2.15** (hechos, 2026-12-25): rastro de la fecha de inicio y aviso de compras anteriores, antes de cerrar la carga inicial.

**Servidor, libros y soporte (3)**

12. **INST-5 (hecho, 2026-12-25):** aviso si falla el respaldo. Decisiones y pendientes en la tabla de la tanda 3.
13. **LV-4-REAL:** probar la bandeja de facturas emitidas con un archivo real de la SAT.
14. **E-1:** escribir cómo se devuelve una cuenta. **Hecho (2026-12-25)** en `propuesta-devolver-una-cuenta.md`, con las respuestas del dueño. Mientras tanto, dos personas de la finca administran usuarios.

**Sin código (4)**
- **Primera semana en paralelo con el cuaderno**, comparada persona por persona **antes de pagar**.
- Paquete mensual en Excel para el contador externo, con cifras que cuadren entre sí.
- Guía para pasar la planilla al portal del IGSS.
- Cotejar el reporte de salarios con el libro que pide el Ministerio de Trabajo, y advertir que el Excel no sustituye la autorización.

## Solo si lo usa: preguntas para la finca

**Las cinco primeras pueden subir pasos a «antes».**

| Pregunta | Si dice que sí |
|---|---|
| 1. ¿Paga a la gente con el efectivo de la venta y quiere llevar también sus bancos en el sistema? | **Ya programado** (CXC-DG-C corta): en Planilla se paga «Del dinero guardado de las ventas» con Bancos encendido, y el resto se deposita. El aviso «aprobó y paga», la «Fecha de entrega» y la prueba de la semana completa ya están (PAGO-EFECTIVO); antes del primer pago real falta la revisión de `seguridad`. |
| 2. ¿Da comida como parte del pago, o paga sueldo fijo más día o tarea? | **PL-DESC-b, sube a «antes».** |
| 3. ¿Algún trabajador tiene embargo o pensión alimenticia? | **PL-EMB-1 (pasos 8 a 11) y la guía de consignación, antes de su primer pago.** Luego PL-EMB-2, PL-EMB-3, PL-8f-T y PL-8f-C. Si dice que no, PL-EMB-1 es lo primero después del arranque, porque estas órdenes llegan sin aviso. |
| 4. ¿Tiene 10 o más trabajadores permanentes? | PL-INTECAP, antes de la primera declaración |
| 5. ¿Recibe cheques de los intermediarios al contado? | CXC-5v, primer mes. Mientras tanto, entregar contra cheque ya cobrado. |
| 6. ¿Paga la tierra con cosecha o con un porcentaje? | CU-5dp, CU-5dpc, CU-7i, CU-7j, CU-8r |
| 7. ¿La misma gente trabaja en el departamento de Guatemala y en otro? | PL-DESC-c |
| 8. ¿Contrata gente por temporada y la liquida junta? ¿Cuándo termina? | PL-8h, antes de esa fecha |
| 9. ¿Quien va por tarea hace horas extra? | PL-DIA-13 |
| 10. ¿Da permisos con goce a quien va por tarea? | PL-DIA-14 |
| 11. ¿Paga solo lo trabajado cuando llueve? | PL-DIA-20, antes de mayo |
| 12. ¿Pasa gente de pago semanal a quincenal a media semana? | PL-SEPT |
| 13. ¿Paga comisiones? | PL-COM-a, PL-COM-b |
| 14. ¿Ya tenía jornaleros anotados en Cultivos? | PL-JC |
| 15. ¿Tiene ganado y anota ahí jornales? | PL-GA. **Respuesta del dueño (2026-12-27): la finca tiene cerdos y reses.** Falta saber cuántos, si cría o solo engorda, si las reses son de leche o de carne, y si paga jornales por ese trabajo |
| 16. ¿Quiere la contabilidad dentro de Arrancar? | VCJ-12, CT-ORI-t, CT-ORI-s, CT-ORI-p, CT-ORI-r, CT-ORI-j, CT-ORI-l, CT-INV-c, CU-CT-k, CU-CT-e, CU-CT-f, CT-1p, CT-QA |
| 17. ¿Pagará, devolverá o imprimirá cheques desde Bancos, o aprobarán pagos varias personas? | PL-COB, PL-REAB, CXC-DG-E, AB-9, IC-11 |
| 18. ¿Usa caja chica? | CC-COB, AUD-1b |
| 19. ¿Vende con caja y turnos, con varias personas? | VCJ-DEP, VCJ-4k |
| 20. ¿Cobra con tarjeta, o la empresa tiene tarjeta de crédito? | CXC-5t, TC-9 |
| 21. ¿Anotará facturas directo en el Libro de ventas, o encenderá la cartera más tarde? | VYC-0Lb, CXC-1n, CXC-1d. Mejor encender la cartera el primer día. |
| 22. ¿Mezcla fruta de varias siembras en una venta? | VCJ-6b. Mientras tanto, una línea por lote. |
| 23. ¿Llevará activos fijos u obras con material de bodega, o recibirá notas de crédito de compras viejas? | AF-3e, INV-OBR, INV-5e |
| 24. ¿Quiere cargar una por una las facturas anteriores al inicio? | CU-5f, CXP-APER (es el mismo que «cuenta de apertura») |
| 25. ¿Siembra banano o plátano, con cables y pantes? | CC-4, CC-4x, CC-5, CC-6, CC-7, CC-8, CC-8b, CC-9, CC-10a, CC-10b, CC-11, CC-12, CC-13, CC-14, PL-DIA-9b, CU-PLAT. **Con tabaco, milpa y papaya, no.** |
| 26. ¿Alguien debe ver costos sin ver salarios? | CC-10c. Mientras tanto, no darle ese permiso. |
| 27. ¿Usa dólares, o quiere mandar avisos de pago por correo? | MM-3d, INST-7 |
| 28. ¿Le descuentan peso por humedad o calidad? | **Nuevo, sin clave:** la venta por peso ya se aprobó (CU-P30), pero el agrónomo no la encontró en el código. Mientras tanto, vender el peso físico y poner el descuento en el precio. |

## Después: 67

Tiene fecha propia la planilla de **Bono 14** (parte de PL-20 a PL-25): lista en junio. **PL-20a-1 sube a «Antes del primer día»** (2026-12-27): sin él, los saldos de enero pueden cargarse mal y el Bono 14 de julio saldría de menos. PL-20a-2, antes del primer finiquito.

**Enero, sin código:** si la finca pagó en diciembre solo la mitad del aguinaldo de 2026, el resto vence el 31 de enero de 2027. Se carga como pendiente del período anterior y se paga con la novedad de prestación.

## Lo que solo el dueño puede decidir o conseguir

**Decidir**
1. **Aceptar este recorte.** El plan marca como «obligatorios antes del primer cliente» varios pasos que aquí bajan a «Primer mes», «Solo si lo usa» o «Después»: embargos, CT-ORI, PL-8h, PL-SEPT, VYC-0Lb, AB-9, EM-2.14 y otros. Recomiendo que sí: ya se sabe quién es el primer cliente y casi todos dependen de algo que quizá no use.
2. **E-1:** qué se pide para devolver una cuenta. Recomiendo hacerlo en persona, solo usted, con documento de identidad y representación legal.
3. **Contrato con la finca:** quién responde por los datos y las declaraciones, quién entra como soporte y cómo se le entregan sus datos si se retira. Recomiendo que lo revise un abogado; el gasto es decisión suya.

**Conseguir**
1. Servidor, dominio y lugar para la copia externa (dinero suyo).
2. Las respuestas de la finca y de su contador. **Pida primero seis:** ¿está inscrita en el IVA y en qué régimen?, y las preguntas 1, 2, 3 y 4 de la tabla, más cuánta gente trabaja en domingo. Pueden mover hasta cuatro pasos y conviene tenerlas antes de la tanda 2.
3. Un archivo real de facturas emitidas de la SAT.
4. Un Android como el del caporal, y comprobar la señal donde se pasa lista.
5. Que la finca firme la carga inicial y confirme su inscripción en el IGSS. También debe decir si trabajan menores de 18 años: el sistema no los admite y no deben registrarse como mayores.

## Texto para pegar en el diseño

> **Respuesta del representante del usuario (2026-12-24).** El primer cliente es una finca de tabaco, milpa y papaya. Antes del primer día van 16 trabajos: SUITE-2027; PL-PROV-0, PL-11a, PL-11b, PL-11c (solo el desbloqueo con fecha) y CU-9c; CXC-DG-C y VCJ-9 (solo la venta con factura transcrita; se quita si la finca no está inscrita en el IVA); INST-6, R-7, INST-2, INST-3, INST-4, INST-1 e INST-8; y un solo recorrido de punta a punta en lugar de cinco pruebas. En el primer mes, 14. Lo demás depende de las respuestas de la finca o va después. Arranca sin Contabilidad. Un hallazgo nuevo entra en «antes» solo si, en el uso normal de esta finca, impide trabajar, da cifras malas, pierde datos, incumple la ley o abre un hueco de seguridad. Pendiente de que el dueño confirme el recorte, porque cambia pasos que `docs/PLAN.md` marca como obligatorios.

**Las correcciones del contador de `diseno-dinero-guardado-salidas-y-conteo.md` §20 (A-1 a A-4 y M-1 a M-6) mandan sobre este texto.**

## Contabilidad desde el primer día. Respuesta del representante del usuario (2026-12-24)

_Aplica la instrucción del dueño de hoy: lo más corto que dé cifras correctas en el uso normal, y lo raro con salida manual se anota. Por eso los 15 pasos de la pregunta 16 quedan en 2 trabajos. El dueño puede revertirlo._

| Grupo | Trabajos |
|---|---|
| **Antes del primer día** | **16** (15 sin factura) y 5 tareas sin código. CXC-DG-G se programa a la par y solo se suma si la pregunta 4 dice «seguido» |
| **Antes del primer cierre** | **2** |
| **Primer mes** | 14, sin cambio. EM-2.14 y EM-2.15 siguen yendo antes de cerrar la carga inicial |

**Orden**

| Tanda | Qué | Condición |
|---|---|---|
| 0 | SUITE-2027 | Antes del 31 de diciembre |
| 1 | PL-PROV-0, PL-11a, PL-11b, PL-11c corta y CU-9c | **PL-11b no se une sin su regla contable** (§13, punto 4 del diseño de la cuadrilla): «Mano de obra por asignar» queda en 0.00 por planilla y localidad, también al anular |
| 2 | CXC-DG-C corta y luego VCJ-9 corta | Una detrás de otra: comparten módulo y migraciones. El commit 3 de CXC-DG-C espera a PL-11b. El commit 1 de VCJ-9 puede adelantarse |
| 3 | Servidor: INST-6, R-7, INST-2, INST-3, INST-4, INST-1 e INST-8 | A la par de las tandas 1 y 2 |
| 4 | Recorrido de la finca | **La finca empieza** |
| 5 | VCJ-12 corta | Después de CXC-DG-C y VCJ-9. Puede empezar antes de que la finca arranque |
| 6 | Recorrido hasta cerrar el mes, contra un cálculo a mano (reemplaza CT-QA) | **Primer cierre** |

**Tarea sin código nueva, antes del primer día: Excel de cuentas y enlaces** (reemplaza CT-1p). Lo propone `contador-guatemala` y lo firma el contador de la finca.

**Los Excel ya están (CIERRE-MARCAS, 2026-12-25).** Son la «Propuesta 9» (2027-01-01) de `contador-guatemala`: nada está firmado.

| Archivo de `docs/plantillas/` | Qué trae | Cuándo se importa |
|---|---|---|
| `contabilidad-nomenclatura-finca.xlsx` | 138 cuentas (con las de ganado, las de renta de tierra, 2.1.29 Gastos acumulados por pagar y 2.1.30 IVA pendiente de documentar), para las máscaras `9.9.99.99` y `9.9.99.99.999` | Primero, en Nomenclatura |
| `contabilidad-enlaces-finca.xlsx` | Enlaces con Cultivos | Después, en Enlaces contables |
| `contabilidad-enlaces-finca-sin-cultivos.xlsx` | Lo mismo sin Cultivos | En lugar del anterior |
| `contabilidad-enlaces-finca-otros-modulos.xlsx` | Caja chica, Activos fijos y Multimoneda | Solo si usa alguno: borrar antes las filas de los que no |
| `contabilidad-enlaces-finca-produccion.xlsx` | Recetas y producción | Solo si la usa |

**Cómo se usan**
1. El contador de la finca revisa los archivos y hace sus cambios **antes** de importar.
2. Con la empresa, sus módulos y el inicio de la contabilidad puestos, se importa la nomenclatura («Revisar» y luego confirmar) y después los enlaces. La importación es todo o nada: una fila con un registro de un módulo apagado detiene el archivo entero. Las filas de Planilla, Bancos o Inventarios que no correspondan se borran.
3. Después, a mano: la cuenta de cada concepto de Bancos que no venga en los archivos (un concepto por impuesto a 2.1.15, 2.1.16 o 2.1.17); el préstamo a largo plazo a 2.2.01 y los intereses de cada pago a 5.1.16; cada tarjeta de crédito a 2.1.02 (si no, cae en Bancos) y cada clase de activo a su cuenta, 1.2.01 a 1.2.06 (si no, todas caen en 1.2.03); y, solo de lo que use, los conceptos de ganado y de renta de tierra (tabla «Enlaces que se hacen a mano», en la hoja de alta).
   «Aporte de socios» (3.1.02), «Retiro de socios» (3.1.04), «Préstamo recibido» y «Pago de préstamo» (2.1.20), «Comisiones bancarias» (5.1.15), «Intereses ganados» (4.2.02) y «Anticipo a proveedores» (1.1.19) ya van en los dos archivos principales de enlaces. **Si es sociedad, no los importe sin cambiarlos** (2.1.28 y 1.1.30); si renombró o borró alguno de esos conceptos, o no usa Bancos, quite su fila antes de importar. Una empresa ya configurada no cambia sola: en Enlaces contables le sale «Enlaces propuestos» y ella los acepta. Lo que ya cayó en 1.1.24 se corrige con una partida manual: aporte, Debe 1.1.24 / Haber 3.1.02; retiro, Debe 3.1.04 / Haber 1.1.24. De los otros cinco: préstamo recibido, Debe 1.1.24 / Haber 2.1.20; pago de préstamo, Debe 2.1.20 / Haber 1.1.24 (los intereses de cada pago, además, Debe 5.1.16 / Haber 2.1.20); comisiones bancarias, Debe 5.1.15 / Haber 1.1.24; intereses ganados, Debe 1.1.24 / Haber 4.2.02 (con ISR retenido, el ingreso va por el bruto y el ISR a 6.1.02); anticipo a proveedores, Debe 1.1.19 / Haber 1.1.24.
4. En Enlaces no debe quedar nada bajo «Hacen falta» (lo comprueba la prueba `contabilidad-sugeridos.api.prueba.ts`, que además cierra la carga y arma la apertura).
5. La categoría de cada artículo de bodega decide su cuenta: abono y veneno, materia prima o suministros; la cosecha, producto terminado.

**Qué firma el contador de la finca** (la segunda hoja de cada Excel trae estos puntos, los enlaces que se hacen a mano, la versión y sus datos)
1. RTU: régimen de IVA y de ISR, y que sea persona individual (si es sociedad cambian el patrimonio y los socios).
2. Qué libros le tocan y con qué autorización (C. Com. art. 9).
3. Marco contable (NIIF para pymes o base fiscal) y si los cultivos van al costo, como supone la propuesta.
4. Plantaciones de varios años (papaya): plazo, y si van en 1.2.08 o en 1.1.07.
5. Lo deducible y lo no deducible, en especial 5.1.04, 5.1.09, 5.1.11, 5.1.13, 5.1.20 y 5.2.01.
6. La reserva para indemnizaciones (2.1.08) está apagada; si la enciende, confirma el tope y la parte de largo plazo.
7. Las cuentas unidas (1.1.17, 1.1.19 y 5.1.02); si quiere detalle, se separan antes de importar.
8. La categoría de cada artículo y el concepto de ingreso de cada producto.
9. La apertura: la puente a Capital, y los sueldos y cuotas por pagar.
10. Cada mes, en cero o explicadas: 1.1.08, 1.1.09, 1.1.24 a 1.1.28 y 3.1.06.
11. Con animales: el precio fijo por clase y cabezas por ese precio contra 1.1.29 y 1.2.11.
12. Renta de tierra cobrada (4.2.08): si es renta de capital o de su giro, y cómo se declara su ISR.

Según el régimen cambia la partida mensual: el pequeño contribuyente lleva el 5 % a 5.1.17 contra 2.1.16, y lo que le retuvieron (1.1.04) rebaja 2.1.16; el general de IVA cruza débito, crédito y retenciones contra 2.1.15; primario o pecuario usa 5.1.17 y 2.1.16 con su tasa. Los datos en que se basa la propuesta están en `servidor/src/modulos/contabilidad/sugeridos/`; al cambiarlos se corre `npm run plantillas:contables -w servidor`.

**Se suma a la hoja de alta**
- Pagar a la gente con el efectivo de la venta: se aprueba la planilla, se paga en Planilla (no también en «Dar salida»), se deposita el resto y de último se cuenta. Si se contó antes de anotar el pago, no se ajusta el faltante: se anota el pago hoy y se cuenta de nuevo. Cada persona firma o pone su huella. Si Bancos se enciende después del primer día, ese día se cuenta el efectivo.
- Dos personas con acceso total desde el alta (E-1).
- «¿Las facturas de antes de empezar ya las declaró su contador anterior?» De eso depende si una compra se marca «Ya está contado» (CU-5g).
- Antes de la primera declaración, el contador de la finca pregunta al IGSS cómo calcula la cuota mínima en planillas semanales y qué salario mínimo le toca a la finca (PL-IGSS-MIN). Mientras tanto manda la cifra del portal.
- La empresa y la contabilidad empiezan el mismo día, el primero de un mes.
- No haga en Planilla períodos terminados antes del inicio de la empresa.
- Cartera encendida desde el primer día.
- La carga se revisa antes de cerrarla. El contador hace a mano, una vez, la apertura de sueldos y cuotas por pagar y de capital. **El efectivo guardado no se asienta a mano:** se cuenta el primer día, antes de vender, y entra como `saldo_inicial` contra la puente de apertura; **después de contar**, el contador pasa esa puente a capital **con una partida de tipo Apertura**. Clientes la da el sistema cuando esté VCJ-12: **no se asienta a mano**.
- Fijar el tope del cobro sin caja: empieza en Q0.00, y así todo cobro en efectivo pide a otra persona.
- No marcar compras como activo fijo si ese módulo no se usa.

**A mano, sin programar**

| Paso | Qué se hace |
|---|---|
| CU-CT-k | CU-CT-d quedó hecho. Con el mes cerrado: reabrirlo, anular y volver a cerrar. Antes de imprimir un libro en definitivo o cerrar el primer ejercicio |
| CT-ORI-t | Hecho (2026-12-26): la conciliatoria lo explica, sin motivo |
| CT-ORI-r | Reabrir la carga y corregir; con un mes ya cerrado, partida del contador |
| CT-ORI-p | Partida del contador y marcar como resuelto |
| CT-ORI-s | Hecho (2026-12-26); al rectificar, partida del contador contra «IVA por rectificar» |
| CT-INV-c, CT-ORI-j y CT-ORI-l | No aplican a esta finca |
| CU-CT-e y f | Revisión del contador en diciembre |
| Cada mes | Impuesto del mes, depreciación y la semana partida entre dos meses. Esta última se evita cortando la planilla a fin de mes; y, con animales, la partida del ganado (ver abajo) |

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

**Con fecha propia:** la partida de cierre anual, antes de diciembre de 2027. El contador no la encontró programada; hay que confirmarlo.

**Regla que sigue:** un hallazgo entra en «antes» solo si, en el uso normal de esta finca, impide trabajar, da cifras malas, pierde datos, incumple la ley o abre un hueco de seguridad.

## QA-21 de la finca: hallazgos del primer recorrido (2027-01-01)

Los recorridos están en `planes-2026-12-28/QA-21.md`. Los números de la decisión son: 1 a 12, los hallazgos de QA-21a en orden; 13 a 23, los de QA-21b.

> **Respuesta del representante del usuario (2027-01-01): hallazgos del recorrido de la primera finca.** _El dueño puede revisarla y cambiarla._
> 1. **Antes del 1 de febrero:** conceptos de Bancos creados sin abrir su pantalla; remanente del IVA sin dato, y nunca cero, si el mes anterior no se ha declarado; aviso al registrar una venta con factura de un mes cerrado; categoría de bodega sin tipo propuesto; «Recibirla en la bodega» también en el recibo sin FEL; proponer «Vaca» al primer parto aunque falte la fecha de nacimiento; aviso y datos a la vista al ligar la factura de una venta de ganado; y «Registrar su factura» en la hoja, en lugar de anular.
> 2. Oficina suma `cuentas-por-cobrar.regularizaciones.crear` (107 permisos; 114 con animales), si `seguridad` lo confirma.
> 3. En un solo paso de textos: año o mes cerrado solo si de verdad lo está, aviso de contraseña, libros anteriores, lista de animales vacía, muerte sin respaldo, «Terceros» y «Elija» en contabilidad completa.
> 4. **Antes del primer cierre:** ocultar lo de Planilla sin trabajadores y no contar el saldo inicial de bodega como hecho pendiente. **Primer mes:** tipos de recibo, códigos propuestos, notas del contrato y, si compra seguido con efectivo, «Pagar de contado».
> 5. Los cuatro puntos de «Compras ya pagadas» van antes de encenderla a un cliente real; la finca usa Cuentas por pagar. Oficina podrá aclarar; corregir y quitar pagos, solo la dueña.
> 6. No cambia: los 30 días del aviso de contraseña, no eliminar una compra que tuvo pago, avisar sin bloquear y la autorización de la dueña al pagar.
> 7. Lo de ley y partidas (1, 2, 4, 5, 7, 9, 10, 12/20, 15, 16, 18 y 22) lo confirma `contador-guatemala`. Nada se escala al dueño.

| Paso | Estado | Decisiones | Pendiente |
|---|---|---|---|
| QA-21-C | Hecho (2027-01-01) | **13:** los conceptos de Bancos se crean al preguntar por las llaves de enlace. **2:** nunca se supone cero: el mes anterior sin declarar se avisa, con lo anotado a favor, y el primer mes también pregunta. **1:** no se impide; se confirma antes de registrar (Libro de ventas, «Venta con factura» y «Registrar su factura») y el documento guarda dónde quedó la partida (`libro-de-ventas` 0016), que la ficha del libro dice siempre. **4:** la categoría no propone tipo. **3:** el recibo se recibe en bodega. **17:** el parto basta para proponer la categoría. **18:** se compara el total del documento, con IVA, contra el precio de la venta; se confirma y la ficha dice cuál es. **5:** Oficina suma `cuentas-por-cobrar.regularizaciones.crear` en la guía (107 y 114 permisos). **12 y 20:** con el mes cerrado se nombra el mes en lugar del año. **6, 8, 19, 22, 23 y 10 (parte):** textos; la muerte sin respaldo da un solo aviso, sin citar la ley (va en el reporte del contador) | Ver abajo |
| QA-21-D | Hecho (2027-01-01) | **`seguridad`:** Oficina puede tener `regularizaciones.crear` (sin `.anular` ni anular documentos del Libro); el aviso de contraseña vuelve a decir cuándo se marcó y que alguien ya entró, y el del fin del alta dice qué hacer. **`experto-ganadero`:** un aborto no propone categoría (ni por edad); anular el parto advierte que la categoría no cambia sola; si la fecha no sirve para cambiarla se dice que el parto sí quedó. **Contador:** el aviso del año solo sin Contabilidad, sin su fecha de inicio o con la factura anterior a ella; los impuestos según el régimen (también exento de IVA); crédito fiscal y retenciones por separado; «acta notarial». La liga de ganado compara la moneda, la ficha de la venta dice el mes cerrado y van los puntos bajos de texto, código muerto y TSDoc. Sin migraciones ni permisos nuevos | Ver abajo |
| QA-21-E | Hecho (2027-01-01) | **9:** en el tipo de documento de compra, cada recibo dice qué es (con FEL o de papel), lo derogado va al final en «Ya no se usan» y el recibo pide «Total del recibo». **10:** la localidad nueva propone `L-01`, `L-02`… y el ciclo, cultivo y año (`MAIZ-2027`); se pueden cambiar y, si otra persona tomó el propuesto, se guarda con el siguiente y se avisa (lo escrito a mano no se toca). El saldo inicial propone el lote «Cosecha anterior» solo con Cultivos y en un producto terminado por lotes; el título es «Datos para los impuestos»; las notas del contrato van plegadas en «Para su contador», la permuta solo si la renta es en especie y la renta contingente solo si es un porcentaje. **Ganadero, opción (b):** el parto del día del alta corrige la categoría del alta sin abrir otra. Sin migraciones ni permisos nuevos | Ver abajo |
| VISTA-96 | Hecho (2027-01-01) | Lo visto en el navegador sobre la publicación 96. El SAT-2237 y el SAT-2046 ya no dicen «escriba aquí»: el aviso nombra el mes que se declara y hay enlaces a ese período y al anterior. La lista de Ventas de ganado muestra número, fecha, comprador y total de la factura ligada, y avisa si es de otra persona u otro monto. La nota de mes cerrado dice «Su partida va en enero» (antes «está», aunque no hubiera partida). La ficha de la hembra dice «1 día» y «1 mes». Al declarar, los dos saldos van juntos, con el crédito fiscal primero. La compra pagada antes del conteo dice el aviso una sola vez y, si falta aclarar, ya no dice «No queda nada pendiente» |
| VISTA-96-B | Hecho (2027-01-01) | Remates de VISTA-96. La lista de Ventas de ganado pide los documentos ligados juntos (una pregunta entre módulos, `ganaderia.documentos_ligados`, que lee los módulos de la cuenta una vez) y los permisos una sola vez; quién ve qué no cambia. En los saldos del SAT, el enlace al mes anterior dice solo «Abrir diciembre de 2026» y el de escribir sale solo si el mes ya terminó. La ficha de la venta dice la factura una sola vez. El aviso del conteo ya no se quita comparando textos: registrar responde además `avisosSinElDelConteo`. **Texto decidido por el coordinador**, solo en la ficha: «Esta compra ya tuvo un pago: no se puede eliminar. Si hay que quitarla, se anula y queda en el historial.»; la ventana de anular y el error del servidor no cambian. Sin migraciones ni permisos nuevos | Ver abajo |
| VISTA-96-C | Hecho (2027-01-01) | Los cinco hallazgos de la segunda vista. «Registrar su factura» pide el concepto de ingreso de lo vendido sin él y el bien o servicio sale de la venta; el documento de la venta se lee entero en la tarjeta; la ficha de la compra se vuelve a pedir al anotar su pago; el cheque a nombre de otro o sin beneficiario avisa sin bloquear; y se lee «Cheque 101» una sola vez. Sin migraciones ni permisos nuevos; una ruta nueva (`GET /cuentas-por-cobrar/ventas/:ventaId/conceptos-de-la-factura`). |  |
| VISTA-96-D | Hecho (2027-01-01) | Puntos bajos de VISTA-96-C. Prueba por API: registrar la factura con un concepto de otra cuenta solo pasa el IVA pendiente a débito. Si el servidor rechaza un concepto, lo ya elegido que siga sirviendo se conserva. Al abrir se avisa del concepto inactivo con que se vendió: lo reactiva quien puede editar conceptos de ingreso; los demás lo piden. El aviso del cheque no nombra al proveedor anterior. «Venta con factura» sin concepto manda a «Registrar su factura», al Libro de ventas o a pedirlo, según lo que la persona pueda abrir. Pendientes mezclados ordenados. Sin migraciones, permisos ni rutas | Ver «Pendiente de VISTA-96-D» |
| VISTA-96-E | Hecho (2027-01-01) | Los seis hallazgos de la última vista. La venta de Ventas y cobros y su factura del Libro (de su certificación, de «Registrar su factura», la de varias ventas o la del día) son el mismo respaldo de una venta de ganado; la tarjeta dice la factura; el aviso del cheque no pone dos puntos tras «S.A.»; al corregir un pago el cheque que tenía sigue en la lista; «Venta con factura» sin concepto deja registrar si puede ser de una venta anotada, y el rechazo trae el enlace a la venta; y «no hay conceptos» dice que se pueden reactivar. Migraciones `0099` (Ventas y cobros) y `0040` (Ganadería), dos funciones `security definer`; sin permisos ni rutas | Ver «Decisiones y pendientes de VISTA-96-E» |
| VISTA-98 | Hecho (2027-01-02) | Pendientes contables de LC-DP-11 según el contador: «Pago a proveedores» va a 1.1.19 en las plantillas («Propuesta 10»); el saldo de bodega que espera la apertura se avisa aparte y se dice lo que quedó fuera de una apertura sin Inventarios; no se apaga «Compras ya pagadas» con notas sin ligar y la marca depende solo de la empresa. El rendimiento de ventas de ganado ya estaba resuelto en VISTA-96-B. Se anotó la respuesta sobre la factura de varias ventas, sin programarla. Sin migraciones, permisos ni rutas | Ver `planes-2026-12-28/restos/LC-DP.md`, «VISTA-98» |
| VISTA-98-B | Hecho (2027-01-02) | Una factura que cubre varias ventas puede respaldar varias ventas de ganado, cada una ligada a una venta distinta (respuesta del representante; Ganadería `0041`, candado por empresa al ligar, desligar, anular y marcar anulado). El rechazo dice qué hacer. Textos aprobados de las notas sin ligar y del saldo de bodega (probado: activar Inventarios, reabrir y cerrar la carga mete el saldo). Tres detalles de la vista de VISTA-96-D y E. El mensaje del rechazo quedó como lo dijo el representante; el ajuste del experto ganadero se anotó sin programar | Corregir el mensaje para arete junto con cabezas (puede trabar a quien anule las dos); una factura del Libro o una sola venta que cubre dos fincas o arete con cabezas; anulación desde la SAT con Ventas y cobros apagado no marca la venta de ganado; nota de mes cerrado y cambio de concepto; ver en el navegador. Detalle en `planes-2026-12-28/restos/QA-21-FINCA.md` y `LC-DP.md` |
| VISTA-98-C | Hecho (2027-01-02) | Remates de VISTA-98-B. El rechazo solo sugiere juntar dos ventas de ganado si son de la misma finca y de la misma forma (arete o cabezas de lote); si no, y con Ventas y cobros activo, ligar cada una a su venta. «Reflejar anulación de la SAT» avisa `documento_por_anular` como la anulación normal, así la venta de ganado dice que su documento se anuló (reproducido con prueba). La factura repetida en «Venta con factura» responde `documento_repetido` con `documentoId`. Corregido el orden de candados escrito. Comprobado que una nota de mes cerrado y conciliado sí se puede pasar a «Anticipo a proveedores». Sin migraciones, permisos ni rutas | Decisiones: con las dos juntables se conserva además «si cada una tiene su venta, ligue esa»; si no se pueden juntar y Ventas y cobros está apagado, solo se dice cuál venta la ocupa. Pendiente: factura del Libro o una sola venta que cubre dos fincas o arete con cabezas; la nota de un ejercicio anterior (solo se probó dentro del mismo año); ver el mensaje en el navegador |
| VISTA-98-D | Hecho (2027-01-02) | Los cuatro detalles de la vista en el navegador de VISTA-98. En «Venta con factura», «Usar las elegidas» desde el aviso ya no registra: vuelve al formulario con esas ventas y «Registrar la factura» pide la misma confirmación, con resumen. La lista de ventas dice cuáles no tienen cliente y no deja marcar juntas las que el servidor rechaza (sin cliente, otra caja, fiadas con contado). Si la venta ya lleva esa misma factura, responde `documento_repetido` y dice que ya quedó registrada. El saldo de bodega que quedó fuera de la apertura sale solo en su aviso, no además en «Hechos sin partida» ni en su total. Sin migraciones, permisos ni rutas | Decisiones: con ventas elegidas se ocultan renglones y pago; se sueltan al cambiar cliente, fecha o total, o con «Ninguna»; si el servidor las rechaza, se reabre la lista con ellas marcadas y el motivo. «La misma factura» es la misma autorización o la misma serie y número. Los saldos apartados son los anteriores al inicio, solo mientras haya aviso; los que tengan error o fecha posterior salen. Pendiente: verlo en el navegador (celular, claro y oscuro); en el formulario del Libro de ventas, «Usar las elegidas» desde el aviso todavía registra sin el resumen |

**Pendiente de QA-21-C**

- `contador-guatemala` confirma: 2 (textos del remanente), 4 («Suministros» o «Materia prima» para abono, semilla y medicina), 18 (si el monto se compara con IVA) y 22 (qué papel vale). El 5 y el 1 se programaron con lo ya resuelto en los diseños (CT-P4 = A y D1-i).
- **12 y 20, sin hacer del todo:** cuando nada está cerrado sigue saliendo «un año que puede estar cerrado». Quitarlo contradice lo que el contador pidió en `validacion-h7-h11-retenciones.md` y en `diseno-datos-libro-de-compras.md` §4.2; y Contabilidad no dice si el año está cerrado, así que no hay texto «El año 2026 ya está cerrado». Lo decide el contador.
- `seguridad` confirma: 5 (qué más abre `regularizaciones.crear`; por código, solo registrar la factura de una venta y leer sus tipos) y 6 (el texto nuevo del aviso ya no dice que, si no se le pidió contraseña nueva, alguien entró).
- `experto-ganadero` valida la propuesta de «Vaca» y de «Cerda» al primer parto (17).
- La nota de mes cerrado está en la ficha del documento del Libro de ventas, no en la ficha de la venta de Ventas y cobros. Una factura escrita a mano al ligarla (18) no se confirma antes: solo avisa la ficha.
- El rol Oficina de la demo no cambió (su finca es pequeño contribuyente y no sigue la lista de la guía).
- Para «después», como decidió el representante: 9, el resto de 10 y 11.
- **Hecho en LC-DP-11 (2027-01-01):** 7 (sin trabajadores no sale lo de Planilla y la puente dice cuánto falta pasar a capital), 12 «Hechos sin partida» (ya no hace falta «Volver a procesar» por el saldo inicial de bodega después de cerrar la carga) y 14, 15, 16 y 21. Si a un cliente se le enciende «Compras ya pagadas», Oficina suma `libro-de-compras.compras-pagadas.ver` y `libro-de-compras.pagos.aclarar`, y el contador enlaza «Pago a proveedores» a Proveedores (desde VISTA-98, a 1.1.19, y las plantillas ya lo traen). Detalle en `planes-2026-12-28/restos/LC-DP.md`, «LC-DP-11».
- Los cambios de pantalla no se vieron en un navegador.

**Pendiente de QA-21-D**

- Reemplaza, de lo pendiente de QA-21-C: las confirmaciones de `contador-guatemala`, `seguridad` y `experto-ganadero`, los puntos 12 y 20 y la nota en la ficha de la venta.
- La opción (b) del ganadero (parto del día del alta) quedó hecha en QA-21-E.
- Una factura escrita a mano al ligarla (18) sigue avisando solo en la ficha.
- Puntos bajos que no son de texto y quedan: `visibilitychange` en el movimiento del banco, la consulta de existencia de la venta en los tipos de factura, las pruebas de singulares y el recorrido a 390 px, y la fecha de presentación de la cuota de C en la demo.
- Los cambios de pantalla no se vieron en un navegador.

**Pendiente de QA-21-E**

- Con esto quedan hechos los puntos 9 y 10 de lo de «después». Faltan 7, 11 («Pagar de contado»), 12 («Hechos sin partida») y 14, 15, 16 y 21.
- El ciclo nuevo que sale de dividir otro («Código del ciclo nuevo») y el código de la plantación no se proponen.
- La lista de localidades o de ciclos puede no traer las que el operador no ve: la propuesta se corrige al guardar.
- Los cambios de pantalla no se vieron en un navegador.

**Pendiente de VISTA-96**

- **Decisión de producto:** bajo una compra vigente que ya tuvo un pago queda fijo «Esta compra ya tuvo un pago: se anula y queda en el historial…», que se puede leer como que ya se anuló. Es el texto acordado; se propone, solo en la ficha, «Si hay que quitarla, se anula y queda en el historial». _Resuelto en VISTA-96-B._
- La lista de Ventas de ganado pide cada documento ligado por separado; si una finca junta cientos de ventas, conviene pedirlos en una sola consulta. _Resuelto en VISTA-96-B._
- No se volvió a recorrer en el navegador.

**Pendiente de VISTA-96-B**

- Con esto queda resuelta la decisión de producto y la consulta de documentos de lo pendiente de VISTA-96.
- El «mes ya terminó» del enlace de escribir se calcula con la fecha del equipo, no con la del servidor.
- No se recorrió en el navegador (saldos del SAT, ficha y tarjetas de ventas de ganado, ficha de compra pagada).

**Decisiones y pendientes de VISTA-96-C**

- Al volver a ligar tras anular, se propone el concepto de la última factura anulada solo si es inequívoco (un único concepto de ese tipo no declarado por otra línea); si no, el del producto. No se agregó tabla para recordarlo por producto.
- Una venta con factura ligada no se puede devolver sin anularla antes; anulada, la devolución usa lo de la línea de la venta, como su partida. Por eso no se cambió la devolución para tomar el concepto de una factura anulada.
- La venta «con factura» desde el principio, sin concepto, manda a «Registrar su factura» si es una sola venta, y al Libro de ventas si es la factura del día.
- En la tanda de DTE con varias facturas no hay cheque que escoger; el aviso sale con una sola. Con proveedor nuevo, que aún no existe, no hay con quién comparar y no se avisa.
- Falta ver las pantallas en el navegador (390 px, claro y oscuro).

**Pendiente de VISTA-96-D**

- Los cambios de pantalla (aviso del concepto inactivo, conceptos que se conservan y aviso del cheque al cambiar de proveedor) no se vieron en un navegador.
- Si alguien inactiva un concepto con que ya se vendió mientras la ventana está abierta, el Libro lo rechaza sin nombrarlo; al volver a abrirla sale el aviso.
- Al cambiar de proveedor con un cheque que la lista nueva ya no trae, se pide revisarlo, sin comparar su beneficiario con el proveedor nuevo.
- El resto de los puntos bajos de VISTA-96-C queda anotado en `planes-2026-12-28/restos/QA-21-FINCA.md`.

**Decisiones y pendientes de VISTA-96-E**

- Se sigue la regla de Ganadería: un documento respalda una sola venta de ganado (que agrupa los animales que hagan falta). Por eso una factura que cubre varias ventas, o la del día, sirve a **una** venta de ganado: ligada una de sus ventas, ni la factura ni las otras. _El representante la cambió el 2027-01-02 (cada venta de Ventas y cobros puede respaldar la suya); sin programar, ver `planes-2026-12-28/restos/QA-21-FINCA.md`._
- El mismo respaldo se mira al ofrecer y al ligar, no solo al guardar la liga, así que vale aunque la factura se registre después de ligar la venta. Si antes de registrar la factura ya había una venta de ganado con la venta y no existía la factura, no hay choque posible: la factura es nueva.
- Se protege también con Ventas y cobros apagado (la pregunta se contesta igual) y cuando la otra venta de ganado es de una finca que no se ve (se rechaza sin decir cuál).
- «Venta con factura» con un producto sin concepto: el botón solo se habilita si hay ventas sin factura que puedan ser las de esa factura. Si se contesta «es otra venta», el servidor rechaza pidiendo el concepto.
- Pendiente: nada de esto se vio en el navegador (tarjeta de ganado, lista al corregir el pago, enlace «Abrir la venta», 390 px, claro y oscuro).
- Pendiente: la tarjeta dice una sola factura por venta.

## Diez preguntas para el papá

1. **¿Me presta su constancia del RTU, la hoja de la SAT? ¿La finca está a nombre suyo o de una sociedad?**
   _Decide el impuesto, si VCJ-12 lleva «IVA pendiente» y si está obligado a llevar contabilidad completa. Eso último lo confirma su contador._
2. **Cuando vende, ¿da factura siempre, a veces o nunca? ¿Dónde la hace? ¿Algún comprador le hace la factura a usted o le descuenta impuesto? ¿El precio cambia en casi cada venta? ¿Fía sin factura?**
   _«Nunca» quita VCJ-9. Si está inscrito y vende sin factura, lo revisa su contador antes de empezar._
3. **¿Cómo le pagan los compradores: efectivo, depósito o cheque? ¿Cuánto es lo más que recibe en efectivo en una venta?**
   _Fija el tope del cobro. Si recibe cheques seguido, CXC-5v entra en el primer mes._
4. **¿Compra abono, veneno o diésel con el mismo efectivo de la venta? ¿Cada cuánto?**
   _CXC-DG-G ya está programado (falta verlo en la aplicación). Si es cada semana o más, «Pagar de contado» sube al primer mes. **Respuesta del dueño (02-01-2027): solo de vez en cuando; queda para después.**_
5. **El día de pago, ¿de dónde sale el dinero: de la venta, del banco o de su bolsa? ¿Pone usted dinero propio seguido?**
   _Pagar con la venta ya queda cubierto. Si pone dinero cada semana, hay que poder anotarlo._
6. **¿Tiene cuenta de banco solo para la finca y quiere llevarla en el sistema?**
   _Recomiendo que sí. Si no, los depósitos se anotan como salida._
7. **¿Quién cobra, quién guarda el dinero, quién paga y quién podría contarlo aparte? ¿Quién es su contador? ¿Su contador presenta las declaraciones o las presenta usted?**
   _Define usuarios, permisos y quién firma las cuentas._
8. **¿Da comida como parte del pago? ¿Alguien gana sueldo fijo y además le paga por día o por tarea?**
   _Si dice que sí, PL-DESC-b sube a «antes»._
9. **¿Cuántos trabajan con usted todo el año? ¿A alguno le descuentan por orden de un juez o por pensión?**
   _Con 10 o más, PL-INTECAP. Con descuento por orden de juez, PL-EMB-1 antes de su primer pago._
10. **¿Quiénes trabajan domingos o días de asueto, además del regador y el guardián?**
    _Si son más, PL-ASU sube a «antes»._

**Las más urgentes son la 1, la 2 y la 4:** conviene tenerlas antes de empezar VCJ-9.

## FINCA-ENSAYO: hallazgos de INST-8 y del recorrido (2026-12-25)

> **Respuesta del representante del usuario (2026-12-25): hallazgos de INST-8 y del recorrido.** El alta desde cero y el circuito de la finca funcionan, y los saldos cuadran con el cálculo a mano. Entran en «antes» tres correcciones: **A1**, lista de ventas para encontrar, reimprimir y anular una venta ya hecha; **M1**, aviso al registrar un corte si la siembra no tiene presupuesto, sin cambiar la fórmula; **M7**, la nota de mano de obra de la rentabilidad sale solo si falta costo por sumar. **A2 (CXC-DG-G)** sigue condicionado a la pregunta 4: si compra seguido con el efectivo de la venta, entra antes del primer día; mientras, vale la salida manual del contador. A la guía y la hoja de alta van los roles exactos (Oficina con cuatro permisos más y sin autorizar compras; Contador con permisos de partidas y cierre, sin datos de embarazo ni embargos), las asignaciones por usuario, el cambio de contraseña, la configuración de soporte y el orden de la carga (medición con fecha anterior a la siembra, presupuesto y producción esperada antes del primer corte, conteo del efectivo el primer día y anticipos antes de contar). Lo demás se anota. Siguen pendientes el recorrido en Android contra el servidor instalado y, antes del primer cierre, el de Contabilidad. El dueño puede revertirlo. _Actualizado el mismo día: A2 se programa ya; ver la sección A2._

| Paso | Estado | Decisiones | Pendiente |
|---|---|---|---|
| DETALLES-QA | Hecho (2026-12-25), servidor y pantallas | **Representante, puntos 3 a 5:** textos de la aprobación por una sola persona (guía de alta, aviso antes de atender y error); Oficina de la demo y del alta atiende el recargo de asueto; la empresa no ve el aviso de respaldos si solo falta la copia externa. **QA:** segunda autorización, depósito (cero o negativo, «ya salió del dinero guardado», montos «Q 4,000.00»), pago en efectivo y pago anulado, fecha de ingreso, historial y motivo de la carga inicial. **Pendientes en grupo:** horas y nombre en cada aviso; el asueto de las madres no se nombra en el día. **Días:** ayuda de «Hoy no le tocaba», totales de «Días» y «Horas extra» y hoja semanal con clave y labores primero. **Respaldos:** una fecha futura es problema, solo se lee un archivo normal pequeño y `mktemp` | Anotado, sin programar: plural de la unidad («100.00 caja», pide el plural en el catálogo de unidades); la misma compra anterior avisada por Libro de compras y por Cuentas por pagar; el rechazo de la fecha de inicio sale fuera de la ventana; la oficina recibe un 403 silencioso de `planilla/conceptos`; Enlaces contables muy alto a 360 px; otros montos de mensajes del servidor sin separador de miles; separar «atender» de «corregir días» y mostrar «Se pagó aparte» en «Aprobar». Falta correr `infra/pruebas/probar-fallas-del-respaldo.sh` con el guion nuevo y ver la hoja semanal impresa |
| FINCA-ENSAYO | Hecho (2026-12-25) | **A1:** `GET /cuentas-por-cobrar/ventas` y página «Ventas» (permiso `cuentas-por-cobrar.ventas.ver`, cajas que ve el usuario, filtros de número, cliente, estado y fechas); sin exportar, totales ni enlaces desde los reportes. El número y el cliente se buscan por una parte del texto, sin tildes. Desde la ficha abierta en la lista se vuelve a la lista (los filtros empiezan de nuevo). **M1:** aviso `sin_presupuesto` al registrar el corte; la fórmula no cambia ni se bloquea. **M7:** la nota usa el mismo «pendiente» que la pestaña Costos. Sin migraciones ni permisos nuevos | Revisión de Opus (lista nueva con alcance por caja); probar «Ventas» en un navegador y en el Android; todo lo de «Se anota» |
| FINCA-MENSAJES | Hecho (2026-12-25) | **Roles:** «Copiar» abre un rol nuevo «Copia de …» solo con lo que el catálogo ofrece hoy; buscador por descripción, clave o módulo; «Marcar ver y exportar» (de lo encontrado) solo suma, sin «ver todos» ni los permisos `reservado` que dice el servidor (`planilla.embargos.ver`, `planilla.embarazo-y-lactancia.ver`). **Mensajes:** conceptos sin permiso o sin señal ya no piden crearlos; cuadrillas y bodega vacías dicen que puede faltar la asignación; la superficie útil dice «en esa fecha»; el ciclo solo ofrece las clases del cultivo (`clasesDeCiclo` del servidor); el rechazo por dinero ya contado o mes cerrado habla del anticipo o del pago. **Costos:** «Gastado», «Pasó a bodega», lo de traslados, pérdidas y cierre, y «Queda en la siembra». **360 px:** el nombre largo de la cuadrilla ensanchaba el encabezado; medido en Chromium, ya no. **Guía de alta:** «Revise en cada empresa» con las configuraciones de M4, según los módulos activos. Sin migraciones ni permisos nuevos | Probar en el Android real; ver en el navegador las pantallas nuevas (solo se midió el encabezado del día); el aviso de bodega sin asignar no está en traslados, conteos ni cajas; los sueldos salen de «Marcar ver y exportar» en FINCA-QA-MENSAJES |
| FINCA-QA-1 | Hecho (2026-12-25) | El tipo de factura sale del régimen de la fecha de emisión; el servidor lo valida y pide confirmar la factura que dice otro tipo (queda en la auditoría). Las cambiarias nunca son de contado. Los reportes deciden el IVA por el tipo de la factura. En la venta se recuerda el último tipo por empresa; en el registro del Libro, las familias que no corresponden se agrupan aparte en vez de ocultarse. Sin migraciones | Sin indicador mensual de «factura con tipo distinto al régimen» antes de declarar ni marca «por revisar con su contador» (pequeño con FACT en SAT-2046, base 700 contra 625); en ventas no se pide el IVA impreso cuando no cuadra; «exento» no es una afiliación; primario y pecuario sin separar (pide migración); confirmar la fecha de la derogación (2025-07-09 o 2025-07-31) |
| FINCA-QA-MENSAJES | Hecho (2026-12-25) | **Permisos:** el cheque pide ver chequeras y la transferencia ver cuentas, cada uno con su aviso; la ficha de la cuenta solo muestra chequeras con su permiso; «Planilla del período» pide también ver montos y ver reportes en menú y ruta. **Venta y cobro:** la forma que no admite crédito se nombra; las retenciones que no se pueden ver o fallan se avisan sin impedir el cobro; «Ventas» limita la búsqueda a 100 y al fallar quita las filas y ofrece reintentar. **Corte:** un solo aviso si faltan producción esperada y presupuesto, y dice qué hacer. **Roles:** `planilla.montos.ver` es reservado; la Oficina de la demo suma cuatro permisos (sin retenciones: la finca de la demo no lleva Libro de ventas). Sin migraciones ni permisos nuevos | Sin probar en pantalla con los 91 permisos: pagar planilla con cheque, dar anticipo en efectivo y con dinero guardado, abrir «Planilla del período», cobrar sin 403 y el descuento autorizado por el dueño |
| FINCA-QA-RESTOS | Hecho (2026-12-25) | De las notas del primer mes: aviso al guardar días a mano en descanso o asueto (se pagan sin recargo); aviso sin pago de horas extra en labor peligrosa a destajo en descanso; el pendiente de un día mixto en descanso advierte no pagar dos veces; copiar un rol dice cuántos permisos no se copiaron; «Todavía no hay cuadrillas» solo para quien ve todas las localidades y grupos; la ventana de trabajo en descanso muestra el período. Sin migraciones | **PL-ASU:** la ventana «Aprobar» no dice por qué falta el total del recargo; el envío de «Trabajo en descanso» sin prueba; no ofrece a quien se dio de baja en el período; sin ver a 360 px; con más de 12 h a destajo no se avisa; «Pagar con recargo» no revisa un medio día común a mano la misma fecha; el medio asueto propio solo se reconoce el 24 y 31 de diciembre; prueba débil de `pago-con-recargo` (falta el caso por API de labor peligrosa con 2 h extra en domingo, Q195.00); por confirmar el descanso que rota y el recargo del destajo; faltan `planilla.recargos.hora_extra_pct` y sus pantallas. **Mensajes:** marcar en bloque no dice cuántos agregó ni deshace; `GrupoDePermisosDto` no declara `reservado`; sin `inventarios.bodegas.ver` sale el aviso rojo aunque haya bodegas recientes; con bodegas asignadas inactivas el mensaje no es exacto; el aviso de bodega sin asignar falta en conteos y cajas (traslados, sin confirmar). **QA:** la factura transcrita no tiene botón de imprimir; sin probar en el Android real ni la exportación a Excel |
| PRUEBAS-MES | Hecho (2026-12-25), pruebas y textos | **Compra ya contada:** con PostgreSQL, el gasto vuelve a su monto al deshacer, marcar y asignar a la vez solo deja pasar a uno, 404 sin la localidad y desde otra empresa, la base impide anular y eliminar con Cultivos apagado, siembra cerrada, mes cerrado y compra en espera; la auditoría sin `cultivos.costos.ver` sale sin montos (prueba del filtro: hoy ningún lector general la muestra). Si el primer día abierto ya es de otro año, la ventana dice «otros ingresos»; al guardar no se da por hecha la partida. **IGSS:** reingreso (salida 31/03, regreso 10/04) y el aviso de suspensión dice que el estimado puede salir más alto. **Autorizaciones:** la frase de escribir los datos propios sale de una sola lista por acción, comparada con las reglas del servidor; el mostrador ya no la dice al aceptar una devolución. **Horas del grupo:** medio día, horas extra y jornada máxima. Las pruebas no descubrieron errores en el servidor | La segunda defensa contable del origen (`costo-dependiente.ts`) sigue sin conocer las marcas (no abre hueco: la base lo impide). El mensaje por omisión de `AutorizacionRequerida` aún dice «escriba los suyos». No se escribieron las pruebas de cliente de depósitos, pago anulado y fecha de ingreso (lógica que no cambia dinero ni permisos). «Otros ingresos» en la ventana se deduce del año del primer día abierto: una compra contabilizada ya tarde, en el año siguiente, se anunciaría igual |
| CIERRE-2 | Hecho (2026-12-25), servidor y pantallas, sin migraciones | **Montos:** la nota de la cuota mínima sin repartir no da el monto sin `planilla.montos.ver`. **Reversa:** anular la declaración reversa el ajuste con la fecha del ajuste si el mes sigue abierto; si no, el primer día abierto. **Auditoría:** `cuentas-por-cobrar.salidas-de-valores` es recurso sensible. **Recargos:** distintos de los de la boleta piden motivo (no hay tope); queda en la auditoría. **Cierre:** el monto queda fuera de la huella de la revisión. **Ya contado:** la auditoría y la lista no dan documento ni proveedor de más. **Suspensión del IGSS:** solo con `planilla.novedades.ver`. **Textos:** días de relación y base mínima, nombres del deterioro y la renta, separador de miles, enlaces de la demo de la oficina y motivo sin rótulo repetido. **Jornal dos veces:** la salida es Debe jornales por pagar, Haber el gasto de la planilla | «Ya contada» por encima del saldo pide columnas (y su permiso, decisión del representante); la revisión del mes solo cuenta las labores de las fincas que ve quien cierra, y no lo dice; un lector nuevo de `planilla.ajustes_minimos` debe exigir alcance; una siembra cerrada solo con pérdida no sale en Rentabilidad por ciclo (ni su nota); un rol sin ver grupos de pago ve «Grupo de pago: Grupo de pago» y un 403; pantallas sin ver en el navegador |
| SEMANA-QA | Hecho (2026-12-26), servidor y pantallas | De la semana recorrida en la finca: la fecha de pago y el mes del IGSS siguen al período; las fechas sacadas de un instante usan el día de Guatemala; el rechazo de un pago repetido tras anularlo dice que el dinero volvió al anularlo; **sábado de jornada normal** («Así es nuestro sábado» cuenta el día completo, migración `planilla/0163`); aviso de «aprobó y paga» antes de confirmar, sin prometer pagar con dinero ya contado; el recibo pagado lleva la fecha de entrega y el no pagado dice «Pago previsto»; avisos cortos en el día ya en planilla y en el producto sin concepto; texto del aviso del cierre por notas de un año anterior | **Sábado, paso 2** (configuración por empresa y cuadrilla, extra tras la salida, quien se va antes medido sobre el día corto), antes del primer cliente con Planilla. **Sin programar:** «Corregir el pago» y guardar el día real de entrega (antes los valida `contador-guatemala`); preguntar al contador si el libro de salarios admite saltos en los correlativos de recibo descartados; el aviso de jornales ya anotados en Cultivos llega solo al guardar y nombra «labor 1»; `current_date` en UTC en trabajadores, puesta en marcha del Libro de compras y cuadre de Inventarios, y dos fechas cortadas de un instante en pantallas; la rebaja sobre lo ya vendido del año anterior sube la utilidad nueva; marcar como inventario una nota de un año anterior sigue cargando el gasto de este año |
| DETALLES-6 | Hecho (2026-12-26), servidor, pantalla y guía, sin migraciones | **Representante del usuario (2026-12-26):** mensaje de espera al entrar (R-7); confirmar antes de reemplazar o quitar el archivo de un papel de respaldo de Ganadería; leyenda de «deducible» en CC-R1 y CC-R2; guía de instalación (sesiones y soporte tras restaurar, llave privada también si falla, recrear `caddy`); respuestas de CT-ORI-t, CT-ORI-s y «Traer de Cultivos» en sus diseños. Los lotes de Ventas (puntos 5 A a C) van en otra rama | La pantalla aún ofrece «Eliminar» en lo declarado; `documentos_por_asignar` se cierra con motivo; las órdenes nuevas de la guía no están en `probar-instalacion.sh` ni se han probado en un servidor |
| DETALLES-7 | Hecho (2026-12-27), pantalla y servidor, sin migraciones | **Recorrido en navegador:** (1) al no poder guardar, desde la pieza común (`usarFormulario`), la pantalla va al primer campo con error, lo enfoca y avisa; un error sin campo a la vista se dice en el aviso y no se repiten avisos; (2) lo escrito en libras vuelve igual (se muestra la cifra más corta que guarda los mismos kilos; las ganancias se convierten tal cual); (3) «DV-1» con numeración corrida; (4) al anular una devolución, el texto de quién autoriza lo da el servidor; (5) «Agregar varios» cuenta las filas vacías; (6) el precio de la venta de ganado se escribe y se ve por libra o por kilo, según la unidad de pesos; se sigue guardando por kilo y el total no cambia; (7) los mensajes de la API salen con fechas dd/mm/aaaa y sin ceros de relleno | Sin recorrer en el navegador; las fechas de los mensajes del servidor son siempre dd/mm/aaaa aunque la empresa use otro formato; las notas de los PDF de Planilla siguen con fechas «AAAA-MM-DD»; 849.99 lb escritas se ven como 850 (se guardan los mismos kilos); los errores que una pantalla guarda fuera de `usarFormulario` o `crearErrores` (vista previa en vivo, constancias de retención) no desplazan |
| DETALLES-8 | Hecho (2026-12-27), pantalla y servidor, sin migraciones ni permisos | **Errores en su campo y modo oscuro:** (1) la venta de ganado anterior al alta (o al último movimiento) habla de la venta, dice de qué animal y marca la fecha; (2) la compra con un arete que ya está en el hato dice cuál y marca su renglón, y cada renglón sin arete válido o sin «Qué es» se marca y enfoca en su casilla; (3) la recepción anterior a la emisión y el período incoherente marcan su campo; la pieza común abre además las secciones plegadas con botón (`aria-controls`), no solo los `<details>`; (4) en oscuro `text-tierra-500` usa `tierra-300` desde `estilos.css` (4.5 o más, con prueba), sin tocar el claro, las variantes `dark:` ni las hojas blancas; (5) venta sin animales: foco en la lista; (6) las dos ventanas de autorización de Ventas y cobros marcan usuario y contraseña vacíos; (7) devolución sin destino del sobrante: foco en las opciones y el aviso se quita al elegir; (8) anular traslado sin motivo dice lo mismo que venta y baja; (9) un número o una fecha que admite quedar en blanco se puede vaciar y guardar, y el nivel dice «Guardado en blanco»; (10) la ficha de la venta ya mostraba el total escrito y el precio en la unidad de pesos: quedó con prueba | La unidad en que se vendió no se guarda: la ficha usa la unidad de pesos actual de la empresa. El total solo se guarda si se escribe (con peso y precio por libra no se calcula). El arete repetido en una finca que quien registra no ve lo frena la base sin señalar el renglón. Sin recorrer en el navegador |
| DETALLES-9 | Hecho (2026-12-27), servidor y pantallas, sin migraciones, permisos ni rutas | **Recorrido de Ganadería:** (1) al registrar o corregir el pesaje de un lote no se pesan más cabezas que las que tenía ese día (cuentan las que entraron o salieron en él), con la cifra en el campo; en un lote por animal, quien no ve todas las fincas solo recibe un aviso, porque un animal que después se fue a otra no se cuenta; (2) el conteo cerrado dice lo «ya anotado» y quita «Dar de baja» o «Anotar como alta» cuando no queda nada, y propone solo el resto; (3) vender más cabezas de las que quedan hoy se dice en el renglón mientras se escribe y no llega a la confirmación; (4) la venta avisa del retiro de carne al marcar el animal o el lote (con `ganaderia.sanidad.ver`); la validación del servidor no cambia; (5) «Muertes del día» pide la causa desde el inicio cuando no se puede anotar sin ella (la empresa no deja nunca, o ya no queda nada hoy); (6) en una empresa sin lotes por cabezas, el vacío manda a dar de baja el animal; (7) tras registrar un reintegro de embargo, la ventana dice que ya se registró y no que falta autorizarlo | Sin recorrer en el navegador. El tope de muertes sin causa cuenta dos veces las cabezas el día en que el lote entero se traslada (ya estaba; el pesaje no). El «hoy quedan» de la venta es el saldo de hoy: una venta con fecha atrasada la sigue revisando el servidor. Para otro día que hoy, la causa de las muertes se pide desde el inicio solo si la empresa no deja anotar ninguna |
| GAN-LABOR | Hecho (2026-12-27), pantalla y servidor, sin migraciones, permisos ni rutas | **«Con los animales»** en «¿En qué se trabaja?», solo con Ganadería; guarda destino «Producción» sin siembra ni reparto, y así se reconoce al editar. Con Ganadería, «No es del campo» ya no ofrece «Producción» (un destino guardado, una sola respuesta). «Para toda la finca» manda lo de los animales a la opción nueva. Sin Cultivos la pregunta no existe y queda «Destino». «Traer las labores de Cultivos» ya no enlaza una labor con destino producción, administración o ventas. Prueba por API `planilla-labor-con-animales` | Verlo en la aplicación y en el celular. Otra producción que no sea de animales, en una empresa con Ganadería y Cultivos, no tiene respuesta propia: se contesta «Con los animales» (mismo destino). El tipo de Cultivos que no se enlazó por eso queda libre y «Traer» no lo dice |
| RECORRIDO-8 | Hecho (2026-12-27), servidor, pantallas y hoja, sin migraciones, permisos ni rutas | **Los 14 hallazgos del recorrido en celular** (`planes-2026-12-26/restos/RECORRIDO-FINCA-8.md`, con los dictámenes): compras de ganado sin factura ligada (Pendientes y revisión del mes), tarea mensual del ganado, primera planilla desde el día anotado más antiguo, factura especial remitida al contador, cliente nuevo al cobrar, «No cobre de nuevo» a la vista, precio pactado al escribir, manejo del lote sin propuesta, saldo en Q0 sin doble confirmación, recibo que dice qué falta, fecha de inicio futura, contraseña temporal, aviso del alta solo en Inicio y «Cerda: 3» | Sin recorrer en el navegador. Falta: que `seguridad` confirme el aviso del alta; cotejar el art. 52 de la Ley del IVA (contador de la finca); probar antes de enero pagar la planilla y una segunda semana. Para después: «Ya está en la contabilidad, sin factura», con motivo. La compra con solo el flete ligado no avisa; el aviso del cierre cuenta las fincas que ve quien revisa; la segunda hoja del Excel de la nomenclatura no dice aún lo del ganado |
| RECORRIDO-9 | Hecho (2026-12-28), servidor, pantallas y hoja, sin migraciones, permisos ni ajustes | **Los 6 hallazgos del recorrido 9** (`planes-2026-12-26/restos/RECORRIDO-FINCA-9.md`, con los dictámenes) y 5 defectos de barrido: aguinaldo o Bono 14 pagado de más avisa con cifra y pide motivo, pago anterior al ingreso pide motivo desde el primero, sin cierre sugerido antes del inicio, «Imprimir recibos» en la planilla, motivo de control con un toque; abono sin boleta, anular venta de cliente con nombre largo y los lotes que pasaban el tope del servidor | Sin recorrer en el navegador ni en celular. Que el agrónomo y el contador lean el párrafo del castigo de peso. Anotado: cómo cobrar el excedente sin repetir la salida de dinero (abogado y contador) |
| RECIBO-1 | Hecho (2026-12-28), servidor (prueba y un aviso) y hoja, sin migraciones, permisos, rutas ni cambios de Contabilidad | **Agroservicio sin factura electrónica:** prueba por la API de punta a punta (`agroservicio-sin-fel.api.prueba.ts`), al contado y fiado, con Q500: el recibo deja la deuda, la bodega lo recibe a Q500, la aplicación lo lleva a la siembra y el pago sale del dinero guardado; nada se cuenta dos veces y cada paso lleva su partida. No hubo que corregir el circuito. El aviso de factura especial del Libro de compras ya no afirma que la ley obliga: pide la factura y remite al contador (sigue saliendo para persona individual sin NIT en su ficha). El recuadro nombra «Destino», «Por recibir», «Completar», «Autorizar», «Crear contraseña» y el botón «Entrada» de «Movimientos» | Sin recorrer en el navegador. La bandeja de costos por asignar de Cultivos y su ventana siguen diciendo «debió emitir Factura Especial» (`cultivos/dominio/avisos-de-asignacion.ts` y `VentanaDeAsignar.vue`): que lo vea el contador. Si el vale de control de la venta sin factura queda «Con error» en una finca del régimen general, es lo ya dicho en la prueba de salida |

### Antes del primer cierre

> **Respuesta del representante del usuario (2026-12-25): alcance antes del primer cierre.** Primero van los arreglos del contador: efectivo del primer día como apertura, venta de otro mes devuelta con fecha de hoy y fecha del comprobante. Luego, dos pasos sin migración. **CIERRE-EXCEL:** exportar balance de saldos, balance general, estado de resultados, diario y mayor, con el permiso nuevo `contabilidad.reportes.exportar` (el rol Contador externo pasa a 228) y respetando las lecturas reservadas. **CIERRE-GUIADO:** Enlaces separa «Hacen falta» de «Solo si los usa», con marcas que define el contador por módulo, sin suponer rubro ni régimen, y sin bloquear; Inicio lleva a la partida de apertura con su tipo y fecha puestos; y cinco textos. La nomenclatura y los enlaces sugeridos se entregan en dos Excel que prepara `contador-guatemala` y firma el contador de la finca; CT-1p sigue pendiente (CT-P3 no cambia). El sistema no pasa solo la puente a capital. Con Contabilidad cerrada se rechaza anular recepciones, cosechas y aplicaciones de ese mes; ese arreglo va enseguida y, mientras tanto, se anula en el mismo mes. El cuadro de ventas contra contabilidad espera al segundo mes, con la suma manual en la guía. Lo demás se anota. Lo contable lo decide el contador, y el dueño puede revertir lo demás.

| Paso | Estado | Decisiones | Pendiente |
|---|---|---|---|
| CIERRE-AYUDAS (CIERRE-EXCEL y CIERRE-GUIADO) | Hecho (2026-12-25), servidor y pantallas | **Excel:** «Exportar a Excel» en balance de saldos, balance general, estado de resultados, Diario y Mayor; mismos casos de uso y filtros que la pantalla; pide `contabilidad.reportes.exportar` **y** `reportes.ver`; 10 por minuto por usuario; sobre 20,000 líneas pide un rango menor, nunca recorta. Las partidas anuladas salen marcadas y no suman. Lecturas reservadas respetadas (con prueba). **Enlaces:** cada rol dice «Hace falta» o «Solo si lo usa» y «Se usa cuando…»; el aviso cuenta las dos cifras y los movimientos que esperan una cuenta. **Apertura:** «Escribir la partida de apertura» desde Inicio y desde la revisión del cierre de la carga, con tipo y fecha puestos; no llena la cuenta de capital. **Textos:** contar, anular cobro directo, depósito (el aviso sale cuando lo escrito fuera de los recibos no alcanza y quedan recibos sin marcar), importar nomenclatura y enlace para cerrar la carga. Sin migraciones; el permiso no se reparte (los dueños lo tienen y la demo no tiene rol de contador) | Verlo en el navegador y repetir el recorrido de noviembre. Marcas, «Corriente» y Excel: hechos en CIERRE-MARCAS; anular en un mes cerrado: hecho en CIERRE-CIFRAS |
| CIERRE-CIFRAS | Hecho (2026-12-25) | Dictamen de `contador-guatemala`. **Efectivo contado al iniciar:** el `saldo_inicial` del mes en que empieza la contabilidad se asienta con la fecha de inicio, glosa «Efectivo contado al iniciar la contabilidad», y los estados lo leen como apertura (una sola condición en `condicion-de-apertura.ts`); anularlo en el mes del conteo cancela su partida; en un mes posterior (o con el mes cerrado) hace la contraria con la fecha de la anulación. **Venta de otro mes:** la mercadería entra como devolución de hoy, también con merma o salida especial. **Mes cerrado en Contabilidad:** Inventarios rechaza anular con `mes_cerrado`. **Cosecha y aplicación anuladas** con el mes abierto: fila contraria y evento con la fecha del documento. **Comprobante:** fecha de la venta y, si se anotó otro día, «Anotada el …». Sin migraciones ni permisos nuevos | El dinero guardado anterior al inicio dentro de la apertura (cambia M-2; antes de una empresa que ya operaba en el sistema); el cuadro «Libro de ventas y Contabilidad» en Cuadraturas (después del primer cierre; mientras, suma manual); fondo inicial de una caja con turnos, sin probar (antes de vender a un comercio); un `saldo_inicial` ya contado otro día del mes de inicio se corrige volviendo a contabilizar el mes; una venta anulada de otro mes con su artículo ya inactivo pide reactivarlo; si la SAT anuló un mes y se registra al siguiente, el ingreso y la mercadería quedan en meses distintos |
| CIERRE-MARCAS | Hecho (2026-12-25) | **Marcas:** las marcas y frases del dictamen de `contador-guatemala` (31 «Hace falta»); la ayuda de «Corriente» ya no manda dejar celdas vacías. **Excel:** nomenclatura y enlaces sugeridos en `docs/plantillas/`, generados desde `contabilidad/sugeridos/` y probados por API con y sin Cultivos (cero en «Hacen falta» y apertura armada). Tres archivos de enlaces: con Cultivos, sin Cultivos y otros módulos («Anticipos por liquidar» va en el principal porque Cuentas por pagar ya lo pide). **Restos:** el Excel dice sus filtros, avisa si el balance no cuadra y sigue el orden de la pantalla; el Diario cuenta las líneas antes de traerlas; la prueba del embargo mira toda la hoja (beneficiario distinto del trabajador); «puede estar» en el depósito; «Ir a cerrar la carga inicial» abre la ventana (pide también `empresas.editar`); Enlaces vuelve a contar lo que espera cuenta y «Vea cuáles» filtra. Sin migraciones ni permisos nuevos | Firma del contador de la finca (nada está firmado); que `representante-del-usuario` confirme la marca fija (no según el módulo) y los tres archivos; probar en un navegador; los movimientos que esperan cuenta solo bajan al «Volver a procesar»; queda igual que el Diario y el Mayor dan el nombre del tercero con `reportes.ver` (P-11) |
| CIERRE-PUENTE | Hecho (2026-12-25), servidor y pantallas | **Puente:** la revisión del cierre y el Inicio suman el efectivo contado el primer día al lado de lo que sacaron los módulos (misma condición que los estados, `condicion-de-apertura.ts`); se muestra aparte («Efectivo contado el primer día»); los libros no cambian. **Factura sin cartera escrita a mano:** sin liquidación y sin retención va entera a Clientes; con retención, y el recibo, siguen «con error» con su motivo verdadero. El evento del documento lleva `retencionesCentavos` (los eventos viejos no lo dicen: se toman sin retención). **Celular:** Enlaces contables cabe a 360 px; la tabla de la partida avisa que se desliza. **Carga inicial:** «Ir a cerrar la carga inicial» lleva la vista y el foco al botón (con el botón apagado, a su grupo). Sin migraciones, permisos ni rutas. | Falta verlo en un navegador (360 px y el foco). Se anota, no se programa: si el efectivo del primer día se anula en un mes posterior y se vuelve a contar, la revisión sigue sumando el primero (los estados también lo leen como apertura): el contador ajusta la puente a mano. «Decir cómo se cobró» sigue en VYC-0Lb. |
| MES-CIERRE | Hecho (2026-12-25), servidor y pantallas | **Declaración del IGSS:** presentada y pagada muestran «Cuotas y ajuste», redondeo, recargos y lo que se paga o se pagó («Total pagado», también después de anular; si los recargos cambiaron, aparte la boleta presentada); la ventana de pagar dice «Se pagará Q…» antes de confirmar (también la del ISR). **El día:** «Vino unas horas» sin la cifra ya no avisa y el texto no dice «Quítelo». **Demo de la finca:** el IGSS de cada mes se declara y se paga desde Planilla (`demo/igss.ts`); las cifras de la hoja no cambian. **Textos:** vacío de los reportes, «Ocultar la columna sin datos», doble punto del aviso de respaldos. **Hoja semanal:** cuadrilla, lugar y semana en el encabezado de la tabla (se repite en cada página) y los asuetos y medios días señalados (`GET /planilla/dias-de-cuadrilla/asuetos`, con `planilla.dias-de-cuadrilla.crear`). **Siembra cerrada:** «no entró al costo de la siembra», en singular o plural; la nota de la rentabilidad dice que trae lo acumulado; la ficha de la planilla aprobada o pagada conserva el aviso hasta que la siembra se reabra (mensaje `cultivos.siembras_cerradas_de_la_planilla`, sin tablas ni migraciones). Sin permisos nuevos | Se anota, no se programa: la compra anterior al inicio marcada en parte sigue sin poder asignar el resto (CU-5f, solo si lo usa); el rol Oficina recibe un 403 de `GET /planilla/conceptos` al abrir la ficha de una planilla, sin efecto en pantalla; verlo en un navegador (ventana de pago, hoja impresa en carta); `demo/hoja/medio-asueto.prueba.ts` («en asueto entero no sube», a pedido) falla porque la pantalla ya no propone a nadie presente en asueto (PL-ASU-QA) y el ayudante manda el día vacío |

### A2: compra pagada con el efectivo de la venta (CXC-DG-G, se programa ya)

> **Respuesta del representante del usuario (2026-12-25).** Se programa sin esperar la pregunta 4: hay capacidad libre, el día uno depende también del servidor (INST-6) y la salida manual deja viva una deuda ya pagada. La pregunta 4 solo decide si la finca lo espera para empezar: «seguido», sí; «a veces» o «nunca», no. Alcance: `diseno-dinero-guardado-salidas-y-conteo.md` §30.

_Instalado en el código (2026-12-25): servidor y pantallas. Falta verlo en la aplicación y en el recorrido._

**Cómo se hace**
- Compra **con factura**: Oficina la registra, el dueño la autoriza, y Oficina hace la contraseña. En la contraseña pulsa **«Pagar con el dinero guardado»**, revisa el monto, escribe quién recibe y registra. Imprime el comprobante y lo firma quien recibe. Todo el mismo día y antes de contar.
- No se anota además como gasto ni como «Otra cosa»: la salida queda sola, con destino «Proveedor».
- Si el dueño no pudo autorizar antes del conteo, la diferencia **no se ajusta como faltante**: se autoriza, se paga con fecha de hoy, el motivo dice el día real y se cuenta de nuevo.
- Si el pago quedó mal, el dueño lo anula en Cuentas por pagar, con fecha de hoy: el efectivo vuelve a estar guardado y la factura vuelve a deberse.
- Compra de **insumos sin factura** (abono, veneno, concentrado): **no es una salida «Gasto»**; se anota como «Recibo», según el recuadro de abajo. La salida «Gasto» queda para lo que no entra a bodega.
- Anticipo a un proveedor sin factura: «Otra cosa», con motivo y aviso al contador.
- Si el proveedor devuelve dinero, pedirlo por depósito.
- Lo que antes se anotó en «Otra cosa» como pago de factura: se anula hoy y se paga hoy desde la contraseña. Si el contador ya hizo la partida a mano, primero se reversa.

> **Si el agroservicio no le da factura electrónica** (contador, 2026-12-28)
>
> 1. **Pídala siempre, con su NIT.** Sin factura, según su régimen, puede pagar más impuesto. Si le dan un papel que dice «factura», mándele foto al contador: casi nunca vale, pero hay excepciones.
> 2. **Si solo le dan recibo o envío, guárdelo y anótelo una sola vez:** Libro de compras, «Registrar factura», tipo **«Recibo (sin FEL)»**. En la línea, encienda **«Inventario (entra a una bodega)»** y, en «Destino», elija «Cuentas por pagar». Si no trae número, ponga la fecha: R-20270203.
> 3. **Recíbalo en la bodega** (Inventarios, «Por recibir»). Cuando lo use, anótelo en Cultivos, «Aplicaciones»: así llega al costo de la siembra.
> 4. **Si pagó en el momento,** haga ese mismo día, en Cuentas por pagar: «Completar», «Autorizar» (el dueño), «Crear contraseña» y «Pagar con el dinero guardado». **Si quedó fiado,** déjelo así: el sistema recuerda la deuda. Páguelo desde ahí cuando toque.
> 5. **No lo anote también** como «Gasto» en Dinero guardado ni con el botón «Entrada» de Inventarios, «Movimientos»: saldría doble.
> 6. **Si después le dan la factura,** abra el recibo en Libro de compras (o el filtro «Recibos sin factura») y pulse **«Ya me dieron la factura»**. No la registre como factura nueva. Debe venir a nombre y NIT de la finca y por el mismo total; si no, avise al contador.
> 7. Cada mes, el contador revisa los documentos de tipo «Recibo».

### Rol Oficina, conteo del efectivo y mensajes (QA del 2026-12-25)

> **Respuesta del representante del usuario (2026-12-25).** Oficina suma cinco permisos: ver chequeras, ver reportes de planilla (sin exportar), ver retenciones recibidas, ver descuentos y pagar anticipos. No recibe conteo mientras guarde el dinero, ni ajustes de conteo nunca, ni precio ni descuento: el precio lo pone el dueño. **Quien guarda el efectivo no lo cuenta.** «Marcar ver y exportar» deja de marcar los sueldos, porque ese permiso también deja escribirlos. Se corrigen los mensajes que señalan el permiso equivocado, el menú que lleva a un «no tiene permiso», el crédito que desaparece sin explicación, las retenciones que fallan en silencio, el aviso del corte y el filtro largo de «Ventas» (paso FINCA-QA-MENSAJES, sin migraciones). El dueño puede revertirlo.

**Quién cuenta el efectivo**

| Quién guarda | Quién cuenta | Quién ajusta | Permisos |
|---|---|---|---|
| Oficina (así se arma el alta) | Dueño | La segunda persona con acceso total, con su usuario: quien contó no ajusta. Solo si no hay otra, el dueño, y el reporte lo marca como hecho por una sola persona | Ninguno más |
| Dueño | Oficina | Dueño | Sumar a Oficina `cuentas-por-cobrar.conteos-de-valores`: ver, crear |
| Cualquiera de los dos, y hay un familiar o encargado de confianza (**lo mejor**) | Esa persona, que no ve el saldo | Dueño | Rol «Cuenta el dinero»: `cuentas-por-cobrar.conteos-de-valores`: ver, crear. Nada más |

- Lo decide la pregunta 7. Se cuenta el primer día y una vez por semana, después de anotar los anticipos y las salidas. Quien guarda el dinero puede estar presente, pero no cuenta ni escribe el monto.
- `ajustes-de-conteo.crear` es solo de quienes tienen acceso total; nunca de Oficina. No se presta «por un rato»: si se le quita a otra persona, el dueño puede quedar 30 días sin poder ajustar lo que él mismo contó.
- Si hay un segundo usuario con acceso total, él ajusta lo que el dueño contó, y al revés.

**Quién hace lo que Oficina no puede**

| Tarea | Quién |
|---|---|
| Cambiar el precio normal de un producto | Dueño, en Productos; conviene tenerlo cerca del mercado |
| Vender por debajo del precio | Oficina pone el descuento y el dueño lo autoriza en esa misma venta (quien tenga «escribir precio» escribe el precio y la rebaja pide la misma autorización) |
| Anular un corte, y anotar el presupuesto o la producción esperada | Dueño, antes de vender esa cosecha |
| Corregir, anular o perdonar un anticipo; anotar lo que el trabajador devuelve | Dueño |
| Revisar «Registrado y pagado por la misma persona» | Dueño, cada mes |
| Bajar reportes de planilla a Excel | Dueño o contador |

Si el papá dice que Oficina cierra el trato con el comprador, se le suma `cuentas-por-cobrar.ventas.escribir-precio` y **no** `productos.editar` (M3, 2026-12-27): escribe el precio al vender y bajarlo sigue pidiendo al dueño.

### Guía y hoja de alta

**Roles.** La pantalla solo tiene casillas (H1): es molesto, pero se hace una vez. Después de armar cada rol, comparar lo guardado contra la lista.

**Rol Oficina** (**107** permisos; módulo, y luego recurso: acciones). Entrar una vez con él a «Registrar factura», «Asistencia del día» y la ficha de planilla: esa combinación no se ha probado. No lleva `cuentas-por-pagar.documentos.autorizar`, para que quien registra y paga no autorice. Si la pregunta 7 dice que la dueña no entrará a autorizar, a Oficina le hacen falta **dos** permisos, `cuentas-por-pagar.documentos.autorizar` y `cuentas-por-pagar.documentos.autorizar-propios` (con uno solo no puede autorizar lo que ella registró): se pierde la segunda persona, y eso lo decide la dueña. Tampoco lleva `cuentas-por-pagar.pagos.anular` ni `pagos.efectivo-sin-bancarizar`: los usa el dueño. `pagos.pagar-en-efectivo` y `salidas-de-valores.crear` (los dos están en la lista) son los que ofrecen «Pagar con el dinero guardado».

- `bancos`. bancos: ver; **chequeras: ver;** cheques: emitir, ver; conceptos: ver; cuentas-bancarias: ver; movimientos: ver; notas: crear, ver; saldos-por-cuenta: ver; transferencias: ver.
- `clientes`. crear, editar.
- `cuentas-por-cobrar`. cajas: ver; cobros: crear, depositar-efectivo, directo, ver; documentos: ver; dte: transcribir; formas: ver; medios-de-pago: ver; pagos: recibir; productos: ver; **regularizaciones: crear;** reportes-de-cartera: ver; reportes-de-ventas: ver; salidas-de-valores: crear, ver; ventas: crear, credito, retrofechar, vender-control, vender-sin-turno, ver.
- `cuentas-por-pagar`. contrasenas: crear, ver; documentos: registrar, ver; pagos: emitir, pagar-en-efectivo, ver; reportes-de-saldos: ver.
- `cultivos`. ciclos: ver; cosechas: crear, ver; labores: ver; **rubros: ver; tipos-de-labor: crear, ver.**
- `inventarios`. **articulos: crear,** ver; **categorias: ver; unidades: ver;** bodegas: ver, ver-todas; costos: ver; existencias: ver; recepciones: crear, ver.
- `libro-de-compras`. conceptos-de-gasto: ver; documentos: crear, ver; libro: ver; periodos: ver; combustibles: ver.
- `libro-de-ventas`. conceptos-de-ingreso: ver; documentos: ver; **retenciones: ver**.
- `parcelas`. parcelas: ver.
- `planilla`. **anticipos: pagar;** conceptos: ver; **cuadrillas: crear, editar, ver;** **horarios-cortos: anular, crear, ver;** **descuentos: ver;** **dias-de-cuadrilla: crear, editar, ver;** grupos-de-pago: ver, ver-todos; **labores: crear, ver;** montos: ver; novedades: crear, ver; pagos: pagar, ver; planillas: calcular, crear, ver; precios-de-labor: crear, ver; puestos: ver; **reportes: ver;** trabajadores: crear, ver.
- `proveedores`. crear, editar.
- `terceros`. crear, editar, ver.
- `empresas`. ver; localidades: ver.

Con `articulos.crear`, `categorias.ver` y `unidades.ver`, Oficina registra un insumo nuevo para recibirlo; no edita ni elimina artículos, ni crea categorías.

**El abono lo aplica el caporal y, si no hay, la dueña.** Oficina no lleva ese permiso: quien compra, recibe y paga no da además la salida. Solo si la dueña no entrará al sistema, sume a Oficina `cultivos.aplicaciones` (ver, crear), y la dueña cuenta la bodega cada mes.

Oficina crea la labor, dice en qué se trabaja, agrega la forma de pago y pone el precio. Corrige los días del caporal y anota el que se olvidó. No edita ni elimina labores, y no aprueba la planilla.

Oficina fija desde Cuadrillas el horario corto de la semana (p. ej. el sábado de medio día), antes del primer día que se anote.

La hoja semanal en blanco puede salir en dos páginas: imprímala por los dos lados. Los renglones vacíos son para quien llegue y no esté en la lista.

Oficina encuentra y reimprime una venta en «Ventas», pero no la anula (no lleva `cuentas-por-cobrar.ventas.anular`): la anula el dueño y, si hay otra persona con acceso total, ella lo autoriza.

No lleva `conteos-de-valores` (salvo que el dueño guarde el dinero), `ajustes-de-conteo`, `productos.editar`, `ventas.descontar`, `cosechas.anular` ni `reportes.exportar` de Planilla.

**Con animales,** a Oficina se le suma: ver animales y lotes (`ganaderia.animales.ver`, `ganaderia.lotes.ver`), ver y crear compras y ventas (`ganaderia.compras.ver` y `.crear`, `ganaderia.ventas.ver` y `.crear`) y ligar la venta (`ganaderia.ventas.ligar`); la factura de una compra ya guardada y la carta de venta las liga la dueña (con animales, Oficina queda en **114** permisos). Al Caporal que cuida animales: `ganaderia.animales.ver`, `ganaderia.lotes.ver`, ver y crear `pesajes`, `sanidad` y `reproduccion`, y `ganaderia.muertes.crear`; **sin** `ganaderia.bajas.crear`. Al Contador externo, que hace la partida del ganado cada mes: `ganaderia.reportes.ver` y `.exportar`, `ganaderia.animales.ver`, `ganaderia.lotes.ver`, `ganaderia.compras.ver`, `ganaderia.ventas.ver`, `ganaderia.bajas.ver`, `ganaderia.conteos.ver` y `ganaderia.periodos.ver` (9 más: **237** con animales); nada de crear, editar, ligar, anular, cerrar ni forzar. Sin esto, Ganadería no les aparece.

**Rol Caporal** (3 permisos). Si además aplica abono, sumar el de aplicar insumos, `inventarios.bodegas.ver` y el acceso a la bodega.

- `planilla`. dias-de-cuadrilla: ver, crear, editar.

**Rol Contador externo** (228 permisos: los 224 de INST-8 y 4 más, el último `contabilidad.reportes.exportar`; con animales, 237: sumar los 9 de «Con animales», arriba; comparar lo guardado contra la lista). Revisado por `contador-guatemala` el 2026-12-25. Sin datos de embarazo ni embargos. No paga, no cobra, no saca ni cuenta dinero, y no anula pagos. No reabre meses ni cierra la carga inicial: lo hace el dueño, a pedido suyo y con motivo.

- `empresas`. ver, exportar; carga-inicial: ver-cierres, exportar; tipos-de-localidad: ver, exportar; localidades: ver, ver-todas, exportar; departamentos: ver, exportar; inmuebles: ver, exportar.
- `terceros`. ver; clientes: exportar; proveedores: exportar; categorias-de-proveedor: exportar.
- `bancos`. bancos: ver, exportar; cuentas-bancarias: ver, exportar; movimientos: ver, exportar; saldos-por-cuenta: ver, exportar; notas: ver; transferencias: ver; saldos-iniciales: ver, exportar; chequeras: ver, exportar; cheques: ver; cheques-caducos: ver, exportar; conciliaciones: ver; conceptos: ver, exportar; flujo-de-efectivo: ver, exportar; intereses: ver, exportar; formatos-de-cheque: ver; correlativos-de-cheques: ver, exportar; solicitudes: ver, exportar; consumos-por-documentar: ver, exportar.
- `libro-de-compras`. conceptos-de-gasto: ver, exportar; combustibles: ver, exportar; vigencias-de-combustible: ver, exportar; documentos: ver; libro: ver, exportar; retenciones: ver, exportar; periodos: ver; analisis-de-compras: ver, exportar.
- `cuentas-por-pagar`. documentos: ver; saldos-iniciales: ver, exportar; contrasenas: ver; pagos: ver; reportes-de-saldos: ver, exportar; cheques-de-apertura-anulados: ver; retiros: ver; reportes-de-pagos: ver, exportar; reportes-de-control: ver, exportar; condiciones: exportar.
- `inventarios`. unidades: ver, exportar; categorias: ver, exportar; articulos: ver, exportar; bodegas: ver, ver-todas, exportar; existencias: ver; costos: ver; metodo-de-costeo: ver; recepciones: ver; saldos-iniciales: ver, exportar; cierres: ver; ajustes: ver; conteos: ver; deterioros: ver; reportes: ver, exportar; autorizaciones-del-libro: ver.
- `parcelas`. tipos-de-parcela: ver, exportar; parcelas: ver, exportar; contratos: ver, exportar; rentas: ver; reportes: ver, exportar.
- `libro-de-ventas`. conceptos-de-ingreso: ver, exportar; documentos: ver; retenciones: ver; libro: ver, exportar; reportes: ver, exportar.
- `contabilidad`. inicio: ver, exportar; cuentas: ver, exportar, crear, editar; enlaces: ver, exportar, editar; partidas: ver, crear, contabilizar, reversar, en-cuentas-de-control; hechos: ver, resolver, reprocesar; periodos: ver, cerrar; reportes: ver, exportar; impresiones: ver.
- `cuentas-por-cobrar`. ventas: ver; regularizaciones: ver; cajas: ver, ver-todas, exportar; turnos: ver; arqueos: ver; movimientos: ver; medios-de-pago: ver, exportar; conceptos-de-caja: ver, exportar; productos: ver, exportar; menus: ver; formas: ver, exportar; numeraciones: ver, exportar; auditoria: ver; costos: ver; reportes-de-ventas: ver, ver-control, exportar; documentos: ver; cobros: ver; castigos: ver; salidas-de-valores: ver; conteos-de-valores: ver; saldos-iniciales: ver, exportar; reportes-de-cartera: ver, exportar.
- `cultivos`. rubros: ver, exportar; tipos-de-labor: ver, exportar; jornaleros: ver, exportar; cultivos: ver, exportar; datos-de-insumos: ver, exportar; plantaciones: ver, exportar; ciclos: ver, exportar; labores: ver; aplicaciones: ver; asignaciones: ver; repartos: ver; cosechas: ver; perdidas: ver; cargos-por-depreciacion: ver; costos: ver; reportes: ver, exportar.
- `planilla`. parametros: ver; datos-patronales: ver; conceptos: ver, exportar; fiestas-locales: ver, exportar; asuetos-de-empresa: ver, exportar; montos: ver; puestos: ver, exportar; grupos-de-pago: ver, ver-todos, exportar; trabajadores: ver, exportar; planillas: ver; novedades: ver, exportar; pagos: ver; declaraciones: ver; reportes: ver, exportar; descuentos: ver, exportar; retenciones: ver; saldos-iniciales: ver, exportar; cuadrillas: ver, exportar; jornadas-de-cuadrilla: ver; labores: ver; precios-de-labor: ver; dias-de-cuadrilla: ver.

**Permisos temporales del contador (4).** Se dan directos al usuario, no al rol, y se quitan después del primer cierre. La hoja de alta lleva quién los quita y la fecha.
- `contabilidad.inicio`: editar, importar.
- `contabilidad.cuentas`: importar.
- `contabilidad.enlaces`: importar.

Si la apertura se vuelve a armar al instalar VCJ-12, `inicio.editar` sigue hasta entonces.

**Solo si él presenta las declaraciones (pregunta 7).** Se suman al rol; mientras tanto, esas marcas las pone el dueño.
- `libro-de-compras`. periodos: declarar; libro: emitir; retenciones: constancias.
- `libro-de-ventas`. libro: emitir; retenciones: constancias.

**Nunca:**
- `cuentas-por-pagar.pagos`, salvo ver.
- `libro-de-compras.retenciones.enterar` y `libro-de-ventas.isr-mensual.pagar`.
- En `cuentas-por-cobrar`: `cobros`, salvo ver; `salidas-de-valores.crear` y `.anular`; `conteos-de-valores.crear`; `ajustes-de-conteo.crear` y `.anular`.

**Después del primer cierre, si él imprime los libros:** `contabilidad.impresiones.imprimir`. Antes no, porque vuelve definitivos los meses.

**Saldos de planilla y primera planilla (PL-20a-1).** Van a la hoja de alta; el detalle en
`docs/guias/planilla-saldos-iniciales-y-primera-planilla.md`.

- En cada saldo inicial, los **días suspendidos** desde diciembre y desde julio: `0` si no hubo; vacío es que nadie lo revisó.
- La **primera planilla empieza el día de inicio de la empresa** (1 al 3 de enero), no el 28 de diciembre.
- La **segunda mitad del aguinaldo de 2026** se carga como pendiente del período anterior y se paga a mano **antes del 31 de
  enero de 2027**.

**Quién hace cada cosa en la carga**

| Paso | Quién |
|---|---|
| Fecha de inicio, datos fiscales y saldos iniciales | Dueño |
| Contar el efectivo del primer día | Quien **no** lo guarda; si lo guarda Oficina, el dueño |
| Explicar la diferencia como «Saldo inicial» | La segunda persona con acceso total, no quien contó |
| Nomenclatura, enlaces, apertura y partidas | Contador |
| Cerrar la carga inicial | Dueño, con el contador presente: solo el dueño ve la revisión previa y sube el balance firmado |
| Resolver pendientes y cerrar el mes | Contador |
| Reabrir un mes | Dueño, con motivo |

**El primer cierre exige:** VCJ-12 instalado, con la regla de CXC-DG-G si ya se usa; el mes terminado; los meses anteriores cerrados; y los enlaces firmados por el contador.

**Antes de cerrar el primer mes (contador)**

El cierre pide un motivo, pero no bloquea: leer las diferencias antes de cerrar.

1. Si la finca es del régimen general del IVA, las ventas sin factura **ya hacen su partida sola** (ingreso, y el IVA en
   2.1.30 IVA pendiente de documentar): **no asentarlas a mano**, saldrían dos veces. Hace falta la cuenta 2.1.30 y su
   enlace; ese saldo no es un impuesto aplazado: la mercadería se declara en el mes de la entrega y, si es un servicio,
   en el mes en que se factura o, sin factura, en el que se cobra. Si una de esas ventas se factura después, **lígela**:
   al registrar la factura (en el Libro, en la bandeja o en «Venta con factura») el sistema pregunta si es esa venta;
   conteste «Sí». La partida, la deuda y la bodega quedan bien solas: **no asiente nada a mano**. El pequeño
   contribuyente también liga, contestando «Sí»; no lleva partida. Para desligarla, anule la factura.
   - **Factura de un mes posterior a la entrega:** si es mercadería, deje como mes del impuesto el de la entrega; si ese
     mes ya se declaró, el contador ve si rectifica.
   - **La partida no siempre se hace sola:** revise los hechos «Con error»; si el IVA no coincide, o si la venta fue de
     combo o con tarjeta, lo resuelve el contador.
   - **Lo que no se puede ligar** va con destino «Sin cartera» (Clientes contra Ventas e IVA débito) y este asiento,
     **con la misma fecha de la factura**, Haber Clientes por el total (permiso «Mover a mano cuentas de control»):
     pagadas y fiadas juntas, de varias cajas o con una cuenta castigada, Debe Ventas e IVA pendiente; con devolución, lo
     mismo solo por lo facturado; anterior a la inscripción, Debe Ventas por el total. Esas ventas no se anulan ni se
     devuelven desde Ventas sin el contador.
   - **Entregada después de la factura:** anule la venta y use «Venta con factura»; **no** va «Sin cartera».
   - **Factura registrada sin ligar:** si ya tiene cobros, quítelos primero. Si el mes sigue abierto y sin declarar, es
     mejor eliminarla que anularla (si no, anúlela por error al registrarlo); después regístrela contestando «Sí».

   Si el contador ya había pagado ese IVA desde 2.1.30, corrige con Debe 2.1.13 / Haber 2.1.30; si la venta es anterior
   al arranque de Contabilidad, comprueba que la apertura traiga ese IVA en 2.1.30. Si la finca está inscrita y vende
   sin factura, el contador suma el Libro de ventas y el reporte «Ventas de control» y lo compara con las ventas de la
   contabilidad antes de declarar: anotarlas aquí no reemplaza la factura.
2. El tipo de persona (individual o jurídica) está declarado en los datos fiscales.
3. El efectivo se contó el primer día, no antes de la fecha de inicio (Contar, Explicar la diferencia, Saldo inicial).
   Contado en el mes en que empieza la contabilidad, entra con la fecha de inicio al inventario inicial y al efectivo al
   inicio del flujo; uno de un mes posterior queda con su fecha y lo revisa el contador. Si se contó mal, anular el ajuste
   y contar de nuevo, **en el mismo mes**: en un mes posterior la anulación no cambia el mes del conteo (se hace la
   contraria con su fecha, y el conteo nuevo queda con la suya). El contador no digita Caja en su apertura: quedaría doble (se ve en Cuadraturas y se anula esa línea).
4. Los enlaces contables están completos.
   Si hubo que recontarlo en un mes posterior por otro monto, la diferencia queda en la puente: el contador la pasa a
   capital. Entre el día 1 y el día del conteo, Cuadraturas puede mostrar una diferencia; a fin de mes ya no debe estar.
5. La puente de apertura se pasó a capital **después de contar**, con **una partida de tipo Apertura** (Debe puente,
   Haber capital). Si ya la había hecho antes de contar, agrega otra, también de tipo Apertura, solo por lo contado. No
   usar una partida de Diario: el inventario inicial mostraría la puente en lugar del capital.
6. No quedan movimientos «con error». Al marcar uno como resuelto, anotar el número de la partida. Una factura con
   venta de un activo fijo no se repite: su saldo se pasa de «Cuentas por cobrar (otras)» a Clientes.
7. Probar en el ensayo un depósito o una factura de un mes anulados en el siguiente.

**Planilla pagada en efectivo antes de su mes (cada cierre, contador)**

Si una planilla se entregó en un mes y termina en el siguiente (semana del 28/12 al 03/01 pagada el 31/12), el pago queda
en el primero y el costo y la deuda en el segundo: al cierre, «Sueldos por pagar» queda con saldo deudor y el costo no
incluye los días trabajados del mes. La pantalla de pagar lo avisa. Antes de cerrar ese mes, el contador:

1. Reconoce lo devengado por los días trabajados del mes: Debe la cuenta del costo, Haber Sueldos por pagar.
2. Pasa el saldo deudor que quede en Sueldos por pagar a Anticipos a empleados.
3. Revierte las dos partidas con fecha del día 1 del mes siguiente.

No se cambia la fecha del pago (la caja baja el día real y el ISR retenido se cuenta por esa fecha) ni la de la planilla.

**Devolver por transferencia una venta anulada**

Si se anula una venta cobrada en efectivo sin turno de caja y el dinero se devuelve por transferencia, Oficina anota en
Bancos la nota de débito con el concepto que el contador enlazó a la cuenta del dinero guardado. Sin esa nota, la
cuadratura muestra la diferencia.

**Factura anulada en la SAT al mes siguiente**

Si se registra la anulación en un mes distinto del que dice la SAT, Clientes no cuadra en el primero por el total de la
factura y se arregla en el segundo. El mayor está bien. Registrar las anulaciones dentro del mismo mes.

**Anular algo de un mes anterior**

- Venta: el mes de la venta no cambia. El ingreso se revierte y la mercadería entra como devolución con la fecha de hoy,
  esté cerrado o no ese mes.
- Cosecha y aplicación de insumos: con su mes abierto, el costo y la contabilidad se revierten con la fecha del
  documento. Cuándo se anuló queda en el documento y en la auditoría.
- Con el mes **cerrado en Contabilidad** (o en Inventarios) no se anula. Lo que se hace depende de quién hizo el
  documento:
  - Cosecha, aplicación y lo demás que ordenó otro módulo: pida reabrir el mes (donde esté cerrado), anule y vuelva a
    cerrarlo. Un ajuste de existencia no corrige el costo de la siembra. Si el mes está cerrado en definitivo, consulte
    al contador antes de corregir (CU-CT-k).
  - Documentos propios de bodega (recepciones y demás): pida reabrir el mes o corrija la existencia con un ajuste de
    este mes.

**Usuarios**

- A Oficina y al caporal se les asigna la **localidad** y al caporal, además, el **grupo de pago** (H3, M5). No se hace en el usuario, sino con el botón **«Accesos»** de Localidades y de Grupos de pago, cuando ya existe el registro. La caja «Venta directa» la ven todos y Oficina ya ve todas las bodegas y grupos: no se asignan. Si el caporal no ve ninguna cuadrilla, le falta su localidad o su grupo de pago.
- La contraseña que una persona le pone a otra es temporal. Al entrar, el sistema pide cambiarla; mientras tanto, esa persona no puede usar la aplicación ni autorizar. Cada quien la cambia el primer día, delante de quien la creó. Si al entrar no se la pide, o la que le dieron no le sirve, avise a la dueña: otra persona pudo usarla.

**Configuración que pone soporte (M4)**

- `cultivos.jornales.origen = planilla` y `cultivos.jornales.origen_desde` con la fecha de inicio.
- `cultivos.jornales.factor_de_cuotas_patronales`, si la empresa está inscrita en el IGSS o en trámite: **10.67** si paga solo IGSS, **11.67** si además paga IRTRA o INTECAP, y **12.67** si paga los dos. Debe coincidir con los Datos patronales (paso 4), y lo confirma el contador. Se pone aunque todavía no haya afiliados: solo cuenta para quienes lo estén. Sin él, la siembra dice «Falta el porcentaje de cuotas patronales» mientras haya días sin pagar. `cultivos.jornales.factor_de_prestaciones` no se toca: se toma de Planilla.
- `cuentas-por-cobrar.cobros.tope_directo` **no lo pone soporte**: lo fija la dueña en «Controles de ventas y caja» (paso 5). Solo si ya se crearon las dos personas con acceso total lo pone soporte en Configuración, con el monto que la dueña dio por escrito y el motivo «Monto fijado por {nombre}, dueña, el {fecha}».
- `inventarios.ajustes.aprobar_lo_propio` queda en «no»: se enciende solo si lo lleva una sola persona, con motivo escrito.
- `planilla.aprobacion.misma_persona`: «¿Una sola persona lleva y aprueba la planilla?». «Sí», con motivo, solo si es el dueño o representante legal y es el único que aprueba (y entonces `planilla.planillas.aprobar` no se da a un empleado). Con dos personas, «No»: una la prepara y la otra la aprueba.
- El recargo por trabajar en descanso o asueto lo atiende **Oficina** (y calcula); la dueña aprueba. El caporal anota días pero no atiende, porque no ve montos. Sin oficina, atiende el dueño, con la opción anterior.
- `planilla.anticipos.vales_del_periodo` encendida si la finca descuenta el anticipo completo en la planilla de esa misma semana (`diseno-planilla.md`: las fincas con jornaleros la encienden). Viene apagada y, sin ella, el anticipo se reparte en cinco planillas o más.
- Autorizarse con la propia contraseña no es un hueco: solo se permite en un negocio de una sola persona y queda en la auditoría.

**Cuál hoja usar.** Si la finca **empieza de cero** (sin gente, sin nomenclatura anterior), use «Alta de una finca que empieza de cero». Si **ya tiene gente** y siembras de varios años, use «Alta de una finca con gente». La configuración de soporte y los usuarios, arriba, valen para las dos.

#### Alta de una finca que empieza de cero (PLANTILLA-FINCA-2, corregida en ALTA-CERO, 2026-12-28)

Inicio: **1 de febrero de 2027** (1 de marzo si falta contador o RTU). El 31 de diciembre se cuenta en papel y se firma: maíz, animales, insumos, efectivo, banco, lo que debe y le deben; se cuenta de nuevo el día de inicio. Los ejemplos son con maíz; el limonar que da en alquiler no es siembra de la finca (sin ciclo ni cosecha), y el tabaco no se abre mientras no se siembre.

**Quién es quién.** *Soporte* es quien instala el sistema. *Dueña* es quien manda en la finca. *Segunda persona* es otro usuario con acceso total (familiar o socio). *Contador* es el contador de la finca. No hace falta saber contabilidad: lo que la pide está marcado «Contador».

**Tenga a la mano antes de empezar:** el RTU; nombre y NIT del inquilino, del dueño de la tierra que se toma y de quien compra maíz y animales; el banco, el número de cuenta y el saldo de ese día; las medidas de cada parcela y la fecha en que se sembró el maíz que está en el campo.

| # | Paso | Quién |
|---|---|---|
| 1 | Encender los módulos: Clientes, Bancos, Libro de compras, Cuentas por pagar, Inventarios, Parcelas, Libro de ventas, Contabilidad, Ventas y cobros, Cultivos, Planilla y Ganadería | Soporte |
| 2 | En la empresa: **«Fecha de inicio»** y **«Datos fiscales»** según el RTU: régimen de IVA, régimen de ISR, tipo de persona y **«¿Lleva contabilidad completa?»**. En Configuración, el origen de los jornales «De Planilla», desde la fecha de inicio, y en «Especies que maneja la empresa» **Bovinos y Cerdos** («Cerdos» no viene marcado). El destete de los cerdos ya viene en 28 días. El porcentaje de cuotas patronales, solo cuando esté inscrita en el IGSS o en trámite | Dueña; Soporte, la configuración |
| 3 | **Localidad** con su departamento. **Antes de que se los pidan:** en **Clientes**, el inquilino y quien compra; en **Proveedores**, el dueño de la tierra; en **Bancos**, primero el banco y después la cuenta, con su número. El saldo del banco se carga en el paso 14 | Dueña |
| 4 | **Planilla configurada y sin gente.** «Datos patronales»: actividad **Agrícola** e inscripción en el IGSS **tal como esté** (no marque «inscrita» si no lo está). Si no paga IRTRA, pulse «No lo paga» antes de guardar. No se crean trabajadores, puestos, cuadrillas, labores, saldos iniciales ni planilla de prueba. Lo ya pagado del maíz se anota en el paso 9 | Dueña |
| 5 | **PRIMERO el tope; después la segunda persona.** En «Controles de ventas y caja», fije lo más que de verdad recibe en efectivo en una venta; si vende animales, piense en el precio de uno (de fábrica es Q0.00: con ese tope, todo cobro en efectivo pide la contraseña de otra persona). **Después** cree a la segunda persona con acceso total y a los demás usuarios; cada quien cambia su contraseña al entrar. Si el tope se quiere subir cuando ya existe la segunda persona, lo autoriza ella, y quien se creó hace menos de 30 días no puede autorizarlo: entonces lo pone Soporte en Configuración, con el monto que la dueña dio por escrito. **El tope también vale para usted:** si cobra más en efectivo, lo autoriza otra persona que pueda cobrar (la segunda persona u Oficina). Si nadie más puede cobrar, se autoriza con su propia contraseña y queda marcado. El familiar que ayuda sin paga ni horario no se registra. **Después de los usuarios,** con «Accesos» se asigna la localidad a Oficina y al caporal, si los hay | Dueña |
| 6 | **Parcelas**, propias y tomadas. A cada una, su superficie medida. **Solo a la del maíz** se le pone uso: pestaña «Usos», «Cambiar uso», «Cultivo anual». **La medición y el uso se fechan el día de la siembra o antes** (la pantalla propone hoy: cámbielo). **Al limonar no le ponga uso:** lo pone solo el contrato del paso 7 y lo quita al terminar | Dueña |
| 7 | **Las rentas de tierra** (abajo): los contratos, el concepto de ingreso «Renta de tierra cobrada» y el producto «Renta de tierra». El enlace contable se hace en el paso 12 | Dueña |
| 8 | **Inventarios.** Bodega; en «Categorías», «Cosecha»; el artículo **«Maíz»** por quintal, de tipo **«Producto terminado»**, con **«Maneja lotes»** (la categoría no propone tipo: se elige en «¿Para qué es?»). En «Política de costeo», elija «Promedio ponderado» o «PEPS» según diga el contador, pulse **«Guardar método»** y confirme, **antes del primer movimiento**. El maíz ya cortado entra como existencia inicial, con lo que costó producirlo. **Cree también la categoría «Insumos»**, de tipo **«Suministros»**, y los que use (abono, semilla, medicina), con su unidad: si después llega uno nuevo, Oficina puede crearlo | Dueña, con lo que diga el contador |
| 9 | **Solo si queda maíz en el campo** el día de inicio: en la ficha del cultivo «Maíz», «Editar productos», ligue el artículo del paso 8. En «Ciclos», «Nuevo ciclo», clase «Anual (una siembra, una cosecha)», con su fecha de siembra y la «Producción esperada» solo de lo que falta. En su ficha: «Registrar siembra», el presupuesto y «Anotar lo ya gastado» (solo la parte de lo que falta). Cada quintal está en un solo lugar: en el campo, en bodega, por cobrar o ya cobrado | Dueña |
| 10 | **Animales.** Potreros con su uso y productos sanitarios. **Las novillas y las cerdas de cría, una por una, con ficha y arete** (sirve uno provisional, SA-001); la cerda como «Primeriza» o «Cerda»: sin ficha no se le anota la camada. **El engorde y los lechones, en un lote «Por cabezas»** (el castrado también); el manejo se elige antes de la primera entrada. Cuente entre dos personas, «Anotar entrada», «Inventario inicial», y anote los retiros de medicina vigentes. Al anotar un parto, para los lechones **pulse «Crear lote»** (no los ponga con el engorde) | Dueña |
| 11 | **Lo que se vende.** En Libro de ventas, «Conceptos de ingreso»: **«Venta de cosecha»** y **«Venta de ganado»**, los dos de tipo «Bien» (no vienen creados). En Cajas, abra «Venta directa», «Editar», «Bodega»: la del paso 8. Productos: **«Maíz, quintal»** (con su «Artículo de bodega», precio y concepto «Venta de cosecha»); **«Res en pie»** y **«Cerdo en pie»**, tipo «Bien sin control de existencia», con **«El precio se pacta en cada venta»** y **«No pasa por bodega»** marcadas, concepto «Venta de ganado» y el menor precio sin autorización (vacío: se autoriza cada venta de quien no puede dar descuentos) | Dueña |
| 12 | **Contabilidad** (abajo, «Lo del contador»): inicio, nomenclatura, enlaces y **enlaces a mano**. Con Planilla encendida y sin gente, los archivos se importan enteros y sus cuentas quedan en cero | Contador, con la dueña |
| 13 | **Prueba de salida** (abajo), antes de cargar los saldos | Dueña y Soporte |
| 14 | **Saldos y cierre de la carga** (abajo) | Dueña, segunda persona y contador |

**Vender el maíz y los animales (con IVA general, siempre con factura).** 1) Haga la factura en el portal de la SAT cuando entrega. 2) El mismo día anótela en **Ventas y cobros, «Venta con factura»**: tipo, serie, número, autorización y total tal como salieron, el comprador, el producto, la cantidad, el precio (con IVA) y cómo le pagaron. Ese solo registro la pone en el Libro de ventas, baja el maíz de la bodega y hace el cobro: **no la anote además en «Venta de campo» ni en el Libro**. 3) Si fue un animal: en **Ganadería, «Ventas de ganado»**, «Registrar una venta» (salen los animales del hato) y en su ficha **«Ligar documento»**, eligiendo esa factura en la lista. Si el cobro en efectivo pasa del tope del paso 5, lo autoriza otra persona que pueda cobrar, con su usuario. **Si le pagaron por depósito o transferencia, elija «Al crédito» y, el mismo día, «Cobrar», «Depósito en el banco»** (al registrar sale el botón «Cobrar ahora»), con la fecha real del depósito. La factura y el IVA no cambian. No lo anote además en Bancos.

«Venta de campo» (venta sin factura) es solo para una contingencia; no hace falta crearla en el alta. Si la necesita, la dueña la crea en «Formas de venta», «Nueva forma de venta»: nombre «Venta de campo», prefijo «VC», lo demás como sale. Ojo: **no entra al Libro de ventas, y la factura igual se debe**. Con IVA general su partida sale sola (ingreso, y el IVA en 2.1.30 IVA pendiente de documentar): **no la asiente a mano**, saldría dos veces. **En cuanto pueda:** Haga la factura en el portal de la SAT. Después abra la venta en «Ventas» y toque **«Registrar su factura»**. La hace Oficina. **No anule la venta ni la anote otra vez.** Solo si la factura sale por otro monto o cubre varias ventas se va por el camino largo: anule la «Venta de campo» (si fue de un animal ya ligado en Ganadería, desligue primero y después ligue la factura nueva; como en la prueba de salida, punto 5: la mercadería **volvió**, porque «Venta con factura» la vuelve a sacar y anota otra vez el cobro) y anótela en **«Venta con factura»**.

**Las rentas de tierra: la que cobra (dada).** Una vez:
1. Parcelas, «Contratos de tenencia», «Nuevo contrato», lado **«Otorgado: la empresa cede la suya»**. Escriba si el precio **incluye IVA** y, en «Observaciones», de quién son los árboles. Deje marcado «Marcar las parcelas como «cedidas a terceros» desde el inicio»; si al guardar sale que la parcela ya tiene un uso, apáguelo.
2. Libro de ventas, «Conceptos de ingreso»: **«Renta de tierra cobrada»**, tipo **«Servicio»**.
3. Ventas y cobros, «Productos»: **«Renta de tierra»**, tipo «Servicio», con ese concepto.

Cada renta: se factura en el portal de la SAT (el recibo no sustituye la factura) y el mismo día se anota en **«Venta con factura»**: de contado si le pagaron en efectivo; **al crédito** si fue por depósito o transferencia, y después «Cobrar». Q10,000 más IVA se escriben como Q11,200.00. **No se anota además en el Libro.** Después se marca la cuota en Parcelas, que es control y no mueve dinero.

> **ISR simplificado: reste la renta a mano.** El reporte de ISR mensual del Libro de ventas suma **todo lo facturado**. Si su contador clasifica la renta como **renta de capital**, antes de declarar reste su valor sin IVA de la base del reporte y declárela aparte (si el inquilino no retiene, en los primeros 10 días del mes siguiente). Si no la resta, paga dos veces. Si la clasifica como parte de su giro, no se resta. Lo decide el contador; el paso ISR-RENTA solo se programa si hace falta.

**Las rentas de tierra: la que paga (tomada).** Parcelas, «Contratos de tenencia», «Nuevo contrato», lado **«Recibido: la empresa usa la tierra de otro»**. Pida factura al dueño de la tierra.
- **Con factura, tierra sembrada:** Libro de compras, concepto de gasto **«Renta de tierra pagada»**, tipo **«Servicio»** (créelo una vez en «Conceptos de gasto»). **Después**, en Cultivos, «Asignar costos», pásela a la siembra. Mientras no se asigne, aparece como gasto de administración.
- **Con factura, tierra sin sembrar:** Libro de compras, concepto de gasto **«Renta de tierra pagada sin sembrar»**, tipo **«Servicio»** (enlace a 5.2.04, paso 12). Al crear el concepto, encienda «No asignable a producción»: no se asigna a ninguna siembra.
- **Sin factura:** primero cree, en Ventas y cobros, «Conceptos de caja», **«Renta de tierra sin factura»** y **elija el tipo «Gasto»** (sale «Ingreso»). Cada pago: «Dinero guardado», «Anotar una salida», «Gasto», con ese concepto (enlace a 5.2.06, no deducible). Ese gasto **no se puede asignar a una siembra**: si quiere verlo en su costo, lo lleva el contador.
- Se anota **una sola vez**.

**Lo del contador (paso 12).** La dueña le da a su usuario los 4 permisos temporales, con la fecha en que se quitan. El contador pulsa **«Iniciar la contabilidad»** (Contabilidad, «Inicio»), importa `contabilidad-nomenclatura-finca.xlsx` y **después** `contabilidad-enlaces-finca.xlsx` (revisados y firmados), y hace los enlaces a mano de la tabla. Antes hay que crear cada concepto en su pantalla (los de ingreso, en el Libro de ventas; los de gasto, en el Libro de compras; los de caja, en Ventas y cobros), y solo los que use. Al terminar, en **«Hechos sin partida»** pulsa **«Volver a procesar»**: así entra lo registrado antes.

| En «Enlaces contables» | Concepto | Cuenta |
|---|---|---|
| Ingresos por ventas | Renta de tierra cobrada | 4.2.08 |
| Ingresos por ventas | Venta de ganado | 4.1.02 |
| Gasto por concepto del libro y Gastos pagados con el dinero guardado | Compra de ganado para engorde | 1.1.29 |
| Los mismos dos | Compra de ganado reproductor | 1.2.11 |
| Los mismos dos | Alimento de animales; Medicina de animales | 5.4.02 |
| Gastos pagados con el dinero guardado | Renta de tierra sin factura | 5.2.06 |
| Gasto por concepto del libro | Renta de tierra pagada sin sembrar | 5.2.04 |

En la pantalla las filas dicen «Ingreso: …» y «Gasto: …». «Gasto por concepto» no admite cuentas de ingresos y avisa si la cuenta es de efectivo, de pasivo o de capital.

«Ingresos por ventas» en general queda en 4.1.01 (ahí cae la venta de cosecha). **Sin el enlace de la renta, se mezcla con las ventas y nada avisa.** Las cuentas 5.4.01 y 5.4.03 a 5.4.05 no se enlazan: el contador las usa en la partida del ganado.

**Con animales, cada mes.** Al vender o morir un animal, **la contabilidad no lo descuenta sola**: hasta la partida mensual del contador, la novilla vendida sigue en la cuenta 1.2.11 (o 1.1.29). Hágala antes del primer cierre: «Con animales, cada mes», arriba.

**Prueba de salida (paso 13).** Con facturas inventadas (serie «PRUEBA», sin hacerlas en el portal) y el comprador del paso 3, para anularlas todas al final. **La prueba se hace y se anula el mismo día.**
1. Dueña: venda un quintal de maíz por «Venta con factura» y cóbrelo en efectivo.
2. Dueña: registre una renta con «Venta con factura».
3. Dueña: venda una de las novillas anotadas en el paso 10 (con «Venta con factura», «Ventas de ganado» y «Ligar documento», como arriba). Al anular vuelve al hato; no invente una ficha de prueba.
4. Soporte y contador: revisen el Libro de ventas (escoja el período del mes de la prueba: las tres líneas y su IVA) y la partida de cada una (la renta, en 4.2.08).
5. **Anule todo**, en este orden: en Ganadería, en la venta del animal, **primero «Desligar»** y después «Anular la venta» (ligada no se deja anular); en «Ventas», abra cada venta y anúlela con **«Se escribió mal»** (así el número queda libre), responda que la mercadería **volvió** y quién recibió el dinero; la autoriza la segunda persona con su usuario y contraseña. El cobro de contado se anula con la venta; si la cobró aparte en «Cobros», anule antes ese cobro.
6. Contador: en «Hechos sin partida» no debe quedar nada de la prueba, el Libro de ventas queda sin ventas y «Dinero guardado» en Q0.00.

**Saldos y cierre de la carga (paso 14).**
1. Dueña: cuente el efectivo el primer día, antes de vender: Ventas y cobros, «Dinero guardado», «Contar el dinero».
2. Segunda persona, **con su usuario**: «Explicar la diferencia», «Saldo inicial». Quien contó no puede explicarlo.
3. Dueña: el saldo del banco (Bancos, «Saldos iniciales», abra la cuenta, «Registrar saldo inicial»). Deje **vacío** «Saldo de la cuenta contable en los libros anteriores»: nunca hubo libros, no invente la cifra.
4. Dueña: **si le deben o debe algo al día de inicio**, cárguelo antes de la apertura: lo que le deben, en Ventas y cobros, «Saldos iniciales de clientes»; lo que debe, en Cuentas por pagar, «Saldos iniciales» (a quien falte, regístrelo primero en Clientes o Proveedores). Los **insumos** que tenga (abono, medicina) entran como existencia inicial en Inventarios, «Saldos iniciales de inventario», como el maíz del paso 8. Con la carga cerrada ya no se registran saldos iniciales por cobrar: para corregirlos hay que reabrir la carga inicial.
5. Contador: en Contabilidad, «Inicio», «Apertura de los módulos», «Escribir la partida de apertura» (después de contar y de cargar lo anterior). El banco, la bodega (el maíz y los insumos), los clientes, los proveedores, lo ya gastado de la siembra (paso 9) y el efectivo contado **ya vienen: no los repita**. La partida carga solo lo que ninguna pantalla lleva, como el valor de los animales (1.2.11 los de cría y 1.1.29 los de engorde), y salda la **Puente de apertura** (3.1.06) contra capital. Está bien cuando «Diferencia en la cuenta puente» dice **Q0.00**.
6. Contador: en «Hechos sin partida» no queda nada por atender.
7. Dueña, con el contador: en la empresa, «Editar», **«Cerrar carga inicial»**. Active **«Esta empresa no llevaba libros antes»**; no escriba saldos de libros anteriores ni un motivo para eso. Si aun así pide explicar una diferencia, revísela antes de cerrar.

**Comprar y aplicar insumos.** Al anotar la factura (Libro de compras), encienda en su línea **«Inventario (entra a una bodega)»** y recíbalo en la bodega. Al usarlo, se anota en Cultivos, «Aplicaciones»: lo hace el caporal si tiene ese permiso y, si no hay caporal, la dueña.

**Pagar una factura.** Son cinco pasos: 1) Oficina la registra; 2) Oficina la completa en la bandeja de Cuentas por pagar («Completar»: confirme el vencimiento); 3) la dueña la autoriza; 4) Oficina hace la contraseña (el comprobante de que se le va a pagar); 5) Oficina la paga. Lo que ya debía al empezar también se autoriza.

**Con el primer trabajador:** contrato escrito desde el primer día e inscripción en el IGSS esa misma semana. Después, en el sistema: el porcentaje de cuotas (Soporte), las labores y sus precios, el puesto, el grupo de pago (diga qué día cierran la semana: el primer día del período es el siguiente), la cuadrilla y el trabajador con su DPI. Cada semana: anotar los días, calcular y **aprobar con otra persona** distinta de quien la calculó (si de verdad la lleva una sola persona, ver `planilla.aprobacion.misma_persona` en «Configuración que pone soporte»).

#### Alta de una finca con gente y siembras de varios años (ejemplo con papaya)

**Orden de la carga (paso ALTA-HOJA, corregida en ALTA-3, 2026-12-26).** Se hace en este orden, y cada paso dice quién.

| # | Paso | Quién |
|---|---|---|
| **A** | **Empresa** | |
| 1 | Soporte enciende los módulos (tarjeta de la cuenta, «Módulos»): Clientes, Bancos, Libro de compras, Cuentas por pagar, Inventarios, Parcelas, Libro de ventas, Contabilidad, Ventas y cobros, Cultivos, Planilla y, **con animales, Ganadería**, marcando además sus especies (**«Cerdos» no viene marcado**). La dueña edita la empresa: «Fecha de inicio», el primero de un mes, y «Datos fiscales» | Soporte y dueña |
| 2 | En Configuración: el origen de los jornales en «De Planilla», con su fecha, que es la de inicio. `planilla.aprobacion.misma_persona` y `planilla.anticipos.vales_del_periodo` (ver «Configuración que pone soporte»). Después del paso 4, el porcentaje de cuotas patronales | Soporte |
| 3 | Localidad **con su departamento** (sin él no se aprueba la planilla) | Dueña |
| 4 | Planilla, **Datos patronales**: «Actividad de la empresa», **Agrícola**, e «Inscripción de la empresa en el IGSS». Si la finca no paga IRTRA, pulse **«No lo paga»** antes de guardar (déjelo encendido si también procesa o comercia, o si su boleta del IGSS lo cobra). **Antes de registrar trabajadores:** cambiar la actividad después no corrige a los ya registrados. Al personal de oficina o de venta se le pone la suya en la «Actividad» de su condición | Dueña |
| **B** | **Gente que usa el sistema** | |
| 5 | **Primero**, la dueña fija el tope del cobro sin caja («Controles de ventas y caja»). Pregunte: ¿cuánto es lo más que recibe en efectivo en una venta normal? Ese es el tope. Hasta ahí, Oficina cobra sola. Sobre el tope, la dueña escribe ella misma su contraseña en ese equipo; nunca la dicta ni la presta. Una venta no se parte para quedar bajo el tope. **Si vende animales,** la pregunta es: «¿Cuánto es lo más que recibe en efectivo en una venta normal? Si vende animales, ¿cuánto por uno, y quiere que Oficina lo cobre sin usted?». La dueña elige el tope; de fábrica es Q0.00. **Después** crea a la segunda persona con acceso total (quien fue creado hace menos de 30 días no sirve para autorizar: si se crea antes, el tope queda trabado un mes). Esos 30 días no la frenan para explicar el conteo (paso 16) ni para autorizar que se anule la venta de prueba: basta que haya cambiado su contraseña. Luego, los roles y usuarios; cada quien cambia su contraseña. Con «Accesos» solo se asigna la **localidad** a Oficina y al caporal. «Venta directa» la ven todos: no se asigna | Dueña |
| **C** | **Campo** | |
| 6 | Parcela con su superficie medida y, en la pestaña **Usos**, «Cambiar uso»: «Cultivo anual» o «Cultivo permanente» (la papaya admite los dos). Las fechas, iguales o anteriores a la siembra | Dueña |
| 7 | Bodega. **Inventarios, Categorías**: cree una, por ejemplo «Cosecha». Artículo de la cosecha (Papaya) en esa categoría, de tipo **«Producto terminado»** (la categoría no propone tipo: se elige en «¿Para qué es?») y con **«Maneja lotes»** encendido. En Inventarios, **«Política de costeo»**: elegir «Promedio ponderado» o «PEPS», según diga el contador, y **«Guardar método»** (también si es el que sale propuesto). **Antes del primer movimiento de bodega**, que es la cosecha de la prueba de salida: después solo se cambia con la autorización de la SAT, y anular lo de prueba no lo suelta | Dueña, con lo que diga el contador |
| 8 | Ficha del cultivo, **«Editar productos»**: agregar el producto con ese «Artículo de Inventarios» y «Guardar productos». Si no sale el artículo, su tipo no es «Producto terminado». Papaya no lo trae de fábrica. Si se cosecha por calidades (primera, segunda) o con subproductos, cada uno lleva además su **precio de referencia**: sin él, la primera cosecha así no se guarda | Dueña |
| 9 | En **Ciclos**, «Nuevo ciclo» (papaya: «Ciclo productivo (planta de vida corta)», no «Anual»): «Producción esperada», solo lo que falta por cosechar, en la unidad del artículo. En su ficha: «Registrar siembra», el presupuesto («Agregar renglón») y «Anotar lo ya gastado». El presupuesto incluye lo ya gastado. Sin producción esperada y presupuesto, el costo del primer corte sale mal | Dueña |
| **D** | **Trabajo y pago** | |
| 9b | **Solo con animales, antes de vender.** Potreros con su uso; productos sanitarios (sin ellos no se anota un retiro); **las cerdas de cría, una por una con ficha y arete** (sin ficha no se les anota camada), y los lotes, con el engorde y los lechones **«Por cabezas»** (el lote nuevo propone «Con arete» y no se cambia después de la primera entrada). Contar entre dos personas: las reses y las cerdas de cría se importan por Excel o se registran una por una, y el engorde y los lechones entran por lote, «Anotar entrada», «Inventario inicial». Anotar los **retiros de medicina vigentes**. «Conteo» contra el sistema | Dueña |
| 10 | **Labores y precios: «Traer las labores de Cultivos» primero.** Luego «Nueva labor», solo para lo que falte. La labor nueva pregunta «¿En qué se trabaja?», sin nada marcado: «En una siembra», «Con los animales» (solo con Ganadería), «Para toda la finca» o «No es del campo» (ver «Guía de labores», abajo). Si la labor no está: **Cultivos, Tipos de labor**; búsquela en las labores sugeridas o agréguela. Vuelva a Labores y precios y elíjala en «En una siembra» | Dueña u Oficina |
| 11 | En cada labor que se use: «Agregar forma de pago» y «Poner precio», desde la fecha de inicio (no dejar la de hoy). El corte de papaya es la labor **«Corte»**, a destajo por caja: no cree «Corte de papaya» aparte | Oficina |
| 12 | Antes de crear el grupo de pago, preguntar: **¿qué día descansan y qué día cierran la semana de pago?** (semanal o catorcenal: el período empieza el día siguiente al cierre; quincenal o mensual: se elige el «Día de descanso». Si descansan un día distinto del cierre de su semana, anotarlo y avisar: todavía no se configura). Puestos, grupo de pago, cuadrilla desde la fecha de inicio y, en Cuadrillas, «Horario de la empresa», «Fijar horario» para el sábado corto (con horario fijado, un sábado o domingo sin anotar se avisa siempre). Los trabajadores los registra **Oficina**, con su **DPI** y su fecha de ingreso: use **«Alta rápida»**, o registre antes a la persona en Clientes («Nuevo trabajador» solo busca contactos ya registrados). Si no se anota la fecha de nacimiento, la ficha y el recibo quedan con «datos incompletos». Si los registra la dueña, no podrá aprobar la primera planilla (salvo «una sola persona»). Quien ya tiene número del IGSS: la dueña lo anota en su ficha. «Accesos» de Grupos de pago, solo para el caporal | Dueña; Oficina, los trabajadores |
| **E** | **Venta** | |
| 13 | Cajas, **Venta directa**, «Editar», **«Bodega»** | Dueña |
| 14 | Producto con su «Artículo de bodega» (el de la cosecha), «Precio de venta (con IVA si aplica)» y «Concepto de ingreso». Forma de venta «Venta de campo», con «Admite crédito» si fía. **Con animales:** productos «Res en pie» y «Cerdo en pie», tipo «Bien sin control de existencia», con **«El precio se pacta en cada venta»** y **«No pasa por bodega»** marcadas, su concepto de ingreso («Venta de ganado») y el menor precio sin autorización que ponga la dueña (vacío: se autoriza cada venta de quien no puede dar descuentos). Si toros y terneros valen distinto, un producto por clase; si se vende por libra, otro producto («Res en pie, por libra») con su menor precio por libra. A quien cierra los tratos se le da `cuentas-por-cobrar.ventas.escribir-precio`, no `productos.editar` | Dueña |
| **F** | **Dinero y contabilidad** | |
| 15 | Al usuario del contador, sus 4 permisos temporales, con la fecha en que se quitan. El contador pulsa **«Iniciar la contabilidad»** (Contabilidad, Inicio). Importa `contabilidad-nomenclatura-finca.xlsx` y después `contabilidad-enlaces-finca.xlsx`, que es el de una finca con Cultivos (los dos, revisados y firmados). Los archivos ya traen las cuentas de ganado y de renta de tierra, pero **no sus enlaces** (tabla «Enlaces que se hacen a mano», arriba). **Con animales**, se crean los conceptos de caja y de gasto «Compra de ganado para engorde», «Compra de ganado reproductor», «Alimento de animales» y «Medicina de animales» y el de ingreso «Venta de ganado»; y se enlazan en «Gasto por concepto del libro», «Gastos pagados con el dinero guardado» e «Ingresos por ventas». **Si el silo o el maíz propios se dan a los animales,** en **Inventarios, Artículos**, a cada uno se le pone «Concepto de gasto»: «Alimento de animales». Sin él, «Dar alimento» no deja guardar. Con los enlaces ya importados, el contador abre **«Hechos sin partida»** y pulsa **«Volver a procesar»**: así se contabiliza lo registrado antes de este paso. Hasta entonces, el balance y Cuadraturas muestran diferencias que no son errores. | Dueña y contador |
| 16 | Saldos iniciales. **Contar el efectivo** el primer día, antes de vender y del primer anticipo: en Dinero guardado, «Contar el dinero» (la dueña). Después la segunda persona con acceso total entra **con su usuario**: «Explicar la diferencia», «Saldo inicial». La dueña no puede explicar lo que ella contó | Dueña y segunda persona |
| 17 | Partida de tipo **Apertura**, después de contar | Contador |
| 18 | En «Hechos sin partida» no debe quedar nada por atender. Revisar y, en la empresa, **«Cerrar carga inicial»** | Dueña, con el contador |

**Guía de labores: qué contestar en «¿En qué se trabaja?» (GAN-LABOR, 2026-12-27).** La pregunta sale con Cultivos encendido y los jornales saliendo de Planilla.

| Respuesta | Para qué | A dónde va el jornal |
|---|---|---|
| En una siembra | Corte, chapeo, riego, curado y empaque de la cosecha. **Sembrar, cortar y ensilar la milpa también** | Al costo de la siembra elegida cada día |
| Con los animales (solo con Ganadería) | Cuidar, ordeñar, dar de comer (**dar el silo** incluido), vacunar. **Cercos y chapeo de potreros también van aquí** | A «Mano de obra de producción»: a ninguna siembra ni al reparto |
| Para toda la finca | Cercos, caminos y bodega de los cultivos. **Nunca lo de los animales** | Se reparte entre las siembras |
| No es del campo | Oficina, ventas | Al destino que se elija |

- Si la misma persona cuida animales y trabaja en la papaya el mismo día, se anotan **dos labores** en «El día de la cuadrilla»; la de animales no pide «¿Dónde fue?».
- Dé a la labor de animales un nombre propio («Chapeo de potreros», no «Chapeo»). «Traer las labores de Cultivos» no enlaza una labor que ya respondió «Con los animales»: la nombra y pide usar otro nombre.
- Sin Cultivos no hay pregunta: en «Destino» se elige «Producción», que con Ganadería se lee «Con los animales».
- Las horas extra de un día mixto van a la labor en que se trabajó la mayor parte, salvo que se anote por hora.

**Prueba de salida, con los usuarios reales.** Se hace después del paso 14.
1. El caporal anota un corte y un chapeo en «El día de la cuadrilla», y la pantalla **le pregunta «¿Dónde fue?»**. Si no pregunta, falta el paso 2, 9 o 10.
2. Oficina abre y corrige ese día.
3. Oficina registra una cosecha.
4. Oficina vende una caja en el Mostrador **sin que se pida a la dueña**. Si se pide, falta el tope del paso 5.
5. Oficina calcula una planilla de prueba. En «Avisos» no debe salir «no se pudo comparar con el mínimo», ni labores que no van a ninguna siembra. Con un solo día anotado saldrán los demás de la semana como sin anotar: es normal. Al aprobar, escriba «Prueba del alta».
6. La dueña aprueba, y el costo aparece en la siembra.
7. Se anula todo lo de prueba **antes** del paso 16 y en este orden: la venta, la cosecha, la planilla y el día. La venta la anula la dueña y la **autoriza la segunda persona** con acceso total, con su usuario y contraseña: habiendo otra persona, la dueña no la anula sola. El día lo anula la dueña en «El día de la cuadrilla»: abre esa fecha y pulsa **«Anular el día»** (el botón sale cuando la planilla ya está anulada). No use «Nadie trabajó». Al final, en Ciclos, Costos, la siembra ya no debe mostrar «Mano de obra estimada, por confirmar» de la prueba.
8. Solo si la finca es del régimen general del IVA: la venta de prueba y su anulación hacen sus partidas solas (la segunda reversa la primera); no hay que marcar ni asentar nada. Si salen «Con error», falta la cuenta 2.1.30 o su enlace: se crea, se enlaza y se pulsa «Volver a procesar».

**Comprar y pagar con el dinero guardado.** Todo el mismo día y antes de contar.
1. Oficina registra la factura y pulsa «Completar».
2. La dueña la autoriza en Cuentas por pagar, Documentos, **con su propio usuario**, desde su teléfono si no está.
3. Oficina crea la «contraseña de pago» (es el comprobante para el proveedor, no una clave).
4. En ella, «Pagar con el dinero guardado».

**Personas sin IGSS.** Con la empresa inscrita o en trámite, aprobar pide un motivo. Se corrige así, cada uno con su usuario:

1. Oficina pulsa el nombre de la persona en el aviso, luego **«Anotar su DPI»**, lo escribe y guarda.
2. La dueña abre la ficha del trabajador y pulsa «Cambiar afiliación» (eso no le impide aprobar). La marca «Datos incompletos» se quita en este paso, no al anotar el DPI, y solo si tampoco falta la fecha de nacimiento.
3. Oficina vuelve a calcular.
4. La dueña aprueba.

**Cada semana, antes de calcular:** Oficina resuelve las faltas por clasificar y los días sin anotar. **Antes de contar** el efectivo, se anotan los anticipos y las salidas; un anticipo anterior al último conteo entra con fecha de hoy y puede no descontarse en esa planilla. Al afiliar tarde a alguien, no le descuente de golpe las cuotas atrasadas: consúltelo con el contador.

> **Respuesta del representante del usuario (2026-12-26): hallazgos del alta.** Con Cultivos activo y los jornales saliendo de Planilla, toda labor nueva responde «¿En qué se trabaja?»: en una siembra (se enlaza), para toda la finca o no es del campo. Las enlazadas guardan «Trabajo común del campo», así que lo anotado sin siembra se reparte (lo confirma `contador-guatemala`). El caporal no enlaza nada. Las labores sin responder se avisan al calcular y al aprobar, sin bloquear. Los días sin anotar se avisan una vez por planilla, por cuadrilla y persona; aprobar así pide un solo motivo, que cada empresa puede apagar, pero la lista queda siempre en la auditoría. Un día en blanco nunca se llama «falta». Una localidad sin departamento permite calcular, pero no aprobar, y eso es fijo porque el salario mínimo es de ley; no cambia P-12, que trata de quien paga menos a sabiendas. Si falta la cifra del mínimo de una fecha, se pide motivo. Oficina suma `planilla.labores.crear` y `planilla.dias-de-cuadrilla.crear` (100 permisos): crea la labor con su precio y corrige o completa el día; sigue sin aprobar. La caja sin bodega no se asigna sola: el mensaje dice quién la arregla y la hoja lo pide antes de vender. La hoja de alta se reescribe en el orden real, con quién hace cada paso y una prueba de salida. Principios: el día de pago no se detiene por algo dudoso, se bloquea solo donde alguien cobraría de menos sin que nadie lo sepa, y el caporal anota en minutos. El dueño puede revertirlo.

> **Respuesta del representante del usuario (2026-12-26): segundo ensayo del alta.** El tope del cobro sin caja sigue naciendo en Q0.00, pero el alta lo pregunta y la dueña lo fija antes de crear a otra persona con acceso total; así Oficina vende sola y nadie presta su contraseña. Oficina suma ver rubros y ver y crear tipos de labor (103 permisos): crea sola una labor de siembra. Un sábado o domingo con horario fijado se espera siempre; sin horario, rige la regla de las últimas semanas. Si la empresa está inscrita en el IGSS o en trámite, aprobar con personas sin afiliar pide un motivo por planilla, desde la primera; cada empresa puede apagarlo, pero el aviso y la lista en la auditoría quedan. No bloquea el cálculo ni el pago, y P-2 y P-15 no cambian. Una compra pagada con el dinero guardado la registra y paga Oficina, y la autoriza la dueña con su propio usuario. El IRTRA no se apaga solo (dictamen del contador): al elegir «Agrícola» se avisa antes de guardar, con un botón para apagarlo. Subir topes y apagar funciones usan la regla de BLOQUEO-30, cada uno con su permiso (`controles.configurar` y `funciones.configurar`): solo bloquea que otra persona haya perdido ese permiso en esa empresa. Lo demás se corrige en la hoja. Principios: cada quien trabaja con su usuario, se avisa donde alguien cobraría de menos sin saberlo y la segunda persona se queda donde hay dinero. El dueño puede revertirlo.

> **Respuesta del representante del usuario (2026-12-26): tercer ensayo del alta.** Toda contraseña que una persona le pone a otra es temporal, también la inicial: hay que cambiarla al entrar y, mientras tanto, no autoriza nada. Es lo que el dueño decidió el 2026-12-02 (§24.10-Z.2 de Ventas y cobros); el punto 13 de ese diseño se había apartado y se corrige. Es fijo, porque sin eso quien crea al usuario podría autorizarse solo. Queda un riesgo anotado: quien la puso podría entrar primero y cambiarla; por eso se cambia delante de quien la creó y se avisa si no sirve. Cerrarlo del todo pide una invitación al correo o teléfono, después de tener clientes. Desde «Venta con factura» se registra al cliente nuevo sin perder lo escrito, solo con los permisos del directorio que Oficina ya tiene; VCJ-8a sigue igual para el vendedor del mostrador. La ficha del trabajador ofrece «Anotar su DPI» a quien puede editar contactos, sin darle a Oficina la edición de trabajadores. El aviso «datos incompletos» dice qué falta. Lo demás va en la hoja: anular también el día de la prueba, «Volver a procesar» al iniciar la contabilidad, marcar resueltas la venta de prueba y su anulación, y el porcentaje de cuotas patronales que pone soporte. La hoja semanal no cambia. Principios: segunda persona donde hay dinero, no escribir dos veces lo mismo y programar solo lo que ahorra trabajo cada semana. El dueño puede revertirlo.

**ALTA-3: cómo quedó (2026-12-26)**

Hecho, servidor y pantallas, sin migración ni permisos nuevos del sistema; falta verlo en la aplicación. El costo de la cosecha va aparte (COSTO-ANULADO).

- *Decisiones al programar:* el motivo sin IGSS se pide en las planillas que calculan cuotas (todas menos aguinaldo y Bono 14) y sale de los recibos calculados; el DPI que se muestra es el de hoy. Con la inscripción en trámite, el aviso dice «La inscripción de la empresa está en trámite» en vez de «La empresa está inscrita»; con una sola persona, va en singular. El aviso del IRTRA sale mientras la actividad sea «Agrícola» y la casilla esté encendida, también en una empresa ya configurada (no le cambia nada). «Al» se corre al cambiar «Del» en la pantalla, sin tocar el servidor.
- *Pendientes:* `abogado-laboral-guatemala` revisa los textos del sábado y del IGSS; `agronomo-guatemala`, el pie de los días sin anotar; `seguridad`, el bloqueo de 30 días de funciones y topes. Cotejar los Acuerdos 1529 (IGSS) y 3-2024 (IRTRA) y el artículo de cuotas atrasadas; no se citan en pantalla hasta entonces.
- *Anotado, sin programar:* «Crear también en Cultivos» desde la labor, «¿Ya tiene número del IGSS?», la lista «Pendientes del IGSS», recalcular solo, el monto que se habría cotizado y «Pagar de contado» (§30 del diseño de dinero guardado).

**ALTA-4: cómo quedó (2026-12-26)**

Hecho, servidor y pantallas. Migración de datos de core `0052`; sin columnas, rutas ni permisos nuevos, así que la hoja conserva los 103, 3 y 228.

- *Decisiones al programar:* «Anotar su DPI» abre el formulario del contacto solo con sus datos (`?soloDatos=1`): sin eso, quien tiene `clientes.editar` habría vuelto cliente al trabajador al guardar; al guardar regresa a la ficha del trabajador. La demo crea a sus empleados con una contraseña inicial y la cambia por ellos. La marca de «debe cambiarla» basta para decir en la ventana de autorización «antes debe entrar y cambiar su contraseña».
- *Al publicar:* aplicar la migración fuera de horario (una sesión abierta pasa a pedir el cambio) y volver a cargar la base de la demo.
- *Riesgo que queda (dictamen de `seguridad`, medio):* quien puso la contraseña puede entrar primero, cambiarla y autorizar como la otra persona. Cerrarlo pide una invitación al correo o teléfono del titular.
- *Pendientes:* el próximo recorrido confirma en pantalla que al anular el día desaparece la mano de obra estimada.

**Ventas sin factura (M3)**

- El crédito pide cinco cosas: Cartera encendida, Crédito encendido, permiso `cuentas-por-cobrar.ventas.credito`, elegir un cliente que no sea «Cliente de mostrador» y **la casilla «Admite crédito» en la forma de venta**. En el QA las dos funciones ya venían encendidas en una empresa nueva; lo que falta es la casilla, que nace apagada. Una empresa nueva tampoco tiene formas de venta: hay que crear una y marcarla.
- El precio cambia en cada venta: quien tiene «escribir precio» (el dueño) lo escribe en la misma venta; por debajo del precio del producto pide la autorización de siempre. Conviene mantener el precio del producto cerca del mercado.
- No nombrar «Sin factura» a la forma de venta; por ejemplo, «Venta de campo».
- **Si el comprador paga menos quintales de los que salieron de la bodega** (tabaco, maíz o papaya por peso), vea la boleta de báscula. El peso que cuenta es sin costales ni empaque. Guarde la boleta o la liquidación.
  - **Se lo llevó todo, pero descuenta por humedad, basura o calidad:** anote todo lo que se llevó y ponga el descuento en el precio. Ejemplo: se lleva 90 quintales y paga 88 a Q900.00, son Q79,200.00; anote 90 a Q880.00 (Q79,200.00 ÷ 90). Si no sale exacto, use el precio más cercano: por quintal cambia centavos; por libra puede cambiar varios quetzales. Un precio menor que el del producto puede pedir autorización. No saque los 2 con un ajuste de faltante: se entregaron, y ese ajuste puede llevar IVA.
  - **La báscula dio 88 y no hubo descuento:** anote 88. Si no está de acuerdo, vuelva a pesar antes de entregar. Los 2 que quedan en el sistema se revisan contando la bodega; si no están (se secaron, se pudrieron o los costales iban pesados de más), pregunte al contador antes de ajustar.
  - **No se lo llevó todo:** anote solo lo que se llevó. Lo demás sigue en bodega.
  - **Tabaco por clase de hoja:** un renglón por clase, con su peso y su precio. El descuento va solo en la clase castigada.
  - **Si ya lo anotó mal:** anule la venta, responda «No volvió» y «Nunca salió: fue un error al registrar la venta» (no «merma», que la sacaría dos veces) y hágala de nuevo.

**El primer cierre (orden)**

1. Importar la nomenclatura y los enlaces firmados por el contador.
2. Registrar los saldos iniciales.
3. Contar el efectivo.
4. Escribir **una** partida tipo **Apertura** (no Diario) que pase la cuenta puente a capital.
5. Cerrar la carga. Si se cuenta después de esa partida, se agrega otra de tipo Apertura solo por lo contado.

- Cada producto que se vende con factura necesita su concepto de ingreso.
- Cuadrilla: quien la anota no la aprueba (anota el caporal y aprueba el dueño; si no hay caporal, anota otra persona). Solo si una persona maneja la finca se enciende `planilla.aprobacion.misma_persona`, con su motivo. El recargo de asueto lo atiende Oficina.
- Ventas sin factura: el contador suma el Libro de ventas y «Ventas de control», y revisa el riesgo antes de declarar.
- Facturas, recepciones, cosechas y aplicaciones se anulan en el mismo mes.
- Costo de cosecha: (gastado + presupuesto pendiente) ÷ producción esperada. Revisar el presupuesto antes del primer corte.
- Si se anula un depósito después de contar, quien maneja el dinero revisa si falta una salida.
- El aviso de apertura de Planilla puede seguir al cerrar el mes; si la apertura ya se hizo, se escribe como motivo con el número de la partida.

### Se anota

**Primeros después del primer cierre:** el cuadro «Ventas del mes: Libro de ventas y Contabilidad»; el aviso de Planilla que sigue aunque la apertura ya se hizo; en el Diario impreso, las líneas de planilla repetidas sin nombre y las fechas «2026-11-01» en las glosas (lo ve primero el contador; las partidas hechas no se reescriben).

**Sin fecha (primer cierre):** Excel del flujo de efectivo, del patrimonio y del libro de inventarios; un solo error en la cascada de «Falta la cuenta superior»; aviso de concepto de ingreso al crear un producto; partida de cosecha que explique su cálculo; aviso de contraseña que no se va con «Entendido»; CT-1p.

**Primeros después del arranque**

1. **Precio de la venta escrito al vender (M3). HECHO (2026-12-27, PRECIO-VENTA).** Ver `diseno-ventas-y-caja.md`, «PRECIO-VENTA».
2. **Roles (H1):** copiar un rol, buscar y «marcar todo ver y exportar».
3. **Mensajes que mandan al lugar equivocado:** H2, `usar-conceptos-de-captura.ts` esconde el fallo de permiso y la pantalla pide crear un concepto que ya existe; H3 y M5, «Todavía no hay cuadrillas» y bodega vacía cuando falta la asignación; M6, «no tiene superficie útil medida» debe decir «en esa fecha», y el selector no debe ofrecer clases que el cultivo no admite; M2, el rechazo del anticipo habla como si fuera una salida.
4. **M8:** no es cifra mala. El encabezado es lo gastado y la lista resta lo que pasó a bodega. Falta rotularlo: «Gastado», «Pasó a bodega» y «Queda en la siembra».
5. **Desborde de 8 px en «El día de la cuadrilla» a 360.** Revisarlo en el Android real; sube solo si tapa un botón o un dato.

**Del QA del 2026-12-25, se anota sin programar:** decir cuántos permisos se agregaron al marcar en bloque y permitir deshacerlo. «Precio de la venta escrito al vender» ya está hecho (PRECIO-VENTA, 2026-12-27).

**Sin fecha:** H5, imprimir una contraseña de pago con permiso de ver (no mueve dinero y es intencional); M4, mencionar estas configuraciones en la «Guía de alta» de la pantalla; bajos 2 a 8 del recorrido.

**Lo que los informes no cubren:** Android real y servidor instalado (pendientes de INST-6; la tanda 4 no está cerrada); Contabilidad (no se verificó «Mano de obra por asignar» en 0.00 y quedaron 12 hechos sin partida: va en la tanda 6, **antes del primer cierre**, con los enlaces firmados por el contador); imprimir y exportar, por probar en el Android.

**Al dueño:** nada nuevo. Conseguir las respuestas del papá: la 4 (compras con efectivo), la 7 (quién autoriza) y la 2, sumando si el precio cambia en cada venta y si fía sin factura.
