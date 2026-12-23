# Labores por cultivo: dictamen del agrónomo (2026-12-23)

Reemplaza las cuatro listas del §12 de `diseno-centros-de-costo.md`. Lo aplica CC-3 (tabaco, milpa, papaya) y CC-6 (banano y plátano).

**Dictamen de `agronomo-guatemala` sobre §12 (Semillas, CC-3 y CC-6): correcto con ajustes.** La idea sirve: un botón por cultivo, sin precio y editable. Lo que hay que corregir son nombres que chocan entre cultivos, labores que faltan y tres vueltas.

**Marcas**
- **[F]** Fuente leída por extractos de la herramienta, no completa. BGI es el pacto de Bananera Guatemalteca Independiente 2013-2016; FM, el de Frutera del Motagua 2011-2014.
- **[E]** Solo visto en el resumen del buscador.
- **[P]** Práctica, sin fuente.
- **[O]** Opinión mía.
- **[C]** Código o diseño leído.

**Límite principal:** solo el banano tiene fuente guatemalteca de unidades y vueltas. En tabaco, milpa y papaya, la forma de pago y la unidad son [P] y hay que confirmarlas en la finca.

## 1. Reglas para leer las tablas

1. **`unidad_sugerida` solo se llena si lo usual es destajo.** «Traer las labores de Cultivos» crea destajo cuando hay unidad y pago por día cuando no la hay [C]. Con unidad en todas, las labores de jornal nacerían a destajo.
2. **«superficie»** no es un texto fijo. Al tocar el botón se escribe la unidad de la empresa (`parcelas.unidades.unidad_para_mostrar`: manzana, hectárea o cuerda; si es m², «hectárea»).
3. **La tarea** que vale el jornal es pago por día con su `medida`. Solo es destajo si se paga por cada tarea.
4. **Marcada = No:** aparece en la ventana sin marcar.
5. **«Ya existe»:** no se crea ni se cambia. Si trae unidad o vuelta, se ofrece sin marcar, como ya hace §12 con la vuelta.
6. **«Es cosecha»** solo en la labor que separa el producto de la planta. Acarreo, empaque, desgrane y ensartado no lo son.
7. **Insumos = Sí** cuando gasta material. Sin eso, la labor no sale al anotar una aplicación [C].

## 2. Listas finales

### Banano y plátano

| Labor | Le dicen también | Para qué | Pago usual | `unidad_sugerida` | Se repite | Cosecha | Rubro | Insumos | Marcada |
|---|---|---|---|---|---|---|---|---|---|
| **Deshije** | Poda, deshijado | Dejar madre, hijo y nieto; quitar los demás | Destajo; en plátano pequeño, por día [P] | superficie [F: hectárea neta en BGI, acre en FM] | 42 días [F, BGI art. 50] | No | Labores culturales | No | Sí |
| **Deshoje** | Deshoje de protección, despeje | Quitar la hoja que roza el racimo; incluye desviar hijos | Destajo | superficie [F] | 7 días [F, BGI art. 51] | No | Labores culturales | No | Sí |
| **Deshoje de sigatoka** | Saneo, despunte, cirugía | Quitar hoja enferma | Destajo | superficie [F] | 7 días [P]; BGI no fija ciclo | No | Control fitosanitario | No | Sí |
| **Embolse** | Enfunde, encinte | Poner bolsa y cinta de edad. Incluye desmane y desbellote si van en la misma pasada | Destajo | racimo [F, BGI art. 49 y FM art. 32] | 4 días: dos vueltas por semana [F, BGI art. 49]. En plátano, 7 [P] | No | Labores culturales | Sí | Sí |
| **Desflore** | Desdede, quitar flor | Quitar flores y dedos sobrantes | Destajo | superficie [F] | 3 días: tres vueltas por semana [F, BGI art. 49] | No | Labores culturales | No | Sí. El platanero suele quitarla [P] |
| **Apuntalado** | Amarre, reenguíe, puntal | Que la mata no se caiga con el racimo | Destajo. En FM va dentro del embolse, por racimo | superficie [F, BGI art. 52, para el reamarre] | 14 días: «semanal o catorcenal» [F, BGI art. 52] | No | Labores culturales | Sí | Sí |
| **Limpia de drenes** | Chapeo de canales, quíneles, zanjas | Que salga el agua. No es abrir canales nuevos | Destajo; por día en finca pequeña [P] | metro [F, BGI art. 56]; FM usa m² | 91 días: máximo trece semanas [F, FM art. 32, nota 5] | No | Labores culturales | No | Sí |
| **Mantenimiento de cable vía** | Engrase, cablero | Engrasar y reparar cable y carritos | Día u hora [P] | — | Sin vuelta fija | No | Cosecha | No | **No**: el platanero sin cable no la usa |
| **Corte de racimo** | Corte, cosecha, corta | Calibrar, cortar y llevar a la empacadora | Destajo, por cuadrilla [F, FM art. 37]. En plátano, por día, racimo o ciento [P] | caja | Según la fruta, sin vuelta | **Sí** | Cosecha | No | Sí |
| **Empaque** | Empacadora, encajado | Desmanar, lavar, pesar y encajar | Destajo, por cuadrilla [F, FM art. 38] | caja | Sin vuelta | No | Cosecha | Sí | Sí |
| Resiembra (ya existe) | Repique | Reponer matas perdidas | Día [F, FM]; por planta [F, BGI] | — | 14 días en BGI (art. 57). No proponerla: la usan todos los cultivos | No | Siembra | Sí | — |
| Fertilización (ya existe) | Abonada | Abonar | Destajo | saco [F, BGI art. 54]; FM usa acre | 30 días [P]. BGI manda 4 semanas, pero solo en el cuidado de la resiembra | No | Fertilización | Sí | — |
| Control de malezas (ya existe) | Quema, herbicida | Aplicar herbicida | Destajo | superficie [F] | 45 días [P] | No | Labores culturales | Sí | — |
| Chapeo (ya existe) | Chapea, chapia | Limpiar a machete | Destajo o día | superficie [F, FM] | Sin vuelta | No | Labores culturales | No | — |
| Acarreo (ya existe) | Jalado, garrucha | Llevar la fruta, solo si se paga aparte | Día o caja [P] | — | Sin vuelta | No | Cosecha | No | — |

### Tabaco

| Labor | Le dicen también | Para qué | Pago usual [P] | `unidad_sugerida` | Se repite | Cosecha | Rubro | Insumos | Marcada |
|---|---|---|---|---|---|---|---|---|---|
| **Semillero** | Almácigo, pilonera | Sacar la planta | Día | — | No | No | Siembra | Sí | Sí. Quítela si compra pilón |
| **Trasplante** | Siembra, pegar | Pasar la planta al campo | Día; también surco o ciento de plantas | — | No | No | Siembra | Sí | Sí |
| **Calza** | Aporque, aporcado | Arrimar tierra al pie | Día; también surco o tarea | — | 1 o 2 veces [P] | No | Labores culturales | No | Sí |
| **Limpia** | Azadoneada, desyerbo | Quitar monte con azadón o machete | Día o tarea | — | 2 o 3 veces [P] | No | Labores culturales | No | Sí |
| **Capado** | Capa, despunte [E], desbotonado | Quitar la flor para que engorde la hoja | Día; también surco | — | 2 o 3 pasadas, porque no florece parejo [P] | No | Labores culturales | No | Sí |
| **Deshije de tabaco** | Deschuponado, desbrote | Quitar los hijos que salen tras la capa | Día; también surco | — | 3 o 4 veces, cada 5 a 8 días [E, manual de Canarias, no de Guatemala] | No | Labores culturales | No | Sí |
| **Corte de mata** | Corte entero | Cortar la planta completa, usual en Burley [P] | Día; también surco | — | No | **Sí** | Cosecha | No | **No**: depende del tipo de tabaco |
| **Enfardado** | Hacer pacas, empacado | Prensar y amarrar lo clasificado para la tabacalera | Día; también paca o quintal | — | No | No | Curado y clasificación | Sí | Sí |
| Corte de hoja (ya existe) | Corte, pizca | Cortar la hoja madura de abajo hacia arriba, usual en Virginia | Día; también sarta, junto con el ensartado | — | Cada 7 días, varios cortes [P] | **Sí** | Cosecha | No | — |
| Ensartado (ya existe) | Ensarte, encujado | Poner la hoja en hilo o vara y colgarla en la galera | Destajo | sarta (o cuje, o vara) | Con cada corte | No | Curado y clasificación | No | — |
| Curado (ya existe) | Horneado, atizar | Cuidar horno o galera | Día, hora o turno | — | Diario mientras cura | No, es transformación | Curado y clasificación | No | — |
| Clasificación (ya existe) | Escogida, apartado | Separar por calidad | Día; también quintal | — | No | No | Curado y clasificación | No | — |

Ya existen y no se tocan: Preparación de suelo, Resiembra, Fertilización, Fumigación, Riego y Acarreo.

### Milpa (maíz de grano y para silo)

| Labor | Le dicen también | Para qué | Pago usual [P] | `unidad_sugerida` | Se repite | Cosecha | Rubro | Insumos | Marcada |
|---|---|---|---|---|---|---|---|---|---|
| **Limpia** | Primera y segunda limpia, azadoneada | Quitar monte | Día o tarea; también cuerda | — | 1 o 2 veces. ICTA Petén: a los 15 días de sembrar [E] | No | Labores culturales | No | Sí |
| **Calza** | Aporque, aterrada | Arrimar tierra; suele ir con la segunda limpia | Día o tarea; también cuerda | — | 1 vez | No | Labores culturales | No | Sí |
| **Dobla** | Doblada | Doblar la caña para que seque la mazorca. ICTA Petén: con el grano camagua [E] | Día o tarea; también cuerda | — | 1 vez. Solo grano | No | Labores culturales | No | Sí |
| **Tapisca** | Tapixca, pizca, cosecha | Cortar la mazorca; incluye destuzar si se hace en la misma pasada | Día; también red, costal o cuerda | — | 1 vez. Solo grano | **Sí** | Cosecha | No | Sí |
| **Desgrane** | Aporreo, desgranada | Sacar el grano, a mano o a máquina | Destajo | quintal | 1 vez. Solo grano | No | Cosecha | No | Sí |
| **Secado** | Asoleado, patio | Bajar la humedad | Día | — | Varios días. Solo grano | No | Cosecha | No | **No** |
| **Corte para silo** | Corte de milpa verde | Cortar la planta y sacarla a la picadora | Día; también tarea o viaje | — | 1 vez. Solo silo | **Sí** | Cosecha | No | Sí. Quítela si la máquina corta y pica a la vez |
| Picado y ensilado (ya existe) | Llenado, tapado | Picar, apelmazar y tapar | Día u hora | — | No | No, es transformación | Ensilado | No | — |

Ya existen y no se tocan: Preparación de suelo, Siembra, Resiembra, Fertilización («abonada»), Control de malezas, Fumigación y Acarreo.

### Papaya

| Labor | Le dicen también | Para qué | Pago usual [P] | `unidad_sugerida` | Se repite | Cosecha | Rubro | Insumos | Marcada |
|---|---|---|---|---|---|---|---|---|---|
| **Semillero** | Almácigo, pilonera | Sacar la planta | Día | — | No | No | Siembra | Sí | Sí. Quítela si compra pilón |
| **Ahoyado** | Hoyado, estaquillado | Marcar y abrir hoyos | Destajo o día | hoyo | No | No | Preparación de tierra | No | Sí |
| **Trasplante** | Siembra | Pasar la planta al campo | Día; también planta | — | No | No | Siembra | Sí | Sí |
| **Limpia** | Plateo, desyerbo | Quitar monte y limpiar alrededor del tronco | Día o tarea | — | Cada 30 a 45 días | No | Labores culturales | No | Sí |
| **Sexado** | Raleo de plantas, entresaque | Al florear, dejar la planta que conviene (hermafrodita) en cada postura | Día | — | 1 o 2 pasadas | No | Labores culturales | No | Sí |
| **Raleo de fruta** | Entresaque de fruta | Quitar fruta apretada o deforme | Día | — | 15 días [P]. Un texto colombiano dice 8 [E] | No | Labores culturales | No | Sí |
| **Deshoje de papaya** | Desbrote, deshije, saneo | Quitar hojas viejas y brotes del tronco | Día | — | 15 días [P] | No | Labores culturales | No | Sí |
| **Arranque de enfermas** | Saneo de virus, eliminar plantas | Recorrer y sacar plantas con virus. Hawái recomienda revisiones frecuentes [E] | Día | — | 7 días [P] | No | Control fitosanitario | No | Sí |
| **Empaque** | Empapelado, encajado | Lavar, envolver y encajar | Destajo | caja | Con cada corte | No | Cosecha | Sí | **No**: a coyote suele ir a granel |
| Corte (ya existe) | Cosecha, corta | Cortar fruta «rayada» o pintona | Destajo o día | caja (o canasta) | 1 o 2 veces por semana | **Sí** | Cosecha | No | — |

Ya existen y no se tocan: Preparación de suelo, Resiembra, Fertilización, Fumigación, Riego y Acarreo.

### Lugar y vuelta (reemplaza la tabla de CC-6)

| Labor | Lugar | Vuelta propuesta |
|---|---|---|
| Deshije | Pante | 42 días (fuente: BGI art. 50) |
| Deshoje | Pante | 7 días (fuente: BGI art. 51) |
| Deshoje de sigatoka | Pante | 7 días (práctica) |
| Embolse | Pante | 4 días (fuente: BGI art. 49). La ventana dice «En plátano, lo usual es 7» |
| Desflore | Pante | 3 días (fuente: BGI art. 49) |
| Apuntalado | Pante | 14 días (fuente: BGI art. 52) |
| Limpia de drenes | Pante | 91 días (fuente: FM art. 32, nota 5) |
| Fertilización | Pante | 30 días (práctica), sin marcar |
| Control de malezas | Pante | 45 días (práctica), sin marcar |
| Resiembra | Pante | Sin vuelta |
| Corte de racimo, Mantenimiento de cable vía | Cable si la empresa usa zonas; si no, pante | Sin vuelta |
| Empaque | Toda la siembra | Sin vuelta |
| Raleo de fruta, Deshoje de papaya | Parcela | 15 días (práctica) |
| Arranque de enfermas | Parcela | 7 días (práctica) |
| Todas las de tabaco y milpa | Parcela | Sin vuelta: duran pocas semanas y después el aviso quedaría encendido hasta cerrar la siembra |

## 3. Qué cambió frente al diseño (nota corta para §12)

| Decía | Queda | Por qué |
|---|---|---|
| Corte de banano | **Corte de racimo** | El botón también es del platanero |
| Acarreo de banano | **Sale**; se usa «Acarreo» | En FM el traslado ya va en el precio por caja del corte (art. 37). Dos labores «por caja» invitan a pagarlo doble |
| Drenes | **Limpia de drenes** | «Drenes» no dice qué se hizo. Abrir canales nuevos es otra cosa y puede ser una mejora: consultar a `contador-guatemala` |
| Un solo Deshoje | **Deshoje** y **Deshoje de sigatoka** | FM les pone precios distintos |
| Deshoje en papaya | **Deshoje de papaya** | Con el mismo nombre se saltaría, y la papaya heredaría unidad, pante y vuelta del banano |
| Raleo | **Sexado** y **Raleo de fruta** | Son dos trabajos, en meses distintos |
| Aporque | **Calza**, compartida con milpa | Una finca con los dos cultivos tendría dos labores y dos precios para lo mismo |
| Abonada | **Sale**; se usa «Fertilización» | Sería la misma labor dos veces, y la nueva no admitiría insumos. Quien quiera, le cambia el nombre |
| Embolse, 7 días (práctica) | **4 días, con fuente** | Corrijo mi propia respuesta (§20.1, Centros 5): BGI manda dos vueltas por semana |
| Deshoje, 7 días (práctica) | **7 días, con fuente** | BGI art. 51 |
| Desflore, Apuntalado y Drenes, sin vuelta | **3, 14 y 91 días, con fuente** | BGI arts. 49 y 52; FM art. 32 |
| — | **Se agregan** Semillero, Enfardado, Corte de mata, Desgrane, Secado, Corte para silo, Ahoyado, Arranque de enfermas y Empaque en papaya | Faltaban trabajos que se pagan casi siempre. Sin «Corte para silo», la milpa de silo no tenía labor de cosecha |

**No conviene traer** (son de una sola finca, o ya van dentro de otra)
- **Banano:** desvío de hijos, destalle, plateo, colocación de cinta, hechura de estacas, lavado de carritos y fumigación aérea, que es servicio contratado. Desmane y desbellote solo aparte si se pagan aparte.
- **Tabaco:** colgado y descolgado de galera, acarreo de leña.
- **Milpa:** destuce aparte, pajareo, corte de elote.
- **Papaya:** plateo aparte, apuntalado.

**Nombres que cambian por región** [P]
- Aporque, calza o aterrada; tapisca o pizca; aporreo o desgrane; semillero o almácigo; sarta, cuje o vara; red o costal; chapeo, chapea o chapia.
- La cuerda y la tarea no miden igual en todas partes. Nunca sembrar una equivalencia: la medida la escribe la empresa.

## 4. Semillas «Sección», «Pante» y «Banano»

| Semilla | Veredicto | Detalle |
|---|---|---|
| **Sección** | Correcta | Agrupa pantes. «Se recorre por vueltas»: no |
| **Pante** | Correcta | [F] BGI art. 48 Bis usa la palabra. Es usual en banano y también se oye en café y caña [P]. No tiene medida fija: no sugerir superficie. Por vueltas: sí, editable |
| **Cable y válvula** | Bien que no entren como tipo de parcela | No son tierra |
| **Banano** | Correcta con datos | `clase: permanente`, `plantacion`, 9 meses de formación, 300 días a la primera cosecha, 120 meses de vida productiva (todo [P], editable), unidad «caja», **sin** rendimiento esperado |

- **La caja no pesa igual en todas partes.** BGI paga sobre 19.4 kg y ajusta las demás en proporción (art. 48). No sembrar un peso.
- **Empresas que ya existen.** §12 dice que para ellas «sirve el botón», pero el botón solo trae labores. Sección, Pante y Banano se crean a mano o los pone el guion de la demo. Conviene escribirlo así.

## 5. Ajustes que piden estas listas

| # | Hallazgo | Propuesta | Cuándo |
|---|---|---|---|
| 1 | §13.3 cuenta la vuelta desde la siembra si la labor nunca se anotó. Embolse, desflore, apuntalado y raleo de fruta saldrían «atrasados» durante meses, en plantas que aún no paren | Mientras no haya una primera vez, decir «Aún no se ha hecho», sin atraso ni borde grueso. **Obligatorio si se adoptan estas vueltas** | CC-10a y CC-8 |
| 2 | La ventana necesita más que el nombre | Cada renglón trae rubro, insumos, cosecha, unidad y si viene marcada | CC-3 |
| 3 | A una labor existente solo se le ofrece la vuelta | Ofrecer también la unidad, sin marcar: «Corte ya existe: ponerle la unidad caja», con aviso de que vale para todos los cultivos | CC-3 |
| 4 | Corte de racimo y Empaque se pagan por cuadrilla | La oficina debe elegir «Total del grupo» en Planilla. Ponerlo en la ayuda | Ayuda |
| 5 | Hay bananeras que pagan por **acre** [F, FM], y la empresa solo puede elegir manzana, hectárea, cuerda o m² | «Acre» se puede escribir como unidad de pago, pero la cantidad no saldrá sola del área | Antes del primer bananero |

## 6. Preguntas

| Para | Pregunta | Recomiendo | ¿Frena? |
|---|---|---|---|
| `representante-del-usuario` | ¿«Corte de racimo» en vez de «Corte de banano», que él ya había aceptado? | Sí | No |
| `representante-del-usuario` | ¿Embolse con 4 días en vez de los 7 que adoptó por mi respuesta anterior? | Sí: 4, y quien siembra plátano pone 7 | No |
| Dueño, sin prisa | En la finca de su papá: ¿el tabaco se corta por hoja o por mata, y el ensarte se paga por sarta, cuje, vara o día? ¿El corte de papaya va por caja, canasta o día? | Mientras responde, sirven las listas de arriba | No |

## 7. Fuentes

- [F] [Pacto de Bananera Guatemalteca Independiente 2013-2016](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-suscrito-entre-la-compa-a-bananera-guatemalteca-independiente-sociedad-an-nima-y-el-sindicato-de-trabajadores-de-la-empresa-taylor-presa-y-compa-a-limitada-2013-2016/), arts. 47 a 57. El art. 48 Bis lo tomo de mi estudio 4.
- [F] [Pacto de Frutera del Motagua 2011-2014](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-de-condiciones-de-trabajo-celebrado-entre-la-empresa-frutera-del-motagua-sociedad-anonima-y-el-sindicato-de-trabajadores-bananeros-de-izabal-sitrabi-2011-2014/), arts. 32, 37 y 38.
- [E] [ICTA, maíz en Petén, 2013](https://www.icta.gob.gt/publicaciones/Maiz/Recomendaciones%20mai,%20region%20de%20Peten,%202013.pdf): limpia a los 15 días y dobla.
- [E] [Tesis UVG sobre rebrotes en Burley, Usumatlán, Zacapa](https://repositorio.uvg.edu.gt/bitstreams/ba07e41a-c847-42b1-91a1-b3373cc6a378/download): «despunte» y «deshije».
- [E] [Manual de tabaco de Canarias](https://mdc.ulpgc.es/files/original/dc97d68bcf03085201393ce0d8cc4a2556540603.pdf): deshije cada 5 a 8 días. El buscador no ligó la cifra a un enlace; este es el que creo que corresponde.
- [E] [Universidad de Hawái, virus de la papaya](https://www.ctahr.hawaii.edu/oc/freepubs/pdf/nph-2.pdf): revisiones frecuentes. El texto colombiano del raleo cada 8 días salió en el buscador sin enlace claro.

**Norma, buena práctica y opinión**
- Nada de esto es norma legal. Los pactos obligaron solo a esas empresas y en esos años: aquí valen como buena práctica documentada.
- Las unidades y vueltas marcadas [P] y las reglas de §1 y §5 son práctica u opinión mía.

**Sin comprobar**
- No pude abrir los PDF de ICTA, MAGA, UVG y Zamorano.
- No encontré fuente de cómo se paga el ensarte, la tapisca ni el corte de papaya.
- No corrí pruebas ni modifiqué archivos.

**Archivos leídos**
- `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/docs/modulos/diseno-centros-de-costo.md`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/docs/modulos/diseno-dia-de-la-cuadrilla.md`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/servidor/src/modulos/cultivos/dominio/catalogos-iniciales.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/diseno-dia/servidor/src/modulos/parcelas/dominio/tipos-de-parcela-iniciales.ts`
