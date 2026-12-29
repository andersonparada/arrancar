# Facturación electrónica (FEL): certificadores y exigencias de la SAT, 2026-12-28

## 1. Veredicto
**Correcto con ajustes.** Se mantiene lo diseñado: puerto y adaptador (§16), ninguna llamada externa dentro de la transacción (§16.2) y la tabla `certificaciones_fel` (§25.17). Lo que dijo el dueño (un módulo, varios certificadores) es viable: la norma permite trabajar con varios a la vez. Hay seis ajustes:

1. **No basta con configurar.** Lo común se configura una vez, pero cada certificador necesita su propio adaptador programado, porque cambian el protocolo, el formato y la firma.
2. **La aceptación de la SAT es un paso aparte.** El art. 7 dice que el DTE vale si la SAT lo acepta. Eso toca NC-P10 a (§6).
3. **Falta el estado «rechazado por la SAT después de certificado».**
4. **La lista `tipo_dte` está incompleta** frente al catálogo que se reporta como vigente (§5.1).
5. **La contingencia sigue sin plazo confirmado.** No se programa.
6. **VC-P4 queda respondida:** varios certificadores, a elección de cada cliente. Falta decidir el orden (§9).

**Límite de la investigación.** El portal de la SAT rechazó la lectura directa (403). Lo que cito de él viene de extractos del buscador. No leí el texto oficial de la resolución ni «Reglas y Validaciones» 2.1.

Certeza: **A** = SAT (extracto) o documentación oficial del certificador. **B** = firma profesional o proveedor. **C** = código o blog de terceros.

## 2. Certificadores en el registro de la SAT
Fuente: [Registro de certificadores](https://portal.sat.gob.gt/portal/certificador-de-dte/) (A, por extracto). Son 18, más la propia SAT.

| Certificador | Autorización | Renovación mostrada |
|---|---|---|
| **Infile** | 29/10/2018 | **31/10/2026, pasada** |
| **COFIDI** | 03/07/2019 | 03/07/2027 |
| **G4S Documenta** | 11/03/2019 | 11/03/2027 |
| Digifact | 23/08/2019 | 23/08/2027 |
| Megaprint | 23/11/2018 | **23/11/2026, pasada** |
| Ainnova (antes Guatefacturas) | 23/11/2018 | **23/11/2026, pasada** |
| Inforum Consulting (EDX) | 23/11/2018 | **23/11/2026, pasada** |
| Grupo CDS (Totaldoc) | 02/12/2021 | **02/12/2026, pasada** |
| TEKRA | 21/12/2020 | **21/12/2026, pasada** |
| Forcon (Formularios Continuos) | 20/11/2019 | 20/11/2027 |
| Contap | 30/04/2020 | 30/04/2027 |
| Corposistemas | 06/04/2021 | 06/04/2027 |
| Cámara de Comercio | 24/02/2021 | 24/02/2027 |
| CARI Latinoamérica | 22/11/2022 | 22/11/2027 |
| Operadora Económica (Ecofactura) | 13/02/2020 | 13/02/2027 |
| GOM Solutions | 12/03/2020 | 12/03/2027 |
| Indrese | 17/01/2020 | 17/01/2027 |
| Comercializadora Guatemalteca Mayorista de Electricidad | No obtenida | No obtenida |

- **Una fecha pasada no prueba que perdieron la autorización.** El registro puede estar desactualizado. Una guía que lo consultó el 23/12/2026 vio las mismas fechas en Infile, Megaprint y Ainnova ([comparación](https://livinginguatemala.com/business-formation/fel-providers-comparison/), C). Hay que pedir la constancia de renovación antes de integrar o recomendar.
- **La SAT certifica gratis** en Agencia Virtual y la app FEL. No encontré un servicio público suyo para sistemas externos. Existe un tercero que emite [a través de Agencia Virtual](https://apifelcore.com/) y advierte que no tiene ambiente de pruebas aislado. **No lo recomiendo:** depende del acceso del contribuyente a la SAT.

## 3. Cómo se integra cada uno

| Punto | Infile | G4S Documenta | COFIDI |
|---|---|---|---|
| Documentación oficial pública | No encontrada | No encontrada | No encontrada |
| Tipo de servicio | REST con JSON y XML en base64; también un «proceso unificado» que recibe XML (C) | SOAP, una sola operación con distintas transacciones (C) | **No público** |
| Credenciales | Usuario, llave de firma y llave de API (C) | Requestor, usuario, NIT y país (C) | Usuario y contraseña (C) |
| Firma del emisor | La aplica su servicio con la llave de firma; en dos pasos o unificado (C) | El código visto envía el XML **sin** firmar; se supone que firma G4S (C, confirmar) | No público |
| Ambiente de pruebas | Contradictorio: un paquete cita uno aparte «si Infile lo da»; otro dice que las direcciones por omisión coinciden (C) | Aparte (C) | Un punto de venta tiene la casilla «Es Test» (C) |
| Referencia contra duplicados | `identificador` por transacción (C) | Id interno al emitir (C); no consta que evite duplicados | `idinterno` (C) |
| Anulación | XML de anulación, firmado, a otro servicio (C) | Otra transacción de la misma operación (C) | No público |
| PDF | Descarga por UUID (C) | Consulta posterior por autorización (C) | No público |
| Consulta de estado | Un paquete no la soporta por UUID (C) | Consulta de documento (C) | No público |

Fuentes:
- **Infile:** [aquih/fel_infile](https://github.com/aquih/fel_infile/blob/master/models/account.py), [schoolaid/fel](https://github.com/schoolaid/fel) y [fel-gt-php](https://github.com/seijas1235/fel-gt-php/blob/main/docs/ESTADO-Y-LIMITACIONES.md).
- **G4S:** [aquih/fel_g4s](https://github.com/aquih/fel_g4s/blob/master/models/account.py).
- **COFIDI:** [manual de SIFCO](https://sifco.atlassian.net/wiki/spaces/DOC/pages/2167537665). Su sitio no abrió por un problema de certificado.

| Punto | Digifact | Megaprint | Grupo CDS (Totaldoc) |
|---|---|---|---|
| Documentación | **Pública y oficial (A)** | No pública; hay código de terceros (C) | **Pública y oficial (A)** |
| Servicio | REST; formato propio NUC en JSON o XML | REST con XML (C) | REST con JSON y XML en base64 |
| Credenciales | Usuario compuesto con el NIT a 12 dígitos y contraseña; token que vence | Usuario y clave de API; token (C) | Llave en el encabezado |
| Firma | En producción exige la firma del emisor; en pruebas no | Servicio de firma en otro servidor (C) | Servicio de firma; se registra antes con ellos |
| Pruebas | Sí, aparte | Sí, credenciales aparte (C) | Hay firmas de prueba en desarrollo |
| Anulación | Por UUID, NIT del receptor, fecha y motivo | XML firmado (C) | No revisada |
| PDF | Sí; también XML, HTML y JSON | Sí; **no entrega el PDF de un anulado** (C) | Sí |
| NIT / CUI | NIT sí; CUI no visto | NIT sí (C) | Los dos |
| Contingencia | Campo `NumeroAcceso` | No encontrada | Documentada, sin plazo |

Fuentes: [API de Digifact](https://documentacion.digifact.com/gt/api), [Megaprint en Odoo](https://www.doolabs.com/documentacion/facturacion-electronica-fel/certificador-megaprint), [código de Megaprint](https://github.com/aquih/fel_megaprint/blob/master/models/account.py) y [Grupo CDS](https://docs.grupocds.com.gt/FEL/API/ProcesoBasico/certificar.html).

**Los demás:**
- TEKRA ofrece API y librerías en [su sitio](https://tekra.com.gt/); un manual subido por terceros la describe como SOAP (C).
- Ainnova usa SOAP con doble autenticación, según un módulo de terceros (C).
- Del resto no encontré documentación técnica.

**Límites de uso** (solicitudes por minuto, tamaño, costo de consultar NIT): no los vi publicados en ninguna de las fuentes que leí.

### 3.1 Qué tienen en común y en qué difieren

| Común: va en el módulo | Distinto: va en el adaptador |
|---|---|
| NIT emisor, establecimiento, tipo, frases, complementos, receptor, líneas, impuestos | SOAP, REST con XML o REST con JSON |
| Respuesta: UUID, serie, número, fecha de certificación y XML certificado | XML de la SAT o formato propio (Digifact) |
| Credenciales por emisor y ambiente (pruebas o producción) | Cuántas credenciales, cómo se llaman y si hay token |
| Anular con UUID, receptor, fecha de emisión y motivo | Firma en un paso, en dos o implícita |
| Referencia interna por documento | Qué pasa al repetirla: error o la respuesta original |
| PDF posterior por UUID | Si existe consulta por referencia interna |

## 4. Qué pedirle a cada certificador
Estas preguntas sirven para los 18. A Infile, COFIDI y G4S hay que pedirles todo; a Digifact y CDS, lo que su documentación no dice.

1. Constancia de renovación vigente ante la SAT.
2. Manual técnico actual, con versión, direcciones de pruebas y producción, y si exige lista de IP. Esto último importa en fincas con servidor propio.
3. Credenciales de prueba y si el ambiente de pruebas está separado.
4. Quién guarda el certificado de firma del emisor, cómo se entrega, cuándo vence y cómo se revoca.
5. Si la misma referencia se envía dos veces, ¿devuelve el DTE original o un error? ¿Por cuánto tiempo la recuerda?
6. Consulta por referencia interna tras un corte. **Es la pregunta más importante para no emitir dos facturas.**
7. **Cómo informa la aceptación o el rechazo de la SAT**, cuánto tarda y si avisa o hay que preguntar.
8. Catálogo de errores: cuáles se reintentan y cuáles no.
9. Tipos de DTE, frases y complementos que soporta. Una librería de terceros no cubre todos los tipos con Digifact.
10. Anulación: plazo que aplica, prueba que devuelve y si puede anular un DTE de **otro** certificador.
11. PDF: formato carta y rollo, logotipo, y si sigue disponible después de anular.
12. Contingencia: rango del número de acceso, plazo y quién avisa a la SAT.
13. Consulta de NIT y CUI: costo, límite y si se permite guardar el resultado.
14. Límites por minuto, tamaño, horario de mantenimiento y nivel de servicio.
15. Salida: entrega de todos los XML al terminar el contrato.
16. Precio por documento, mínimo mensual y si cobra anulaciones o consultas.

## 5. Lo que la SAT exige al emisor

**Norma vigente:** Resolución **SAT-DSI-1793-2026**, publicada el 11/11/2026 y vigente desde el 12/11/2026.
- El [boletín de Andersen](https://gt.andersen.com/sites/default/files/img-contenido/boletin_fiscal_20-2026_-_disposiciones_administrativas_para_el_regimen_de_factura_electroica_en_linea_fel_0.pdf) la llama «4793». Las demás fuentes dicen 1793.
- **Sin resolver:** el [Diario de Centro América](https://dca.gob.gt/noticias-guatemala-diario-centro-america/sat-moderniza-la-norma-para-la-fel/) (extracto) informa que se derogó el Acuerdo 13-2018. [Vesco](https://vescco.tax/blog/nueva-resolucion-fel-sat-2026-9-puntos-que-pueden-costarle-el-credito-fiscal/) dice que la resolución no lo menciona. Otra fuente (C) atribuye la derogatoria al Acuerdo de Directorio 5-2026.

| Exigencia | Fuente | Certeza | Efecto en Arrancar |
|---|---|---|---|
| El emisor crea el XML y le pone su firma; la SAT da el certificado gratis | Res., art. 4; [Emisor de DTE](https://portal.sat.gob.gt/portal/emisor-de-dte/) | A/B | Firma delegada en el certificador |
| El certificador remite de inmediato el DTE al emisor y a la SAT | Art. 5 | B | Guardar el XML en la misma respuesta |
| **El DTE vale si la SAT lo acepta** | Art. 7 (Andersen y Vesco coinciden) | B | Estado de aceptación separado |
| Poder entregarlo en XML, papel o PDF | Art. 8 | B | También ofrecer el **XML** al cliente |
| Anular con transacción firmada | Art. 9 | B | Igual que §16.1 |
| RTU al día, acreditar certificador, posible más de uno | Arts. 12 a 14 | B | Varias conexiones por empresa |
| IVA suspendido: no autoriza emitir | Art. 13 | B | Igual que §3.5 |
| Contrato entre certificador y **cada emisor** | Art. 21 | B | Lo contrata el cliente, no Arrancar |
| Conservar el **XML** durante la prescripción | Art. 24 | B | El PDF no basta |

Resumen de la resolución por artículos: [Financial Group](https://financialgroupgt.wixsite.com/empaguate/post/resoluci%C3%B3n-de-superintendencia-n%C3%BAmero-sat-dsi-1793-2026-el-superintendente-de-administraci%C3%B3n-tributa).

### 5.1 Tipos de DTE
«Reglas y Validaciones» 2.1 pasó de 20 a **26** tipos ([GoSocket](https://gosocket.net/en/centro-de-recursos/guatemala-sat-publishes-version-2-1-of-the-rules-and-validations-manual/), B, por extracto).

| Grupo | Códigos | ¿Está en `certificaciones_fel`? |
|---|---|---|
| Facturas | FACT, FCAM, FPEQ, FCAP | Sí |
| Régimen primario y pecuario (Dto. 31-2024) | FARP, FCRP, FPEC, FCPC | Sí |
| Mismo decreto, la emite el comprador | FEPE | **No** |
| Factura especial, la emite el comprador | FESP | **No** |
| Notas | NCRE, NDEB, NABN | No; NCRE y NDEB llegan con VCJ-14 |
| Recibos | RECI | Sí |
| Recibos | RDON, **RANT** (anticipo) | **No** |
| Otros | NEV (envío), FACP (provisional de exportación), CIVA, CAIS | **No** |
| Derogados que ya nombra el diseño | FAPE, FCPE, FACA, FCCA, FAAE, FCAE | No, por FEL-P6 |

- Los 20 primeros códigos salen de [este catálogo](https://livinginguatemala.com/tramites/electronic-invoicing-fel-guatemala/) (C), que cita la versión 2.1. Con los seis derogados suman 26. **Que esos sean los seis es deducción mía.**
- `RANT` ya tiene una segunda fuente (pendiente S-b), pero no se pone en un check hasta ver el documento oficial.
- FEPE y FESP nacen de una **compra**. El módulo debe servir también a Libro de compras y no depender de Ventas. Al primer cliente, una finca, le puede tocar.

### 5.2 Frases

| Tipo | Qué dice | Certeza |
|---|---|---|
| 1 | Régimen de ISR: 1 pagos trimestrales, 2 retención definitiva, 3 pago directo (lleva número y fecha de resolución) | B |
| 2 | Agente de retención del IVA | B |
| 3 | No genera derecho a crédito fiscal | C |
| 4 | Exento o no afecto al IVA, unos 32 escenarios | B |
| 5 | Factura especial | C |
| 6 y 7 | No encontrado | — |
| 8 | Exento de ISR | B |
| 9 | Especiales: nota de abono (16 y 17), combustible E10 (21), **nota de crédito tardía (22)** | B |

Fuentes: [Vesco](https://vescco.tax/blog/frases-a-utilizar-en-facturas-y-notas-de-credito-guatemala/), [Doolabs](https://www.doolabs.com/documentacion/facturacion-electronica-fel/ventas-exentas-y-frases) y [Edicom](https://edicomgroup.com/blog/online-electronic-invoice-system-works-fel-de-guatemala).

- **Cómo se resuelven:** las de tipo 1, 2, 3 y 8 salen del historial fiscal del mes, no de una casilla fija. La de tipo 4 sale de la clase fiscal de **cada línea**; puesta por omisión declararía exentas todas las facturas.
- **Avance en P-U8l-1 (frase 9-22):** aplica solo a notas de crédito emitidas a partir del **tercer mes calendario siguiente** al de la factura, en producción desde el 10/11/2026 ([LLB](https://llbsolutions.com/es/notas-credito-electronicas-guatemala-validacion-sat/), B). Usarla mal es causa de rechazo. Falta el texto oficial.

### 5.3 Plazos, establecimientos y complementos

| Tema | Qué se sabe | Certeza |
|---|---|---|
| Plazo para certificar | La resolución no fija días. Una versión vieja (1.7.1) marca la emisión más de cinco días anterior a la certificación, solo en ciertos tipos ([copia](https://studylib.net/doc/25833197/fel-reglas-y-validaciones)) | C, sin confirmar |
| Anulación | Hasta el vencimiento de la declaración mensual del IVA del mes de emisión. Después, solicitud extemporánea que la SAT analiza ([preguntas de la SAT](https://portal.sat.gob.gt/portal/preguntas-frecuentes/cumplimiento-tributario/)) | A |
| Anulación no consentida | El receptor la reporta en 72 horas | A |
| Aparición en el verificador | Hasta 6 días | A |
| Consumidor final | Solo en montos **menores** a Q2,500.00 | A |
| Establecimientos | Activos y al día en el RTU. Los temporales, 3 meses, ampliables con aviso | B / A |
| Nombres frente al RTU | Los certificadores debían corregir diferencias a más tardar el 15/12/2026 (Edicom) | B |
| Código QR | Opcional con certificador; si se pone, debe llevar al verificador de la SAT (Edicom) | B |

**Complementos confirmados en la [lista de la SAT](https://portal.sat.gob.gt/portal/documentacion-tecnica-del-regimen-fel/) (A):** exportación, cambiaria, factura especial y referencia de notas.

**Esquemas cambiados el 21/12/2026** ([LLB](https://llbsolutions.com/es/sat-actualiza-esquemas-fel-guatemala/), B): cobros por cuenta ajena, almacenaje y galonaje, y anulación de endosos. Se retiró «Referencia Boleta de Despacho». **Conservaron el mismo nombre y número de versión.** Por eso el sistema debe guardar la huella del archivo, no solo la versión.

### 5.4 Contingencia
**Confirmado por fuentes B y oficiales de proveedor:**
- Solo por causa justificada y con prueba de la falla (arts. 2 g y 5).
- El documento lleva número de acceso y se titula «Documento en contingencia», sin autorización, serie ni número.
- Al volver el servicio se certifica de inmediato. Al terminar se avisa en Agencia Virtual con inicio, fin, establecimiento, motivo y cantidad ([CDS](https://docs.grupocds.com.gt/FEL/API/Contingencia/contingencia.html)).

**Sin confirmar: el plazo.** Aparecen «24 horas» y «cinco días» en documentos viejos y ninguno sirve. P-1 sigue abierto.

**Mientras tanto:** la venta queda «Pendiente de certificar», se reintenta sola y no se imprime nada que parezca factura.

## 6. Punto delicado: NC-P10 frente al art. 7
El dueño decidió: «La factura vale al certificarse». El propio diseño dice que, si el art. 7 dice otra cosa, **manda la norma**. Y dice otra cosa.

- **Lo que dice la norma:** sin aceptación de la SAT el DTE no es válido. No fija plazo para aceptar.
- **Mi opinión:** no hace falta deshacer la decisión. Registrar en el libro y crear el cargo al certificar es prudente, porque la venta ya ocurrió y no conviene omitir el débito fiscal (Ley del IVA, art. 4; pendiente de cotejo con el texto oficial).
- **Lo incorrecto** es darla por definitiva o tratar «aceptado» como simple etiqueta.

**Corrección propuesta:**

| Momento | Libro y cargo | Pantalla |
|---|---|---|
| Certificado | Se registran; se entregan PDF y XML | «Certificado, pendiente de aceptación de la SAT» |
| Aceptado | Sin cambio | «Aceptado por la SAT» |
| **Rechazado por la SAT** | No se borra nada solo. Lista que no se apaga, aviso y frena o avisa al cerrar el IVA del mes | «Rechazado por la SAT: emita de nuevo» |
| Sin respuesta en N días (configurable; 6 por omisión, por el verificador) | Sin cambio | Entra a revisión |

## 7. Qué se configura

| Nivel | Qué |
|---|---|
| **Instalación** (solo soporte) | Certificadores disponibles, direcciones por ambiente, NIT y certificado de confianza (ya en §25.20.10), esquemas con su huella, tiempos de espera |
| **Empresa: conexión** (una o varias) | Certificador, ambiente, credenciales cifradas, estado, resultado de la última prueba, fecha del contrato |
| **Empresa: datos FEL** | Establecimientos, nombre comercial, correo de copia, resolución de pago directo, si es agente de retención |
| **Forma de venta** (ya existe) | Conexión, tipo de DTE y establecimiento |
| **Por documento** | Frases, complementos y receptor, resueltos por reglas; se guarda la foto |

- **Las direcciones nunca las escribe el cliente:** mandaría credenciales y facturas a un sitio cualquiera. La clase de datos de cada credencial la declara el adaptador, y la pantalla se arma sola.
- **Pruebas y producción no se mezclan:** un DTE de prueba no toca libro, cartera ni inventario, y lleva la marca «PRUEBA».
- **Cambiar de certificador** crea otra conexión; la anterior queda para anular y consultar lo viejo.
- **No guardar el archivo de firma** del contribuyente en la primera versión.
- **Riesgo visto:** circula una [copia del verificador de la SAT](https://felpub-c-saat-gob-gt.neocities.org/) en un sitio ajeno. El QR y los enlaces solo deben apuntar a `sat.gob.gt`.

## 8. Qué cambia en el diseño

| Dónde | Cambio |
|---|---|
| §16.1 | `emitir`, `consultar` y `anular` reciben un documento neutral, no un `ventaId`, para servir también a compras (FESP, FEPE). Se suman `consultar_receptor` y `probar_conexion` |
| §16.2 | Nuevo resultado **incierto** (se cortó sin respuesta). Se consulta antes de reenviar, siempre con la **misma** referencia. Si el certificador no permite consultar, pasa a revisión de una persona |
| §25.7 y §25.17 | Aceptación de la SAT: `sin_confirmar`, `aceptado`, `rechazado`, con fecha y motivo. Hoy ningún estado cubre el rechazo posterior |
| §25.17.3 | Ampliar `tipo_dte` por pasos y **solo** tras ver el catálogo oficial |
| §25.17.4 | El check de serie y número sigue esperando el documento oficial |
| §25.20.9 | Cita la Res. SAT-DSI-458-2018; hay que cotejar si sigue vigente |
| VCJ-17 | Se parte: queda como la conexión de Ventas con el módulo |
| ARC-X | Pasa a ser requisito del módulo, no solo de la importación |

**Para `arquitecto-de-datos`:**
- Esquema propio con conexiones, credenciales cifradas (sin lectura por la API), solicitudes con referencia única por empresa, e intentos con respuesta depurada.
- Avisos de contingencia, sin activarlos aún.

**Pasos propuestos:**

| Paso | Qué | Depende de |
|---|---|---|
| FEL-0 | Conseguir los documentos oficiales y los manuales de los certificadores | El dueño o el primer cliente |
| FEL-1 | Módulo, conexiones, credenciales y **certificador simulado** | `seguridad` |
| FEL-2 | Documento neutral, XML de la SAT, frases y validación local | FEL-0, ARC-X |
| FEL-3 | Envío, reintento, incierto y bandeja «Por certificar» (VCJ-17) | FEL-1, FEL-2 |
| FEL-4 | Primer adaptador real: emitir, consultar, anular y PDF | Credenciales de prueba |
| FEL-5 | Aceptación de la SAT y sus listas | FEL-4 |
| FEL-6 | Segundo y tercer adaptador | Sus manuales |
| FEL-7 | Contingencia | Plazo oficial (P-1) |
| FEL-8 | FESP y FEPE desde compras; exportación | FEL-3 |

FEL-1 puede empezar ya. **El módulo no llega al 100 % solo programando:** FEL-0 y las credenciales de prueba dependen de terceros.

## 9. Preguntas

**Para el `representante-del-usuario`** (la primera opción es la recomendada):

| # | Pregunta | Opciones |
|---|---|---|
| 1 | ¿Cómo queda NC-P10 con el art. 7? | **a) Se registra al certificar, con seguimiento de la aceptación (§6)**; b) se espera la aceptación para libro y cargo |
| 2 | ¿Qué adaptador va primero? | **a) Infile, luego G4S y COFIDI, salvo que el primer cliente use otro**; b) Digifact, el único grande con documentación pública, para avanzar sin esperar |
| 3 | ¿Puede una empresa tener varias conexiones activas? | **a) Sí, una por forma de venta**; b) una sola |
| 4 | Si no hay respuesta al momento de cobrar, ¿qué recibe el cliente? | **a) Una constancia de pago que diga que no es factura, y la factura por correo o WhatsApp al certificarse**; b) nada impreso (así está NC-P8) |
| 5 | ¿Quién puede ver y cambiar credenciales? | **a) Permiso propio; se escriben y nunca se vuelven a mostrar**; b) solo soporte |

**Para el dueño (dinero y contacto con terceros):**
1. ¿Autoriza pedir manuales y credenciales de prueba a Infile, COFIDI y G4S? ¿A nombre de quién? Puede que exijan contrato.
2. ¿Quién paga al certificador? Recomiendo que **cada cliente**, porque el contrato es entre certificador y emisor.
3. ¿Qué certificador usa hoy la finca, si ya factura electrónicamente?
4. ¿Puede alguien descargar de su navegador, en el portal de la SAT, el texto de la resolución, «Reglas y Validaciones» 2.1, los esquemas y el manual de contingencia? Sin esos archivos no se cierran FEL-2, FEL-7 ni la lista de tipos.
