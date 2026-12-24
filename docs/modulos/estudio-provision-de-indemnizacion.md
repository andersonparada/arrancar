# Provisión de indemnización: dictamen del contador (2026-12-23)

Paso **PL-PROV** de Planilla.

**VEREDICTO: correcto con ajustes.** La fórmula del motor es correcta. El bloqueo es real: falta sembrar la cifra. Además recomiendo cambiar el valor de fábrica a «ninguna». Eso revierte P-10 b, así que lo decide `representante-del-usuario`.

**Comprobado en el código**
- `configuracion.ts:47-55`: nace en «fiscal».
- `0001_semilla_de_cifras_2026.sql:3-5`: dice que la cifra no se siembra. La 0017 tampoco la carga.
- `parametros-de-calculo.ts:8-15 y 36-37`: con «fiscal» y sin cifra lanza `planilla_provision_indemnizacion_sin_cifra`.
- Según `demo/finca/configuracion.ts:25`, la configuración solo la cambia soporte: el cliente no puede salir solo del bloqueo.

## 1. Porcentaje, base, vigencia y regímenes

| Punto | Qué dice | Fuente |
|---|---|---|
| Porcentaje y base | Son deducibles las indemnizaciones pagadas **o** las reservas «hasta el límite del 8.33 % del total de las remuneraciones anuales», si una póliza no cubre ya ese riesgo. Es un tope. | LAT (Decreto 10-2012), **art. 21 num. 8**. [Congreso](https://www.congreso.gob.gt/assets/uploads/info_legislativo/decretos/2012/010-2012.pdf), **oficial** (ver punto 6). Coincide [abo.gt](https://abo.gt/ley-de-actualizacion-tributaria/articulo/21), secundaria |
| Condiciones | Se elige un método: deducir lo pagado o llevar reserva. La reserva no puede pasar del pasivo laboral por indemnizaciones. Si no alcanza al pagar, la diferencia también se deduce. **Cambiar de método exige autorización previa de la SAT.** | Reglamento, Ac. Gub. 213-2013, **art. 11**. [Copia](https://es.slideshare.net/slideshow/acdogub213-2013-reglamento-libro-1-decreto-102012/21120769), **secundaria** |
| Desde cuándo | 1 de enero de 2013 (Libro I) | Secundaria |
| Sobre utilidades | **Sí sirve.** El art. 21 pertenece a ese régimen (arts. 18 a 42) | Secundaria |
| Opcional simplificado | **No sirve.** La renta imponible es la renta bruta menos las exentas, sin costos ni gastos | LAT **art. 43**, [abo.gt](https://abo.gt/ley-de-actualizacion-tributaria/articulo/43), secundaria |
| Pequeño contribuyente | **No sirve.** Paga 5 % sobre lo facturado y queda relevado del ISR | Ley del IVA, art. 49, secundaria |

El Decreto 13-2026 cambia rentas del trabajo (arts. 72, 72 Bis y 76). Ninguna fuente dice que toque el art. 21 ([EY](https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-reforma-a-la-ley-de-actualizacion-tributaria-decreto-13-2026), secundaria).

**¿Es correcta la base del sistema? Sí.** Suma salario, horas extra, comisiones y bonificación voluntaria. También suma el **aguinaldo y el Bono 14 cuando se pagan** (`naturalezas.ts:127-131`). Deja fuera la bonificación incentivo. Eso es prudente (mi opinión): el art. 21 num. 4 menciona «bonificaciones», pero el tope del pasivo laboral manda.

Ejemplo, sueldo de Q4,000 más Q250 de bonificación incentivo:

| Período | Base | 8.33 % |
|---|---:|---:|
| Mes normal | 4,000 | 333.20 |
| 12 sueldos | 48,000 | 3,998.40 |
| Aguinaldo y Bono 14, al pagarlos | 8,000 | 666.40 |
| **Año** | **56,000** | **4,664.80** |

## 2. Diferencia con el costo laboral
- **Ley laboral:** un mes de salario por año, con el promedio de los últimos seis meses. Código de Trabajo, **art. 82** ([texto en sitio de gobierno](https://mcd.gob.gt/wp-content/uploads/2013/07/codigo-de-trabajo.pdf)).
- **Se suma la parte de seis meses del Bono 14** (Decreto 42-92, **art. 4**, [sitio de gobierno](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf)) **y del aguinaldo** (Decreto 76-78, **art. 9**, [copia secundaria](https://legalambientalgt.com/wp-content/uploads/2021/06/LEY-REGULADORA-DE-LA-PRESTACION-DEL-AGUINALDO-PARA-LOS-TRABAJADORES-DEL-SECTOR-PRIVADO.pdf)).
- **Cálculo:** (6 × 4,000 + 2,000 + 2,000) ÷ 6 = **Q4,666.67** por año, es decir, 9.72 % del sueldo.

**En el año casi no difieren: Q4,664.80 contra Q4,666.67.** El 9.72 % y el 8.33 % son lo mismo sobre bases distintas (sueldo solo, o sueldo más aguinaldo y Bono 14). Lo que cambia es el ritmo: Q388.89 parejos al mes contra Q333.20 con saltos en julio y diciembre. **No hay que subir el parámetro a 9.72:** contaría dos veces el aguinaldo y el Bono 14 y pasaría el tope. Si esos pagos se hacen fuera de Planilla, la provisión queda corta en Q666.40.

**Qué usar** (práctica y opinión):

| Caso | En la contabilidad | Para el ISR |
|---|---|---|
| Sobre utilidades, elige reserva | 8.33 % del sistema | Lo mismo, hasta el tope y el pasivo laboral. Debe estar en libros |
| Sobre utilidades, elige lo pagado | Sin reserva fiscal | La indemnización, al pagarla |
| Siempre indemniza a quien sale | La provisión del sistema, en cualquier régimen | Solo sobre utilidades |
| Solo paga por despido injusto | Ninguna. Con NIIF para pymes (sec. 28) no hay pasivo hasta que exista el compromiso de despedir; se revela | Según el método |

## 3. Valor de fábrica
**Recomiendo «ninguna», con la cifra cargada** para que «fiscal» funcione en cuanto se elija.
- Dos de los tres regímenes no deducen nada.
- En utilidades es una elección de método que después solo se cambia con permiso de la SAT. El sistema no debe inclinarla.
- Un gasto por despidos que quizá no ocurran no es una obligación segura.

**En contra:** el costo de Planilla sale más bajo y la empresa sobre utilidades puede olvidar la reserva. Se compensa con un aviso que no bloquee: «Está en régimen sobre utilidades: decida con su contador si llevará reserva para indemnizaciones».

**Alternativa aceptable:** dejar «fiscal» con la cifra cargada. Respeta P-10 y desbloquea, pero carga un gasto sin beneficio fiscal a pequeños y simplificados. No conviene decidirlo solo por el régimen: también cuenta si la empresa indemniza siempre.

## 4. Arreglo mínimo
**Sí, para desbloquear basta una migración** (para `arquitecto-de-datos`; el diseño da libre la Planilla `0127`):
- Clave `provision_indemnizacion_fiscal_pct`, valor `8.3300`, `vigente_desde` `2026-01-01`, como las demás cifras. La ley rige desde 2013, pero sin las otras cifras no se calcula nada anterior a 2026.
- Fuente: «Decreto 10-2012, art. 21 num. 8: reserva para indemnizaciones, hasta el 8.33 % del total de las remuneraciones anuales; Ac. Gub. 213-2013, art. 11».
- **Insertar solo si la clave no tiene ninguna fila.** Si soporte ya cargó la versión 1 con esa fecha, un `insert` simple choca con `parametros_legales_vigencia_unica` y detiene el migrador.
- Dejar rastro en `core.bitacora_superacceso`, como la 0017.
- No editar la 0001. Actualizar §22.12 y §24 del diseño y revisar las pruebas que esperen el error.

**Si además se cambia el valor de fábrica:** es un cambio de código. Hay que guardar «fiscal» explícito, con motivo, en las empresas que ya tengan recibos con esa provisión, para que no cambien en silencio. También habrá que fijar «fiscal» en las pruebas que dependen del valor de fábrica.

**Empresas que ya calcularon con «ninguna»:**
- No les cambia nada: su valor guardado manda, y lo aprobado no se recalcula.
- Si pasan a «fiscal», rige para lo que se calcule después. Las planillas sin aprobar deben recalcularse.
- Lo no provisionado del mismo ejercicio puede ir en una partida de ajuste del contador, dentro del tope y del pasivo. No recomiendo deducir reservas de ejercicios ya cerrados.
- Si están sobre utilidades y ya declararon deduciendo lo pagado, primero necesitan la autorización de la SAT.

## 5. Empresas de ejemplo

| Empresa | Qué usar | ¿Cambia algo? |
|---|---|---|
| Finca (pequeño) | **«ninguna»**, como está | **No.** El neto, el banco y la planilla no dependen de esto. M-1 (Q8,193.76) y S-1 (Q1,433.26) usan el factor 30.55 de Cultivos, que ya incluye 9.72 de indemnización como costo de gestión |
| Ferretería (simplificado) | No lleva Planilla | No |
| Oficina, A: Jocotal (simplificado, **sí** lleva Planilla) | **«ninguna»**, puesta de forma explícita | El Q31,230.64 es «antes de provisiones laborales»: **no cambia**. Con «fiscal», el resultado después de provisiones bajaría unos Q3,610 más: 849.66 × 4, más unos 211.84 del aguinaldo |
| Oficina, B: Llovizna (utilidades) | No lleva planilla. Si la llevara, «fiscal» | No |

- **Comentario por corregir:** `demo/finca/configuracion.ts:12`. El motivo pasa a ser «pequeño contribuyente: no deduce la reserva».
- **Texto por ajustar en DEMO-4:** `diseno-empresas-de-ejemplo.md:321-322` dice que la aplicación calcula también la indemnización de A.
- **Si se quiere enseñar la provisión a contadores:** A puede ir en «fiscal», diciendo que es contable y que no baja su ISR.
- **Si preguntan en la finca:** la planilla no provisiona la indemnización, pero el costo estimado de la siembra sí la incluye.

## 6. Sin confirmar en fuente oficial
1. **Art. 21 num. 8:** el texto viene del PDF del Congreso, pero lo leí por el reconocimiento de texto del buscador; no pude ver la página. El numeral, el 8.33 % y la base coinciden con tres copias; una de Studocu dice «8 %», que tomo por error. Alcanza para sembrar; conviene cotejar la imagen.
2. **Art. 11 del reglamento:** solo en copias. SAT y Minfin no me dejaron entrar. No revisé si el Ac. Gub. 167-2014 lo modificó.
3. **Texto oficial pendiente:** LAT art. 43 y fecha de vigencia, Ley del IVA art. 49 y Decreto 76-78 art. 9. Los arts. 82 (Código de Trabajo) y 4 (Decreto 42-92) también los leí por el buscador.
4. **Decreto 13-2026:** no leí el texto completo.
5. **Criterio de la SAT** sobre si «remuneraciones anuales» incluye aguinaldo, Bono 14 y bonificación incentivo: no encontré ninguno. Incluir los dos primeros es mi lectura del num. 4.
6. **NIIF para pymes, sec. 28:** no pude abrir el párrafo.
7. **«La reserva no usada se revierte como ingreso»** (P-34 y `diseno-planilla.md:2991`): no encontré artículo que lo diga. No debe citarse como ley.

## Preguntas para `representante-del-usuario`
1. ¿El valor de fábrica pasa a «ninguna», con aviso para quien está sobre utilidades (recomendado), o sigue en «fiscal» con la cifra cargada?
2. ¿Jocotal va en «ninguna» (recomendado) o en «fiscal» para enseñar la partida?

La migración de la cifra no depende de esas respuestas y puede avanzar ya.
