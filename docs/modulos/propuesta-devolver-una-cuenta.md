# E-1: devolver el acceso a una cuenta (propuesta, 2026-12-25)

> **Respuestas del dueño (2026-12-25).** 1) El acceso se devuelve **solo en persona y solo lo hace él**. 2) En pleito **no se
> entrega ni se suspende** hasta tener acuerdo firmado u orden de juez. 3) El segundo paso para entrar con el usuario de
> soporte (F2) se programa **después** de tener clientes, no antes. Con esto el procedimiento rige. Quedan con la
> recomendación, hasta que él diga otra cosa: sin mandatarios al principio, espera de 3 días hábiles, testigo en el caso normal
> y dos personas con acceso total desde el alta. Sigue pendiente de él la revisión de un abogado, junto con el contrato.

**Estado:** propuesta de `seguridad`, aprobada en lo principal por el dueño del sistema. Lo del sistema se leyó en el código de `integracion-b` y no se probó. Lo legal está marcado **(dudoso)** y lo confirma un abogado.

**En una línea:** el acceso se devuelve en persona, lo hace solo el dueño del sistema, con documento de identidad y representación comprobada. Si hay pleito, no se le entrega a nadie hasta que haya acuerdo firmado u orden de juez.

## 1. Qué puede hacer hoy soporte

| Acción | ¿Puede? | Detalle |
|---|---|---|
| Restablecer la contraseña de cualquiera | No, con el alta terminada | Crear o editar usuarios y dar roles le responde 403 (`soporte_solo_recupera_al_propietario`) |
| Recuperar a quien tiene **acceso total hoy** | Sí | Tiene que ser el propietario del alta, haber recibido el acceso después del alta, o haber recibido después una contraseña puesta por alguien de la empresa con acceso total (`core.soporte_puede_recuperar`) |
| Recuperar a quien trabaja en varias cuentas | Solo si cumple en todas y están activas | Si no, el sistema dice por qué |
| Entrar a ver una empresa | Sí, incluso con la cuenta suspendida | Cada entrada queda en la bitácora. No opera lo que mueve dinero |
| Suspender o reactivar la cuenta entera | Sí | Nadie de la cuenta entra. No pide motivo ni avisa |
| Nombrar o retirar al dueño de una empresa | Sí, con motivo | **No da acceso:** la persona ya debe ser usuario de esa empresa |

El restablecimiento exige motivo (5 a 300 caracteres), cierra las sesiones de esa persona y obliga a cambiar la contraseña al entrar. Avisa por correo y dentro de la aplicación **a todos los que tienen acceso total**, también a la otra parte de un pleito.

**Casos sin salida desde la aplicación**
- Nadie conserva acceso total.
- La única persona recuperable está desactivada. Según el código, el restablecimiento se acepta, pero esa persona no puede entrar y soporte no puede reactivarla.
- La persona trabaja en otra cuenta donde soporte no la puede recuperar.
- A quien reclama le quitaron el acceso total y solo queda recuperable la otra parte.

## 2. Riesgos

| # | Gravedad | Escenario | Control |
|---|---|---|---|
| R1 | Crítica | Alguien se hace pasar por el dueño por teléfono o mensaje y se queda con la contabilidad y la planilla | Solo en persona, con documento original |
| R2 | Crítica | Socio, cónyuge, heredero o exadministrador pide el acceso en medio de un pleito | Preguntar por el pleito en el acta. Si lo hay, no se entrega |
| R3 | Alta | Representación vencida, revocada o falsa | Certificación reciente pedida por el dueño del sistema, no solo la que traen |
| R4 | Alta | La cuenta tiene **varias empresas** y la persona representa solo a una. El acceso total las abre todas | Representación de todas, o consentimiento firmado de las demás. Cuidado especial con oficinas contables |
| R5 | Alta | Quien recibe trabaja con el usuario de otro (fallecido, exsocio) y lo hecho queda a nombre equivocado | Usarlo solo para crear su propio usuario, y anotar las horas en el acta |
| R6 | Alta | Soporte conoce la contraseña temporal y podría entrar como el cliente | La persona la cambia en ese momento, sin que nadie la vea |
| R7 | Media | Suspender para «congelar» deja a la empresa sin pagar planilla ni facturar y favorece a una parte | No suspender por decisión propia |
| R8 | Media | El dueño del sistema decide y ejecuta solo, sin otra persona que revise | Acta firmada, testigo y copia para el cliente |

## 3. Qué camino toca

| Caso | Camino |
|---|---|
| **A.** Otra persona de la empresa con acceso total puede entrar | **Soporte no interviene:** ella restablece la contraseña desde Usuarios |
| **B.** El titular perdió su contraseña, es recuperable y no hay pleito | Pasos 1 a 8 |
| **C.** El titular murió, no puede actuar o cambió el representante, sin pleito | Pasos 1 a 8, con los documentos del caso y revisión de abogado |
| **D.** Hay pleito, o señales de que lo hay | Apartado 5 |
| **E.** No hay nadie recuperable | Se reciben los documentos, pero **no se toca la base a mano**. Ver apartado 8, F1 |

## 4. Procedimiento, paso a paso

**1. Recibir la solicitud.** Puede llegar por cualquier medio, pero solo sirve para dar cita. No se confirma quién tiene usuario, qué correo hay registrado ni qué datos tiene la cuenta.

**2. Revisar la cuenta antes de la cita.** Ver quién tiene acceso total, quiénes son dueños nombrados, qué empresas hay y quién es recuperable. Esa entrada queda en la bitácora.

**3. Avisar a los contactos ya registrados** (nunca a los que dé el solicitante) y esperar **3 días hábiles**. Si alguien se opone, pasa al caso D. Si viene el propietario del alta en persona, puede hacerse el mismo día.

**4. Verificar en persona.**

| Quién reclama | Documentos |
|---|---|
| Persona individual a cuyo nombre está el NIT | DPI original vigente y constancia del RTU con el mismo NIT de la empresa |
| Sociedad | DPI del representante, acta de nombramiento inscrita y vigente, y certificación reciente del Registro Mercantil |
| Mandatario | Mandato con facultad expresa para esto, inscrito donde corresponda **(dudoso: que lo revise el abogado)** |
| Herederos | Resolución que diga quién administra los bienes. El parentesco no basta **(dudoso)** |
| Cooperativa, asociación u otra entidad | El documento de representación de su propio registro **(dudoso)** |

- El dueño del sistema compara foto, nombre, CUI y NIT con lo que dice la cuenta.
- Consulta por su cuenta el Registro Mercantil. No se encontró una consulta pública de RENAP que confirme un DPI por su número: **(dudoso)** si existe. Ante la duda, un notario.
- **Si un dato no coincide, se detiene.**

**5. Firmar el acta** (apartado 6) antes de tocar el sistema.

**6. Restablecer, con la persona presente.**
- Lo hace el dueño del sistema, con su usuario de soporte.
- En el motivo va solo el número de acta, por ejemplo «Acta E1-2027-001». Lo leen todos los de acceso total: sin DPI, sin salud y sin pleitos.
- La persona entra en su propio equipo y pone una contraseña nueva. **Si no se le pide cambiarla, alguien ya entró con la temporal:** se detiene y se restablece otra vez.

**7. Si el usuario recuperado no es de quien recibe** (caso C):
- Con él solo crea su propio usuario con acceso total. No registra nada más.
- Entra con el suyo, cambia esa contraseña y **desactiva el usuario anterior**.
- El dueño del sistema retira al dueño anterior y nombra al nuevo, con el número de acta.
- En el acta se anota de qué hora a qué hora se usó el usuario ajeno.

**8. Cerrar.**
- Quien recibe revisa la lista de usuarios y quita el acceso a quien no reconozca.
- Se recomienda que **dos personas** queden con acceso total.
- Se anotan las horas en el acta y se entrega una copia.
- El dueño del sistema revisa la bitácora ese mismo día.

## 5. Si hay pleito

Se considera pleito cuando alguien se opone, dos personas reclaman, hay demanda o denuncia, o los documentos se contradicen.

1. **No se restablece nada ni se entregan datos o copias a ninguna parte.**
2. Se contesta a todos lo mismo, por escrito: «Se necesita un acuerdo firmado por todas las partes o una orden de juez».
3. **No se suspende la cuenta**, salvo petición firmada por todos u orden de juez. Quien tiene acceso legítimo sigue trabajando.
4. El mismo día se hace un respaldo (`docker compose run --rm respaldo una-vez`) y se guarda aparte, para que no lo borre la retención de 14 días. **Contiene los datos de todos los clientes: nunca se entrega.**
5. Una orden de juez la lee el abogado antes de cumplirla, y se cumple solo lo que dice. Se confirma con el juzgado por un contacto buscado aparte.
6. Con acuerdo u orden, se sigue desde el paso 4.

## 6. Acta para imprimir y firmar

> **ACTA DE DEVOLUCIÓN DE ACCESO N.º E1-______-____**
>
> Lugar: ______________________  Fecha: ____/____/______  Hora: ______
>
> **1. Cuenta:** ______________________
> Empresas y NIT que abarca: ______________________________________________
>
> **2. Quien solicita**
> Nombre: ______________________  CUI: ______________________
> Actúa como: ☐ titular  ☐ representante legal  ☐ mandatario  ☐ otro: __________
> Teléfono: ______________  Correo: ______________________
>
> **3. Documentos vistos en original**
> ☐ DPI, vence: __________
> ☐ RTU, fecha: __________
> ☐ Nombramiento, registro: ____________ vence: __________
> ☐ Certificación, fecha: __________ comprobada por: ______________________
> ☐ Otro: ______________________________________________
>
> **4. Motivo:** ☐ perdió la contraseña  ☐ cambio de representante  ☐ fallecimiento  ☐ otro: __________
>
> **5. Declaro que:**
> a) mis datos y documentos son verdaderos y mi representación está vigente;
> b) ☐ no conozco pleito ni oposición sobre la empresa o esta cuenta  ☐ sí existe: ______________________
> c) entiendo que este acceso abre todas las empresas anotadas arriba;
> d) entiendo que se avisará a quienes tienen acceso total en la cuenta;
> e) recibí el acceso, puse una contraseña que solo yo conozco y revisaré la lista de usuarios;
> f) respondo por el uso del acceso desde este momento.
>
> **6. Lo que se hizo**
> Aviso previo a los contactos registrados, fecha: __________ ☐ sin oposición
> Usuario restablecido: ______________  Hora: ______
> ¿Se le pidió cambiar la contraseña al entrar? ☐ sí  ☐ no (se detuvo)
> Si el usuario era de otra persona, se usó de ______ a ______ solo para crear el usuario ______________. Desactivado a las ______
>
> Firma de quien recibe: ____________________
> Firma del dueño del sistema: ____________________
> Testigo (nombre, CUI y firma): ____________________
>
> *Se firman dos originales, uno para cada parte. **No se escribe ninguna contraseña en esta acta.***

La validez del acta y si conviene legalizar las firmas: **(dudoso, lo define el abogado)**.

## 7. Qué no se acepta

- Llamadas, mensajes, audios, videollamadas ni correos, aunque se reconozca la voz o el número.
- Fotos, escaneos o copias del DPI o del nombramiento enviados por teléfono.
- Saber datos de la empresa (NIT, saldos, nombres de empleados) como prueba de identidad.
- «Vengo de parte de», parentesco, ser quien paga la suscripción o ser el contador.
- Documentos vencidos o que no coinciden.
- Urgencia («hoy se paga la planilla») para saltarse un paso.
- Cambiar el correo registrado antes de restablecer.
- Pago o regalo por hacerlo más rápido.
- Enviar la contraseña temporal por cualquier medio.

## 8. Qué queda registrado y qué falta

**Queda registrado hoy**

| Dónde | Qué | Límite |
|---|---|---|
| Bitácora de soporte | Entrada a la empresa, y cada escritura con ruta, ids, IP y resultado | La aplicación no la puede cambiar ni borrar. No guarda el motivo. La pantalla muestra 200 entradas por filtro |
| Auditoría de la cuenta | A quién se restableció, motivo y si se avisó por correo | Puede depurarse a los 60 meses |
| Aviso en la aplicación y correo | A quién, cuándo y motivo. El de la aplicación sigue 30 días después de marcarlo «Entendido» | El correo depende de que haya dirección y servidor |
| Dueños de empresas | Nombramiento y retiro, con motivo | Permanente |
| Papel | Acta, y constancia de las consultas al registro | Guardar bajo llave |

**Falta en el sistema**

| # | Gravedad | Falta | Corrección recomendada |
|---|---|---|---|
| F1 | Alta | Los casos sin salida del apartado 1 | Primero, prevenir: dos personas con acceso total, con un aviso si solo hay una. Después, diseñar una **devolución extraordinaria** con número de acta, espera, aviso a todos y rastro permanente. No debe ser un botón normal de soporte |
| F2 | Alta | No se encontró segundo factor para el usuario de soporte, que ve todas las empresas | Exigirlo a soporte, con códigos de respaldo guardados fuera |
| F3 | Media | Suspender y reactivar no pide motivo. La bitácora anota la ruta, pero **no cuál de las dos fue** | Motivo obligatorio, anotar el estado anterior y el nuevo, y avisar |
| F4 | Media | No hay número de acta ni marca de «cuenta en pleito» | Campo de acta al recuperar, y una marca visible solo para soporte que impida restablecer |
| F5 | Media | El rastro de una recuperación no es permanente | Conservar siempre las recuperaciones, no todo `core.usuarios` |
| F6 | Baja | Se puede restablecer a un usuario desactivado, que después no entra | No ofrecerlo y explicar por qué |
| F7 | Baja | No hay forma de pasar una empresa a otra cuenta | Dejarlo así por ahora y decirlo en el contrato |

**Antes del primer cliente** basta con este procedimiento, el acta impresa y las dos personas con acceso total. Recomiendo sumar F2 y F3. Lo demás puede ir después.

**También falta el contrato.** Debería decir quién es el titular de la cuenta, quién puede reclamarla, los contactos registrados y que en pleito se espera acuerdo u orden. Sin eso, el procedimiento se apoya solo en la buena fe.

## 9. Para el abogado

1. Qué documento prueba quién administra una finca cuando muere el dueño.
2. Si el nombramiento sin inscribir o vencido sirve para esto. Se halló mención de los arts. 47 y 338 del Código de Comercio solo en fuentes secundarias; no se leyó el texto oficial.
3. Qué responsabilidad tiene el dueño del sistema si entrega mal o si se niega a entregar.
4. Si puede guardar copia del DPI y por cuánto tiempo. Mientras tanto, solo anotar el CUI.
5. Si basta un acta privada o conviene la notarial.
6. Si es válido que quien representa a la empresa use un momento el usuario de otra persona (paso 7).

## 10. Decisiones que son solo del dueño

1. **¿Se hace solo en persona y solo usted?** Recomiendo que sí, sin excepciones por distancia.
2. **¿Quién lo cubre si usted no puede?** Recomiendo nombrar por escrito a una persona de confianza que use el mismo procedimiento. Si no, que el contrato diga que se espera.
3. **¿Acepta mandatarios?** Recomiendo que no al principio, salvo con visto bueno del abogado.
4. **¿Espera 3 días hábiles cuando no viene el propietario del alta?** Recomiendo que sí.
5. **En pleito, ¿no entrega ni suspende hasta tener acuerdo u orden de juez?** Recomiendo que sí.
6. **¿Pide testigo o notario?** Recomiendo testigo en el caso normal y notario por fallecimiento o cambio de representante.
7. **¿Exige dos personas con acceso total al dar de alta a un cliente?** Recomiendo que sí: evita la mayoría de estos casos.
8. **¿Cobra por este trámite?** Recomiendo no cobrar la primera vez. Los gastos de notario y certificaciones, a cargo del cliente.
9. **¿Paga la revisión de un abogado para esto y el contrato?** Recomiendo que sí, las dos cosas juntas y antes de firmar con la finca.
10. **¿Se programan F2 y F3 antes del primer cliente?** Recomiendo que sí.
11. **¿Guarda las actas sin plazo mientras exista la cuenta?** Recomiendo que sí. Al cerrarla, el plazo lo dice el abogado.

## Fuentes

**Código** (rutas desde `servidor/src/modulos/core/`)
- `migraciones/0050*.sql`, `migraciones/0035_rls_de_lectura_de_empresas.sql`
- `identidad/aplicacion/contrasena-ajena.ts`, `identidad/aplicacion/aviso-a-la-cuenta.ts`, `identidad/aplicacion/casos-uso/cambiar-contrasena.ts`
- `cuentas/aplicacion/casos-uso/cambiar-cuenta.ts`, `cuentas/http/cuentas.esquemas-http.ts`
- `compartido/http/peticion-de-soporte.ts`, `bitacora/`, `autorizacion/aplicacion/casos-uso/duenos/`

**Documentos del proyecto**
- `docs/modulos/diseno-rls-de-core.md` (SOP-1 a SOP-1e)
- `docs/modulos/lista-primer-cliente-finca.md`
- `docs/INSTALACION.md`

**Externas**
- [NIST SP 800-63B-4, recuperación de cuentas](https://pages.nist.gov/800-63-4/sp800-63b/events): repetir la comprobación de identidad es uno de los métodos, y toda recuperación se avisa.
- [NIST SP 800-63B-4, seguridad](https://pages.nist.gov/800-63-4/sp800-63b/security): la recuperación atendida por personas está expuesta al engaño.
- [OWASP, segundo factor](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html): si interviene soporte, un proceso riguroso para verificar la identidad. No exige que sea en persona; eso es recomendación de esta propuesta.
- [Nombramiento de representante legal](https://livinginguatemala.com/es/tramites/acta-nombramiento-representante-legal-formato/) y [consulta del Registro Mercantil](https://livinginguatemala.com/es/tramites/rm-buscar-empresa-consulta-online/): secundarias, leídas solo en el resumen del buscador.

> **Respuesta del dueño (28-12-2026), servidor propio del cliente:** en un pleito no se ayuda a ninguna parte ni se entra al equipo hasta que haya un acuerdo firmado o una orden de juez.
