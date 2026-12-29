# Dictamen del contador: flujo de efectivo, libro impreso y restos del cierre (2026-12-28)

**Veredicto: correcto con ajustes.** Las cifras del cierre cuadran. Fallan la presentación del flujo (C6), la composición del libro impreso (C8) y dos omisiones que encontré al leer el código. Revisé solo por lectura.
Abreviaturas: `C/` = `servidor/src/modulos/contabilidad/`; ER = estado de resultados.

## 1. C6: flujo de efectivo con apertura a mitad de año

**Causa.** El ER incluye la apertura (`C/aplicacion/casos-uso/estados/armador-de-estados.ts:124-127`) y el flujo la excluye (`:132-136`). Los 106,000 son correctos como resultado desde el 1 de febrero, pero están mal rotulados: el lector espera los 136,000 del ER. Poner 136,000 sin más tampoco sirve, porque contaría dos veces los 30,000 de enero, que ya están en el efectivo inicial.

**Regla.** El flujo parte de la utilidad neta del ER y resta en renglón propio lo que trajo la apertura.

**Ejemplo, segundo cierre de QA-19.** QA-19 no da la composición del activo. Supongo que todo es efectivo y que los 9,000 de impuesto nacieron después de enero y siguen por pagar.

| Flujo de efectivo 2027 | Q |
|---|---:|
| Resultado neto del período (igual al ER) | 136,000 |
| Menos: resultado anterior al 01/02/2027, incluido en la apertura | (30,000) |
| Variación en Impuestos por pagar | 9,000 |
| **Total operación** | **115,000** |
| **Total inversión** | **0** |
| Variación en Capital (retiros del dueño) | (80,000) |
| **Total financiamiento** | **(80,000)** |
| **Variación del efectivo** | **35,000** |
| Efectivo al inicio (saldo de apertura al 01/02/2027) | 530,000 |
| **Efectivo al final** | **565,000** |

Cuadre: activo 565,000 = pasivo 9,000 + patrimonio 556,000. Si hubo utilidad, el renglón resta; si enero dio pérdida, suma («Más: pérdida anterior al…»).

| Estado | Qué muestra |
|---|---|
| Resultados | 136,000, sin cambio. Nota: «Incluye Q30,000 de resultado neto anterior al 01/02/2027, cargado en la apertura (ingresos Q…, costos y gastos Q…)» |
| Balance | Capital menos retiros 420,000; resultado del ejercicio 136,000; total 556,000 |
| Patrimonio | Inicial 500,000; variación 56,000 (136,000 − 80,000); final 556,000. Nota: «El saldo inicial es el de la apertura sin el resultado de enero» |
| Flujo | El de arriba. Nota: «La contabilidad empezó el 01/02/2027. No incluye los cobros y pagos de enero; su efecto está en el efectivo inicial» |

- **La nota del ER es necesaria.** Hoy el ER «01/02 a 28/02» también suma enero sin decirlo (`C/infraestructura/persistencia/consultas-de-estados.drizzle.ts:71`). Mantendría la cifra y agregaría la nota en todo rango que contenga esa apertura.
- **Apertura del 1 de enero:** no cambia nada; sus resultados son de años anteriores (`:32`).
- **Ganancia de enero en una sola cifra:** ER y flujo dan 106,000 y el patrimonio 136,000. No lleva renglón, pero sí nota en los tres estados.

**Qué cambia**
- `armador-de-estados.ts:131-141`: leer además los resultados de la apertura del rango, solo en cuentas de resultados.
- `C/dominio/estados/flujo-de-efectivo.ts:72-73`: neto completo y fila `resultado_de_la_apertura`, solo si no es cero. Ajustar `:64-67` y `:86`. La variación y la prueba de cuadre no cambian.
- El comparativo de 2028 funciona: `comparativo.ts:28` une filas por clave.
- `C/aplicacion/dto/estados.dto.ts`: campo de notas para pantalla, Excel e impreso.

Sin migración.

## 2. C8: plantilla del libro impreso

Archivo: `C/aplicacion/casos-uso/impresion/documento-de-estados.ts`. Pantalla y Excel ya ordenan bien (`C/aplicacion/exportacion/hojas-de-estados.ts:50-60`); el impreso pega las utilidades al final (`:50`) y los totales después del patrimonio (`:41-44`). Reutilicen un solo orden para los tres.

| Balance general | Estado de resultados |
|---|---|
| ACTIVO | Ingresos: rubros; **Total ingresos** |
| Activo corriente: rubros; total | Costos: rubros; **Total costos** |
| Activo no corriente: rubros; total | **UTILIDAD BRUTA** |
| **TOTAL ACTIVO** | Gastos de operación: rubros; total |
| PASIVO | **UTILIDAD DE OPERACIÓN** |
| Pasivo corriente: rubros; total | Otros ingresos y gastos: rubros; total |
| Pasivo no corriente: rubros; total | **UTILIDAD ANTES DEL ISR** |
| **TOTAL PASIVO** | Impuesto sobre la renta (un renglón, sin total) |
| PATRIMONIO: rubros | **UTILIDAD NETA DEL PERÍODO** |
| **TOTAL PATRIMONIO** (una vez) | Nota de apertura, si aplica |
| **TOTAL PASIVO Y PATRIMONIO** (nuevo; igual al activo) | |

Si el importe es negativo: «Pérdida bruta», «Pérdida de operación», «Pérdida antes del ISR», «Pérdida neta».

**Flujo:** el del punto 1. **Falta un renglón:** el impreso omite «Cuentas sin clase de flujo» (`:58-65`), que la pantalla sí muestra (`armado-de-estados.ts:24`, en el cliente). Con cuentas sin clasificar, el libro no sumaría.

**Patrimonio:** como está, más su nota.

**Orden:** balance, resultados, patrimonio, flujo, notas y firmas.

**Firmas:** una vez, al final. No deben partirse ni quedar solas en un folio: el bloque (`bloque-de-firmas.ts:11-15`) debe ser indivisible y, si no cabe, llevarse consigo las últimas filas de lo anterior. Hoy `C/dominio/impresion/documento-impreso.ts:64` solo reserva la cabecera y una fila. Que cada estado empiece en folio nuevo es opcional; no lo recomiendo, porque gasta folios.

**Ahorro de folios (opinión):** no imprimir rubros en cero en ambos períodos; `unirFilas` ya admite `sinCeros` (`comparativo.ts:26`).

**Urgencia:** antes de la primera impresión definitiva, porque lo impreso en folios habilitados no se corrige igual que una pantalla.

## 3. «Ajustes de ejercicios anteriores»

**Confirmo «Hace falta»** (`C/dominio/uso-de-roles.ts:60`). No conviene pedirlo solo al cerrar el año:
- El cierre lo exige (CIERRE-ANUAL §4.2).
- Con un año cerrado, anular algo de ese año sin el enlace falla (`C/aplicacion/casos-uso/hechos/ajustador-de-reversa.ts:65-66` y `:108-111`).
- La marca solo orienta, no bloquea (`uso-de-roles.ts:4`), y la nomenclatura sugerida ya lo enlaza a 3.1.07 (`C/sugeridos/enlaces-principales.ts:11`).

No debe impedir el cierre de un mes; sí el del año.

## 4. Restos

Una finca que empieza en febrero de 2027 cierra su primer año en 2028. Por eso casi nada del cierre anual urge.

**Antes de febrero de 2027**

| Resto | Por qué |
|---|---|
| C6, C8 y «sin clase de flujo» en el impreso (este informe) | Afectan el primer reporte o el primer folio |
| Firma de la «Propuesta 4» por el contador de la finca | Cambiar cuentas con movimientos cuesta más |
| Avisos mensuales técnicos: `C/aplicacion/casos-uso/cierre/hallazgos-del-mes.ts:172` | Salen cada mes. Citan artículo y multa de Q5,000, y el diseño (§13) dice que ninguna pantalla cita ley sin cotejar |
| Depósito con faltante: al bajar lo sin recibo, el faltante desaparece sin aviso (`correccion-de-deposito.ts:46-48`) | Es dinero; basta un aviso |
| Depósito de otra fecha: el texto da un saldo que no es el de ese día (`dinero-sin-recibo.ts:28`, `:33`) | Usar «con fecha… puede depositar hasta…» |
| Mensaje de día común que manda a «Novedades» cuando vino de la cuadrilla (`arreglos-de-dia-comun.ts:94`) | Deja al operador sin salida |
| Horas de medio asueto pagadas con otra tarifa que el destajo | Lo confirma `abogado-laboral-guatemala` antes de la primera planilla |
| Ver a 390 px depósito, mostrador y revisión del mes | Uso diario en celular |

**Después**

| Cuándo | Restos |
|---|---|
| Septiembre de 2027 | Tiempo del cierre con 250 cuentas; ingresos y gastos separados por signo y no por rubro (`cifras-del-ejercicio.ts`); parejas de reversas que se anulan; respuesta tardía al cambiar de año; lista exacta de facturas tardías; rechazos de la base que salen como error 500 |
| Primera sociedad o régimen sobre utilidades (con CA-3b) | Pagos trimestrales de ISR e ISO por acreditar; auditoría del enlace de reserva legal |
| Con CA-13 | Distinguir año definitivo por impresión o por decisión |

**No vale la pena:** la doble consulta de `llevadoPorElCierre`, el índice de constancias anuladas, los años hasta 2999, `confirmaDiarioAntesDelCierre` ignorado en otros libros, la compensación exacta entre años, los huecos que solo se alcanzan con SQL directo y las pruebas que repiten casos ya cubiertos. Varios restos ya los resolvió CA-DET (§7.1 y caso C por la ruta real, diciembre saltado, enero sin el 13 impreso, textos sin ganancia); conviene tacharlos.

## Fuentes y límite

- **Ley:** libros obligatorios, incluido el de estados financieros: Código de Comercio, art. 368, reformado por el [Decreto 40-99](https://guatemala.justia.com/nacionales/modificaciones/decreto-no-40-1999-oct-27-1999/gdoc); solo vi el resumen de esa página. **No pude leer el texto de los arts. 374 y 377** (el [PDF del Decreto 2-70](https://www.icnl.org/wp-content/uploads/codcomercio.pdf) no se dejó extraer). La exigencia de firmas del art. 374 que cita el código queda sin cotejar.
- **Técnica contable:** partir del resultado y ajustarlo es el método indirecto ([INCP](https://incp.org.co/publicaciones/infoincp-publicaciones/estandares-internacionales/niif-normas-internacionales/2016/04/definiciones-para-comprender-mejor-el-estado-de-flujos-de-efectivo/), visto en resumen de búsqueda). Es la sección 7 de la NIIF para las PYMES; no pude abrir la norma, así que no cito párrafos.
- **Mi criterio:** el renglón de apertura, las notas, omitir ceros, el orden de los estados y las prioridades. No encontré norma guatemalteca que fije esos renglones.

## Preguntas para `representante-del-usuario`

1. ¿Se omiten en el impreso los rubros en cero en ambos períodos? Recomiendo sí.
2. ¿El ER de un mes que contiene la apertura conserva enero con nota, o lo excluye? Recomiendo conservarlo: excluirlo rompería el cuadre con el balance si el libro se pide de febrero al cierre.
