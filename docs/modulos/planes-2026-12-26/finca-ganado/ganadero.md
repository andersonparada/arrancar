# Dictamen del ganadero: alta de reses y cerdos (sección 5 de FINCA-GANADO.md)

**Veredicto: correcto con ajustes.** Hay dos errores que frenan el alta: toda res necesita arete, y la medicina puesta antes del conteo no se puede anotar con su fecha. **[N]** norma, **[P]** práctica u opinión mía, **[C]** visto en el código. No probé pantallas.

## 1. Errores del documento

| Dónde | Qué está mal | Corrección |
|---|---|---|
| §3, pregunta 1: «Reses con arete **o nombre**» | [C] En bovinos el arete es obligatorio; solo caballos, burros y mulas pueden ir por nombre (`identificacion-del-animal.ts`). La fila sin arete se rechaza, y la importación es todo o nada | Aretar antes del conteo o el mismo día. Si no hay aretes, asignar número provisional (SA-001) con marca visible y anotar el nombre |
| §4.4: anotar los retiros vigentes | [C] La aplicación no puede ser anterior al alta; en lote por cabezas, tampoco a su entrada | Fecha = día del conteo; **días de retiro = los que faltan**; en motivo, «puesta el __, antes del alta». Sin descargar bodega |
| §4.2: cerdos por cabezas | Correcto, pero incompleto. [C] El retiro vale para **todo el lote** | Separar cría y engorde: una cerda inyectada bloquearía la venta de los gordos |
| §4.3: importar reses | [C] La categoría vacía se calcula sin partos: **una vaca parida entra como novilla** | Escribir siempre la categoría en el Excel |
| §4.3: «Entrada» de cerdos | [C] La ventana abre en «Nacieron» | Cambiar a **«Ya estaban (inventario inicial)»**; si no, el reporte muestra nacimientos falsos |
| §4.5: cercos en «Con los animales» | Vale para reparar. Un cerco **nuevo** es una mejora | Labor aparte, marcada «construcción o mejora»; el contador confirma |
| §4 en general | No menciona guías, fierro ni carta de venta | Agregar la sección 5 de este dictamen |

## 2. Hoja de conteo inicial (para imprimir)

**CONTEO INICIAL DE ANIMALES.** Finca: __________ Municipio: __________ Fecha: __/__/____ Hora: ____ a ____

**A. Reses** (un renglón por animal)

| No. | Arete* | DIIO (si tiene) | Nombre o señas | Sexo* H/M | Castrado S/N | Categoría* | Edad aprox. | Raza | Fierro | Potrero / lote | Peso lb (¿báscula, cinta u ojo?) | Preñada S/N/? | Para qué* | De quién* y % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | | | | | | | |

**B. Cerdos** (un renglón por porqueriza y categoría)

| Porqueriza / lote* | Categoría* | Cabezas* (1.er conteo) | 2.º conteo | Peso promedio lb | De quién* y % | Señas |
|---|---|---|---|---|---|---|
| | | | | | | |

**C. Medicina puesta en los últimos 90 días** (si no se sabe el producto, no vender hasta preguntar al veterinario)

| Arete o lote | Producto (foto de la etiqueta) | Fecha en que se puso | Días de retiro de carne | No vender hasta | Días que faltan |
|---|---|---|---|---|---|
| | | | | | |

**D. Totales.** Vacas __ Novillas __ Terneras __ Destetes H __ M __ Terneros __ Toretes __ Novillos __ Toros __ **Reses ____**. Cerdas __ Primerizas __ Verracos __ Lechones __ Destetados __ Engorde __ **Cerdos ____**. Ajenos, incluidos arriba: ____
Contó: ____________ Contó: ____________ Dueño o encargado: ____________ (firmas)

**Cómo usarla**
- [C] El asterisco es obligatorio en el Excel, salvo la categoría, que se exige por el error de arriba. El Excel también pide Especie («Bovino»), Finca y Fecha de alta (el día del conteo para todos).
- [C] El peso va en **kilos**: libras × 0.4536. Si es a ojo, déjelo vacío en el sistema.
- «Para qué»: Cría, Leche, Doble propósito, Engorde, Trabajo, Reproductor o Descarte. «De quién»: Propio, De un tercero o En sociedad (con %).
- [P] Contar temprano, encerrados, dos personas por separado; si no coinciden, se cuenta de nuevo. No mover, comprar ni vender ese día.
- [C] Lote por cabezas: todo de un mismo dueño. Los cerdos ajenos o a medias van en su propio lote.
- [P] La preñez y los partos anteriores quedan en la hoja o en observaciones; el valor lo pone el contador.

## 3. Categorías

**Cerdos** [C]: las seis del sistema bastan. Las edades y pesos son guía de campo [P], no norma.

| Categoría | Qué es | Guía | Cómo se lleva |
|---|---|---|---|
| Lechón | Mama todavía | 0 a 4–6 semanas en finca chica | Cabezas |
| Destetado | Ya no mama | Hasta unas 55–65 lb | Cabezas |
| Cerdo de engorde | Macho castrado o hembra para vender | De 55–65 lb hasta la venta (unas 200–240 lb) | Cabezas; **nunca con arete** |
| Primeriza | Hembra escogida para cría, sin parir | Desde que se escoge | Cabezas (o arete) |
| Cerda | Ya parió | — | Cabezas (o arete) |
| Verraco | Macho entero para montar | — | Cabezas (o arete) |

- Lotes sugeridos: **CERDOS-CRÍA** (cerdas, primerizas, verraco y lechones mamando), **CERDOS-ENGORDE** (destetados y engorde) y uno aparte por dueño ajeno.
- Los cambios se anotan con «pasar cabezas». La cerda de descarte se vende como «Cerda»; no se pasa a engorde.
- [C] Con arete, una hembra de engorde saldría como «Primeriza» y un castrado no tiene categoría.

**Reses, guía** [P]: ternera o ternero (mama); destete (destetado); novilla (hembra grande sin parir); vaca (**ya parió**); torete (macho entero joven); novillo (castrado); toro (entero, de monta).

## 4. Labores con animales

[C] Planilla paga por **día, hora o destajo**, con unidad libre. Todas van en «Con los animales». Los precios los da el papá; no los propongo.

| Labor | Forma | Unidad | Nota |
|---|---|---|---|
| Cuidar reses (pastorear, agua, sal, revisar) | Día | jornal | Media jornada: por hora |
| Cuidar cerdos (comida, agua, lavar porqueriza) | Hora | hora | Suele ser parte del día |
| Ordeñar | Día u hora | jornal | Por vaca u ordeño, solo si así se paga |
| Dar silo, zacate o maíz | Hora | hora | Dar silo es de animales. **Sembrar, cortar y ensilar es de la milpa** |
| Vacunar, desparasitar, bañar, herrar, aretar, castrar | Día | jornal | Destajo «cabeza» si viene alguien de afuera |
| Atender partos o enfermos, de noche | Hora | hora | Hora extra o nocturna: abogado |
| Arrear, cargar o descargar | Destajo | viaje o cabeza | |
| Chapear potrero | Destajo | manzana, cuerda o tarea | Anotar los m² por unidad: cuerda y tarea cambian por lugar |
| Reparar cerco | Día | jornal | O destajo por metro o poste |
| Hacer cerco nuevo o porqueriza | Día o destajo | metro o jornal | **Construcción o mejora** |

- Para empezar bastan cinco: cuidar reses, cuidar cerdos, sanidad, chapear potrero y reparar cerco.
- El veterinario con factura **no** va en Planilla: es compra de servicio. Mínimo en destajo, domingos y descanso: `abogado-laboral-guatemala`.

## 5. Papeles para mover o vender

**[N] Reglamento para la Venta y Conducción de Semovientes**, Acuerdo Gubernativo del 16 de octubre de 1957. Leí el texto completo en el portal del MAGA; ahí no trae número. **No confirmé si sigue vigente ni con qué reformas.** Dice «semovientes», sin excluir cerdos.

| Caso | Papel | Artículo |
|---|---|---|
| Vender o comprar | **Carta de venta** ante el alcalde o notario; el vendedor comparece o manda apoderado | 1, 3 y 4 |
| Probar que es suyo | Matrícula del **fierro** si lo crió; la **carta de venta anterior** si lo compró | 2 |
| Pasar a otro municipio o departamento | **Guía de conducción** del alcalde. La carta de venta **no** sirve en el camino | 7, 8 y 9 |
| Mover en el mismo municipio, sin venta | **Constancia de la finca**, firmada y sellada: conductor, placa, origen, destino, fierro y fecha | 11 |
| Llevar al rastro | **Guía especial** del dueño, con fierro y firma registrados; si no, guía del alcalde | 12 |
| Al llegar | Entregar la guía en la municipalidad en 24 horas | 13 |
| Horario | A pie, de 4:00 a 19:00; en vehículo, de 6:00 a 18:00 | 14 |
| Ir sin guía | Multa, animales en depósito y **presunción de hurto** | 15 y 16 |

**[N] MAGA**
- **Acuerdo Ministerial 119-2026 (SINART)**, publicado el 15 de julio de 2026. Según la prensa, prevé DIIO para bovinos, DIO para cerdos y la **Guía Única de Movilización y Control Sanitario (GUIASA)**, obligatoria entre las zonas que fijen los planes de cada programa y en cambios de propiedad; la aplicación es gradual. **No pude leer el acuerdo ni citar artículos.**
- La GUIASA cubre bovinos y cerdos, no tiene costo y pide el código (CUE) de origen y destino. Lo sé por resúmenes de búsqueda. Uno habla de **vigencia** de 48 horas y otro de **respuesta** en 48 horas: hay que preguntarlo.
- **Acuerdo Ministerial 394-2009**, arts. 2 y 3 (leído): el manual de bioseguridad obliga a **todo productor de cerdos**. Para reproductores nuevos pide granja libre de peste porcina clásica, análisis negativo y 30 días de cuarentena (6.1.2). [P] En finca chica casi nadie lo cumple completo; como mínimo, aparte 30 días a todo cerdo comprado. No confirmé su vigencia.
- **Gusano barrenador:** hay emergencia sanitaria y revisión en puestos de control. No encontré la norma que diga qué certificado piden. [P] Revisar heridas antes de cargar y no mover animales con gusanera.

**Antes del primer día**
1. Buscar la matrícula del fierro y las cartas de venta de lo comprado; guardar foto.
2. Preguntar en la **municipalidad**: carta y guía (costo, horario), **si las exige para cerdos** y qué pide en una venta dentro del municipio, que el reglamento no aclara.
3. Preguntar en la **sede del MAGA**: cómo sacar el CUE, si ya exige GUIASA, DIIO y DIO en su zona, y qué revisan por el gusano.

**En cada venta:** revisar retiro → carta de venta → guía (**si se lleva el comprador, no sale sin ella**) → anotar comprador, DPI, placa y cabezas → venta en Ganadería con número de guía → cobro y factura en Ventas y cobros. El sistema solo avisa si falta la guía; está bien así mientras no se confirme la norma.

## 6. Preguntas para agregar al papá (con mi recomendación)

- ¿Tiene fierro matriculado, y a nombre de quién? Si no, matricularlo antes de la primera venta.
- ¿Quién saca la guía, él o el comprador? Que la saque él o guarde copia.
- ¿Cuántas reses están sin arete? Comprarlos antes del conteo.

**No cotejé:** texto del SINART y de la GUIASA (sitios con acceso negado), vigencia del reglamento de 1957, tasas municipales, registro sanitario de granjas porcinas y razas de cerdo. Potreros y silo quedan por ver con `agronomo-guatemala`.

**Fuentes:** [Reglamento de 1957](https://apps.maga.gob.gt/Normativas/Normativas/Download/465) · [AM 394-2009](https://apps.maga.gob.gt/normativas/Normativas/Download/1369) · [La Hora, SINART](https://lahora.gt/?p=992543) · [Infobae, AM 119-2026](https://www.infobae.com/guatemala/2026/07/15/el-gobierno-de-guatemala-pone-en-marcha-sistema-para-registrar-la-trazabilidad-de-los-productos-animales-vegetales-e-hidrobiologicos/) · Solo por resumen de búsqueda: [trámite GUIASA](https://www.tramites.gob.gt/servicio/3337/), [formulario](https://apps.maga.gob.gt/simplificacion/Formularios/Download/762), [AGN, barrenador](https://agn.gt/maga-declara-estado-de-emergencia-de-sanidad-animal-por-brotes-de-gusano-barrenador/)
**Código:** `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/ganaderia/` (`dominio/identificacion-del-animal.ts`, `dominio/categoria-propuesta.ts`, `aplicacion/casos-uso/sanidad/`, `http/animales.columnas.ts`)