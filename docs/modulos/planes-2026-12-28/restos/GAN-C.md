# Restos de las camadas de cerda (28-12-2026)

## Servidor (GAN-C-s)

- Alcance de la revisión: solo leí el código, las migraciones, las pruebas y los documentos de la rama; no ejecuté `git diff` ni corrí pruebas. Correcto con ajustes menores, ninguno frena la unión.
- Ejemplo de camada hecho a mano, coincide con las reglas del código: servicio 1 feb + 114 = 26 may; parto 25 may a los 113 días; 12 vivos − 2 muertes = 10; mortalidad de lactancia 2 ÷ 12 = 16.67 %; destete 15 jun a los 21 días; (6.20 − 1.45) ÷ 21 = 0.226 kg por día; destete a servicio 5 días; 20 jun + 114 = 12 oct; intervalo 140 días, sobre el mínimo de 135, así que no avisa. Sala 12 + 8 − 2 = 18: 9 y 9 pasa, 9 y 10 se rechaza. El segundo parto (12 oct) y el movimiento del hato del ejemplo no los vi en las pruebas que leí.
- Adopciones: están fuera del alcance (dictamen del ganadero, §8). El código las tolera bien: se acepta destetar más de lo parido y manda el saldo del lote.
- Destete viejo con fecha posterior a un parto nuevo (`servidor/src/modulos/ganaderia/aplicacion/casos-uso/reproduccion/registrar-destete-de-camada.ts`, línea 57, y `servidor/src/modulos/ganaderia/dominio/estado-reproductivo.ts`, línea 44): solo se exige que no sea anterior a su propio parto. Si alguien cierra una camada olvidada con la fecha de hoy y la cerda ya volvió a parir, queda «vacía» aunque esté criando, y a los 7 días sale en «Destetada sin servir». Se corrige anulando el destete. Conviene arreglarlo en C3: rechazar el destete posterior al siguiente parto vigente, o usar para el estado solo el destete del último parto.
- Cifras de la ficha (`servidor/src/modulos/ganaderia/dominio/cifras-de-la-cerda.ts`): `nacidosVivos` suma todas las camadas, también la que aún mama y las cerradas como «vendidos o pasados», y `destetados` solo las que tienen dato. Puestos juntos parecen mortalidad. En C3 mostrar el detalle por camada o rotular «de las camadas destetadas».
- Días de destete a servicio (misma ruta, `diasADelServicio` y `intervalos.at(-1)`): si a la última camada la sirvieron lactando, se muestra el dato de una camada anterior, no «sin dato». Además, el primer servicio después del destete se toma aunque ya haya otro parto en medio (parto anotado sin servicio), y daría un intervalo inflado.
- Parto próximo (`servidor/src/modulos/ganaderia/aplicacion/casos-uso/reproduccion/armar-pendientes-de-cerdas.ts`, `partoEsperado`): una preñada diagnosticada sin días de gestación y sin servicio posterior al último parto usa el servicio viejo y sale con meses de atraso. Falta exigir que el servicio sea posterior al último parto.
- La servida sin diagnóstico ni parto se queda en «Partos próximos» sin fin. Ya está anotado como pendiente en el diseño; sugiero quitarla unos 15 a 20 días después de la fecha probable (opinión mía).
- Cerrar con «Murieron todos» no revisa si el lote aún tiene lechones sin su muerte anotada: quedan cabezas vivas en el libro. Es coherente con «nada se ajusta solo», pero C3 debe avisar «El lote aún tiene N lechones: anote las muertes».
- Destete con `loteDeOrigenId` escrito a mano: se revisan especie y finca, pero no que el lote sea del mismo dueño que la cerda. Se podrían acreditar a una cerda propia lechones de un lote ajeno; el paso entre lotes sí exige mismo dueño, así que no se mezclan cabezas.
- Al anular un parto con faltantes, el mensaje nombra solo muertes y descartes si hay alguno, aunque también falten lechones por venta o paso; el usuario anula las muertes y vuelve a chocar con otro mensaje.
- Dos solicitudes simultáneas de parto para la misma cerda y el mismo día, con claves distintas, pueden responder «clave reutilizada» en vez de «ya tiene un parto ese día». No se duplica nada.
- Los textos del cliente (`cliente/src/modulos/ganaderia/composables/especies.ts`) siguen diciendo que la reproducción de cerdas no se lleva. Es lo correcto hasta C3: hay que cambiarlos al publicar, no antes.
- Quedan para el representante del usuario, ya anotados en el diseño: destete inicial de cerdos en 28 días (mi recomendación) o 21 (hoy), y preguntar a qué edad destetan en la finca de referencia.
- registrar-destete-de-camada.ts (exigirLoteDeLaCerda): del lote de origen solo se revisan la especie y la finca, no el dueño. Se puede anotar el destete de una cerda propia sacando lechones de un lote de un tercero. El saldo cuadra (origen y destino sí deben ser del mismo dueño), pero las cifras de la cerda salen de cabezas ajenas.
- dominio/camada.ts (mismoDueno): compara propietarioId y también el nombre, que es una copia tomada al dar de alta. Si el tercero cambió de nombre, o la cerda entró por Excel (propietarioId nulo) y el lote apunta al tercero registrado, la camada se rechaza con «mismo dueño» aunque lo sea. Convendría comparar por id cuando ambos lo tienen.
- estado-reproductivo.ts (conElDestete): usa el último destete por fecha sin mirar de qué parto es. Si el destete de la camada anterior se anota con fecha igual o posterior a un parto nuevo, la recién parida sale «vacía», y en Pendientes puede salir como «destetada sin servir» (destetadaSinServir tampoco mira el parto). HembraConEventos ya trae partoId en los destetes.
- registrar-camada.ts: si la camada no tiene nacidos vivos no hay lote que bloquear, así que dos envíos simultáneos con la misma clave dan ClaveDeCapturaReutilizada al segundo en vez de `repetido`. No duplica nada y el siguiente reintento sale bien. RegistrarParto sí lo resuelve con alChocar.
- registrar-camada.ts y registrar-destete-de-camada.ts: `agregar` usa on conflict do nothing sobre cualquier índice único. Dos camadas simultáneas de la misma cerda y fecha con claves distintas responden «clave reutilizada» en vez de PartoYaRegistrado.
- registrar-servicio.ts: dos envíos simultáneos del mismo servicio de cerda con la misma clave pueden responder 422 `mismo_celo` al segundo, porque la revisión del celo va antes de resolver el choque de clave. Tampoco hay candado sobre la cerda: dos servicios simultáneos con claves distintas se saltan la pregunta del mismo celo.
- anular-camada.ts (exigirQueSigan): si faltan lechones por una venta o un paso y además hay alguna muerte, el mensaje solo pide anular las muertes. En un lote compartido también lista muertes de otras camadas. La anulación queda bien rechazada, pero la indicación puede ser incompleta.
- reproduccion-de-la-hembra.ts (camadas): hace una consulta al libro por cada parto vigente con camada para leer el peso al nacer. Son pocas por cerda; se puede traer en una sola.
- pendientes-de-reproduccion.drizzle.ts (partosDeCamada): lee todos los partos vigentes de cerdas de toda la historia, incluidas las que ya salieron, aunque solo importa el último de cada una. Conviene acotarlo cuando crezca el historial.
- Pruebas que faltan: anular un destete que pasó lechones a otro lote (con saldo ya vendido, con aplicación en el destino y con el lote de destino fuera de la vista del operador), el reintento simultáneo de camada y de destete, y la lectura de destetes por quien no ve la finca de la cerda. El código revisado cubre esos casos, salvo lo ya anotado de los reintentos simultáneos.
- migraciones/meta/_journal.json quedó sin salto de línea final.
- Revisión hecha solo leyendo el código: no se corrieron pruebas. La rama sale de 81749ce7 y union-c ya avanzó con cambios de Planilla, Contabilidad y documentos; docs/PLAN.md cambió en los dos lados y puede chocar al unir. En union-c no hay otra migración 0037 ni 0038 de Ganadería.

Pendientes de quien programó:

- C3, las pantallas: parto y destete de camada, pendientes, textos de composables/especies.ts y pestanas-de-la-ficha.ts, «Aplastado» en un toque, «Vender lechones» (ayuda «Anote primero el destete y después la venta») y «¿Repitió celo?». C se publica junta.
- Representante del usuario: decidir si el destete inicial de cerdos pasa de 21 a 28 días (el ganadero recomienda 28).
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- Una cerda servida sin diagnóstico ni parto sigue en «Partos próximos» como atrasada: el plan no le pone fin.
- GA-2: el parto con camada publica animales_dados_de_alta, pero el nacimiento manual en un lote no.
- Al integrar, correr la suite completa. Las bases de prueba del prefijo t_ganc quedan para que las borre el coordinador.

## Pantallas (GAN-C-t)

- Los dos hallazgos de la ronda quedaron corregidos en su causa (revisado leyendo el código, sin correr pruebas). Manga: la especie del animal elegido llega a los campos (CapturaDeSerie.vue a CamposDeLaActividad.vue) y al mensaje de error (elegidoConRotulo y envioDeServicio). Sin animal elegido, los cerdos no cambian los textos si hay reses. La prueba original volvió y hay otra para el mensaje; las dos fallarían sin el arreglo. Destete: alTraerLosLotes detecta que el lote de la camada se cerró, propone el único abierto y el selector sale fuera de «Más», con tres pruebas nuevas.
- cliente/src/modulos/ganaderia/composables/reproduccion/edicion-de-destete-de-camada.ts: cuando el lote de la camada se cerró, origenesDelDestete ofrece los lotes de cerdos de todas las fincas. Si el único abierto es de otra finca, lo propone y el servidor lo rechaza con «La cerda está en otra finca: pase los lechones a destetados desde el lote», que ahí confunde. Convendría dejar solo los de la finca de la cerda.
- cliente/src/modulos/ganaderia/componentes/reproduccion/LotesDelDestete.vue: que el selector «De qué lote salen» se vea fuera de «Más», y que el destino se corrija al cambiar de origen (el watch de usar-ventana-de-destete-de-camada.ts), no tiene prueba. Solo está probada la lógica pura.
- cliente/src/modulos/ganaderia/composables/reproduccion/edicion-de-destete-de-camada.ts: si el usuario no ve el lote de la camada por sus permisos de datos, la pantalla dice que «ya está cerrado» aunque siga abierto, porque solo mira si viene en la lista.
- docs/modulos/diseno-ganaderia.md, «GAN-C-t hecho»: no menciona lo que se agregó en esta ronda (pedir el lote de origen si el de la camada se cerró, y que la manga nombre al padre según la especie del animal elegido).

Pendientes de quien programó:

- Representante del usuario: si los días de destete de cerdos empiezan en 28 (recomienda el ganadero) y no en 21.
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- Tras «Pasar a la madre a Cerda», el encabezado de la ficha no se refresca hasta volver a entrar (con las vacas ya pasaba).
- El servicio de una cerda todavía ofrece «Transferencia de embrión».
- Recorrido del experto-ganadero y de pruebas-qa al publicar C.
- La suite completa la corre el coordinador al integrar; GAN-C-s y GAN-C-t se publican juntas.
- El servidor no se cambió: si el único lote propuesto está en otra finca, rechaza el destete con su mensaje ('La cerda está en otra finca...'), porque la ventana no conoce la finca de la cerda.
- Probar en el navegador el destete con el lote de la camada cerrado y la manga de servicios en una finca con reses y cerdas.

## Cierre (GAN-C-r)

- Alcance: revisión solo leyendo el código de la rama; no se ejecutó `git diff` ni se corrieron pruebas. El hallazgo quedó corregido en su causa: en usar-ventana-de-destete-de-camada.ts `traerLotes` ya manda falta=null cuando el lote de la camada está abierto, y en origen-del-destete.ts `alTraerLosLotes` lo convierte en 'otra_finca', con su propio texto y sin proponer otro lote. La prueba nueva de camadas-de-cerda.prueba.ts («con el lote abierto en otra finca que la cerda…») fallaría sin ese motivo. Estado, pendientes y cifras de la cerda (repetición de celo a los 18-24 días, aviso de parto 7 días antes, destetada sin servir desde el día 7, destetados contra los nacidos de sus mismas camadas) son los de una granja real.
- cliente/src/modulos/ganaderia/composables/reproduccion/usar-ventana-de-destete-de-camada.ts (traerLotes): la prueba nueva cubre la función pura con falta=null, pero no que traerLotes mande null cuando el lote está abierto. Si alguien volviera a poner 'cerrado' ahí, ninguna prueba lo notaría.
- cliente/src/modulos/ganaderia/composables/reproduccion/usar-ventana-de-destete-de-camada.ts (porQueFalta): cualquier fallo al leer el lote, también uno de red con mala señal en el corral, se muestra como «No tiene acceso al lote donde nacieron».
- cliente/src/modulos/ganaderia/composables/reproduccion/origen-del-destete.ts (TEXTOS_DE_ORIGEN_QUE_FALTA.otra_finca): «está en otra finca que la cerda» suena forzado. Más claro para el porquerizo: «La cerda ya está en otra finca. Si los lechones se quedaron donde nacieron, páselos a destetados desde ese lote». Además, si en la finca nueva hay otros lotes, no se le dice que después cierre la camada con 0 y «Ya los vendí o los pasé»; si no lo hace, sigue en «Por destetar» hasta el tope de días y esos destetados no cuentan en las cifras de la cerda.
- cliente/src/modulos/ganaderia/composables/reproduccion/origen-del-destete.ts (alTraerLosLotes): si el lote de la camada sí se cerró y la cerda se trasladó, todavía se propone el único lote de cerdos de la finca nueva, que puede ser de otra camada. Es menos grave porque el motivo que se dice es cierto, el selector queda a la vista y un lote cerrado ya no tiene lechones; convendría dejarlo sin elegir cuando la finca de la cerda no es la del lote.
- cliente/src/modulos/ganaderia/composables/reproduccion/edicion-de-destete-de-camada.ts (avisoDeLechonesSinMuerte): con la cerda en otra finca el origen queda sin elegir, así que al cerrar con «Murieron todos» no se avisa que el lote donde nacieron aún tiene lechones sin su muerte anotada.
- cliente/src/modulos/ganaderia/composables/reproduccion/filas-de-cerdas.ts (filasDeDestetadasSinServir): el primer día se lee «Destetada y sin servir (hoy que toca)». Mejor «toca servirla desde hoy» o «desde hace 3 días».
- El hallazgo del lote abierto en otra finca quedó resuelto en su causa: `traerLotes` pasa `falta=null` cuando el lote está abierto, `alTraerLosLotes` lo traduce a 'otra_finca' con su propio texto y solo propone otro lote cuando el motivo es 'cerrado'. La prueba nueva de camadas-de-cerda.prueba.ts (cerda en finca-b, lote de la camada abierto en otra finca) fallaría con el código anterior de `alTraerLosLotes`. Comprobado leyendo el código, sin correr pruebas.
- usar-ventana-de-destete-de-camada.ts: la prueba cubre la función pura `alTraerLosLotes`, pero ninguna cubre la línea de `traerLotes` que calcula `falta` (`abierto ? null : ...`). Si alguien volviera a poner 'cerrado' ahí, las pruebas seguirían en verde.
- usar-ventana-de-destete-de-camada.ts, `porQueFalta`: cualquier fallo al leer el lote (red caída, error 500) se informa como «No tiene acceso al lote donde nacieron». No propone otro lote, así que no daña datos, pero el motivo puede ser falso.
- edicion-de-destete-de-camada.ts, `avisoDeLechonesSinMuerte`: con la cerda en otra finca no hay lote de origen elegido, así que cerrar con 0 y «Murieron todos» no avisa de los lechones que siguen en el lote de la camada.
- El servidor no rechaza una transferencia de embrión anotada a una cerda por la API; ya está anotado como pendiente en el diseño.

Pendientes de quien programó:

- La confirmación «Pasar a la madre a Cerda» muestra la fecha como 2026-12-28 y no como dd/mm/aaaa.
- Anular un parto cuyos lechones pasaron a otro lote, ya cerrado el de origen, responde «El lote está cerrado: reábralo primero», sin decir cuál ni que además hay que anular el paso.
- El servidor no rechaza una transferencia de embrión anotada a una cerda por la API.
- Preguntar al dueño a qué edad destetan en la finca de su papá y si venden o engordan los lechones.
- Recorrido del experto-ganadero al publicar C.
- La suite completa la corre el coordinador al integrar; las bases de prueba del prefijo t_gancr quedan para que las borre.
- El texto nuevo del motivo 'otra_finca' no se comprobó en el navegador (celular y escritorio).
