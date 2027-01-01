# Factura electrónica (`facturacion-fel`): diseño definitivo

Fecha: 2026-12-28. Reemplaza a los borradores FEL-1 a FEL-4 y, donde se contradigan, a §16, §25.7, §25.17 y VCJ-17 de `docs/modulos/diseno-ventas-y-caja.md`. Incluye las correcciones del contador (C1 a C8) y de seguridad (H1 a H8, M1 a M14, B1 a B4), que mandan sobre el borrador.

Abreviaturas:
- `F/` = `servidor/src/modulos/facturacion-fel/`; `CxC/` = `servidor/src/modulos/cuentas-por-cobrar/`; `LV/` = `servidor/src/modulos/libro-de-ventas/`.
- **[PC]** = por confirmar con la SAT o con el manual del certificador.
- CF = consumidor final. DTE = documento tributario electrónico.

## 1. Resumen

- **Una sola configuración y un solo XML para todos.** Lo común arma el XML de la SAT, con sus frases y códigos, y lee la respuesta. Cada certificador es **una clase** con lo poco que cambia: dirección, credenciales, sobre y errores. Si no recibe el XML de la SAT, su clase lo traduce.
- **Cómo no se duplica una factura.** La solicitud se guarda en la misma transacción que la venta y se envía después, siempre con la misma referencia. Ante la duda se consulta; si no se puede consultar, decide una persona.
- **Lo no confirmado no factura de verdad.** Queda como dato versionado [PC]. Sirve para el simulador y para pruebas, pero impide activar una conexión de operación.
- **Quien factura en el portal no nota nada.** El módulo nace apagado y «Venta con factura» no cambia.
- **Se puede empezar ya:** las tandas A, B y C terminan con el certificador simulado.

### 1.1 Hallazgos nuevos de esta revisión

La SAT tiene un repositorio público, [`fel-sat-gob-gt/cat`](https://github.com/fel-sat-gob-gt/cat), que los borradores no encontraron. Trae esquemas, frases, unidades gravables y mensajes de rechazo. **Es de 2019 y 2020 y se declara «versión 1», por ser reemplazada:** sirve de base, pero todo entra como [PC].

| # | Qué se halló | Efecto |
|---|---|---|
| N1 | El dueño tiene razón: un proyecto abierto usa **el mismo XML** para Infile, G4S y Megaprint ([aquih/fel_gt](https://github.com/aquih/fel_gt)) | Confirma la forma del módulo |
| N2 | Catálogo de frases con texto y escenario. Las de tipo 6 y 7 son de regímenes derogados; el borrador decía «no encontrado» | §4.3 |
| N3 | El número de acceso de contingencia va de 100000000 a 999999999 | Columna reservada, §6.5 |
| N4 | En 2020 la SAT rechazaba una nota si su certificador no era **el mismo** de la factura (`FEL_RCP356`). La anulación, igual (`FEL_ANU372`) | Notas y anulaciones salen por la conexión de origen, §8.7 |
| N5 | No deja anular un DTE con retención de IVA en Retenciones Web (`FEL_RCP421`, catálogo de desarrollo) | Aviso antes de pedirla, §8.4 |
| N6 | Exige que precio = cantidad × precio unitario (`FEL_RCP313`). Arrancar redondea la línea a centavos: 1.2345 × 3.33 = 4.110885, pero cobra Q4.11 | Regla de decimales, §4.5 |
| N7 | La dirección del emisor exige **código postal**, que `empresas.localidades` no tiene. La dirección admite 200 caracteres (hoy, 300) y la unidad de medida, 3 | Paso A5 y validaciones |
| N8 | Anular exige la fecha y hora de emisión exactas (`FEL_ANU374`) | Se guarda la hora enviada |
| N9 | El mismo mensaje dice «tres días» y «cinco días» entre emisión y certificación (`FEL_INF300`), y era informativo | Dato configurable [PC] |

**Licencia:** esos esquemas están bajo GPL v3. No se copian al repositorio de Arrancar. Se escribe una tabla de estructura propia y se guarda solo la huella del archivo.

### 1.2 Cómo se resolvieron las diferencias

| Tema | Borrador | Queda |
|---|---|---|
| Régimen para las frases | Viaja en el documento | **Lo lee Factura electrónica** del historial fiscal del mes. Así ningún módulo emisor repite la regla. Si no coincide con el de la venta, se rechaza |
| Direcciones de los certificadores | Variable de instalación | **En el código de cada clase** (H2) |
| Certificada, pero sin poder leer el XML | `en_revision` | Estado propio `recibida`; la base prohíbe reenviar (H4, H5) |
| Rechazada por la SAT | Anular y «Repetir venta» | **Sustituir** la factura (C2) |
| Crédito pendiente | Sin partida | Puente por **el total** (C4) |
| `RECI` | Entre las facturas | **Fuera de la primera versión** (C7) |
| Frases | Al final | **Tanda A** (C3) |

## 2. Alcance de la primera versión

**Entra:**
- `FACT`, `FCAM`, `FPEQ`, `FCAP`, `FARP`, `FCRP`, `FPEC`, `FCPC`, `NCRE`, `NDEB` y `NABN`.
- Anulación, sustitución, casos inciertos, cambio de certificador y simulador. Solo quetzales.

**No entra:**

| Qué | Por qué | Qué hace el sistema |
|---|---|---|
| `RECI` | No es factura; no tiene libro ni partida | No deja activar una forma con certificador y `RECI` |
| Exportación, combustibles y otros impuestos | Piden complementos o tasas | **Bloquea antes de vender** |
| `FESP`, `FEPE`, `RDON`, `RANT`, `NEV` | Otro origen | El motor los admitirá: el documento no depende de Ventas |
| Dibujar el PDF, enviarlo por correo, guardar consultas de NIT | No hacen falta | Se usa el PDF del certificador |
| Guardar el archivo de firma del contribuyente | Riesgo innecesario | Si un certificador lo exige, vuelve a `seguridad` |

La contingencia va **antes del primer cliente real con mostrador** (paso R5), no en estas tandas.

## 3. El módulo

- **Clave** `facturacion-fel`, **esquema** `facturacion_fel`, **nombre** «Factura electrónica».
- `dependeDe: []`; `usaTablasDe: ['libro-de-compras']`, donde vive el historial fiscal. En `indice.ts`, justo antes de `cuentas-por-cobrar`.
- `cuentas-por-cobrar` lo suma a su `usaTablasDe` en C1.

### 3.1 Partes

| Carpeta | Qué lleva |
|---|---|
| `F/dominio/catalogo-de-la-sat/` | Tipos de DTE, frases, afiliaciones, unidades gravables, complementos y plazos |
| `F/dominio/documento/` | Documento neutral, cálculo, resolución de frases, validación |
| `F/dominio/xml/` | Tabla de estructura, escritor y comparador (sin dependencias) |
| `F/infraestructura/xml/` | Lector de XML |
| `F/infraestructura/certificadores/<clave>/` | **Una clase por certificador** |
| `F/aplicacion/` | Conexiones, solicitudes, motor de envío |

### 3.2 Una clase por certificador (Strategy + Template Method)

```ts
interface CertificadorFel {
  readonly clave: string;                  // 'infile', 'cofidi', 'g4s', 'simulador'
  readonly nombre: string;
  readonly capacidades: CapacidadesDelCertificador;
  emitir(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio>;
  consultar(referencia: ReferenciaFel, acceso: AccesoFel): Promise<ResultadoDeLaConsulta>;
  anular(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio>;
  descargarPdf(autorizacion: string, acceso: AccesoFel): Promise<Uint8Array | null>;
  consultarReceptor(identificacion: string, acceso: AccesoFel): Promise<ReceptorConsultado | null>;
  probarConexion(acceso: AccesoFel): Promise<ResultadoDeLaPrueba>;
}
/** Lo común ya armó el XML; `documento` va para quien deba traducirlo. */
interface EnvioFel { referencia: string; xml: string; documento: DocumentoNeutral | AnulacionNeutral }
```

`CertificadorBase` hace lo común: llama por el cliente HTTP seguro, topa la respuesta y clasifica la falla. Cada clase define solo:

| Lo que cambia | Ejemplo (código de terceros, [PC]) |
|---|---|
| `direcciones` por ambiente: host, puerto y ruta exactos | Infile firma en un host y certifica en otro |
| `credenciales`: `{ campo, etiqueta, ayuda, secreto }[]` | Infile: usuario, llave de firma y llave de API. G4S: requestor, usuario, NIT |
| `prepararCuerpo(envio)` | Infile y Megaprint: el XML dentro de JSON o XML. G4S: SOAP. **Digifact: traduce a su formato NUC** |
| `leerRespuesta(cuerpo)` | Dónde vienen el XML certificado y los errores |
| `rechazosConocidos` | Códigos que son rechazo seguro |

Las **capacidades** acomodan la pantalla y el motor:

| Capacidad | Valores |
|---|---|
| `consultaPorReferencia`, `informaAceptacion`, `consultaReceptor`, `pdf` | sí o no |
| `alRepetirReferencia` | `devuelve_el_original`, `error`, `desconocido` |
| `separaAmbientes` | `por_direccion`, `por_credencial`, `desconocido` |
| `tiposDte` | lista |
| `aprobadoParaOperacion` | `false` hasta cotejar su manual y pasar las pruebas con sus credenciales |

Agregar uno: una carpeta, una línea en `certificadores/indice.ts` y pasar la prueba de contrato común. **Sin migración.** No se programa ninguna clase real sin su manual.

### 3.3 Quién clasifica la respuesta (H6)

Lo decide el motor, no cada clase:

| Resultado | Solo si |
|---|---|
| `no_llego` | Falló el DNS, se rechazó la conexión o falló TLS **antes** de escribir la petición |
| `certificado` | Dice que certificó, aunque el XML no se pueda leer |
| `rechazado` | El código está en `rechazosConocidos` |
| `credenciales_invalidas` | Código conocido de credencial |
| `incierto` | **Todo lo demás:** 5xx, 429, tiempo vencido, HTML con 200, cuerpo cortado, código desconocido |

### 3.4 Con módulos apagados

| Situación | Qué pasa |
|---|---|
| Factura electrónica apagada | Todo como hoy |
| Ventas apagado | Se configura y se prueba la conexión; el menú dice que no hay quién emita |
| Libro de ventas apagado | No se activa una forma con certificador |
| Apagar Factura electrónica | Se impide con solicitudes sin resolver o formas activas con conexión. El XML guardado se descarga siempre |
| Apagar Ventas o el Libro | Se impide con solicitudes sin resolver |

## 4. Lo común: catálogo, documento y XML

### 4.1 Catálogo versionado

Vive **en el código**, no en una tabla editable:
- cambiar una frase suele cambiar también una regla;
- así pasa por revisión del contador y llega con la actualización, también a los servidores propios;
- nadie puede alterarlo desde un panel.

```ts
interface DatoDeLaSat {
  vigenteDesde: string | null;
  vigenteHasta: string | null;
  fuente: string;                              // 'cat SAT, frases 0.2.0 (04/02/2020)'
  cotejo: 'confirmado' | 'por_confirmar';
  cotejadoEn: string | null;
}
```

`VERSION_DEL_CATALOGO` se guarda en cada solicitud, junto con las frases enviadas.

**Las puertas de la operación real.** Activar una conexión de `operacion` exige:
1. La clase, con `aprobadoParaOperacion`.
2. El núcleo confirmado: esquema, afiliación, unidades gravables, decimales y plazos.
3. Los tipos de DTE y las frases de esa empresa, confirmados.

Si falta algo, el error `catalogo_por_confirmar` lo enumera. Al encolar se revisa además cada dato usado; un escenario [PC] no sale por operación. Las conexiones de práctica y de pruebas no pasan por esta puerta.

### 4.2 Tipos de DTE

`tipos-de-factura-del-regimen.ts`, del Libro de ventas, sigue siendo **la única tabla** de qué factura cabe en cada régimen. Aquí va lo que pide el XML. Todo [PC].

| DTE | Afiliación | IVA | Frases | CF | Complemento |
|---|---|---|---|---|---|
| `FACT` | `GEN` | Unidad 1 (12 %) o 2 (0 %) | 1; 2-1 si es agente; 4 si hay línea sin IVA | Menos de Q2,500 | — |
| `FCAM` | `GEN` | Igual | Igual | No (opinión del contador) | Abonos |
| `FPEQ` | `PEQ` | Sin bloque de impuestos | 3-1 | Menos de Q2,500 | — |
| `FCAP` | `PEQ` | Igual que `FPEQ` | 3-1 | No (opinión) | Abonos |
| `FARP`, `FPEC` | Sin código conocido | Sin IVA | 3-1 | **No** | — |
| `FCRP`, `FCPC` | Sin código conocido | Sin IVA | 3-1 | **No** | Abonos |
| `NCRE`, `NDEB` | La del emisor | La de la factura | 9-22 si es tardía (`NDEB`: fuentes contradictorias) | **No** | Referencia |
| `NABN` | La del emisor | Sin bloque | Por confirmar | Por confirmar | Por confirmar |

- Los cuatro del régimen primario y pecuario **no están** en el esquema público de la SAT, que es anterior al Decreto 31-2024.
- Los demás códigos (`FESP`, `RECI`, `RDON` y otros) se declaran como «no emitibles», para reconocerlos al leer.
- `NABN` nunca se propone sola; si el usuario la elige, se avisa que no rebaja IVA.

### 4.3 Frases

Fuente de los tipos 1 a 7: catálogo 0.2.0 de la SAT (04/02/2020). Todas entran [PC].

| Tipo | Escenario | Texto | Cuándo |
|---|---|---|---|
| 1 | 1 | Sujeto a pagos trimestrales ISR | `utilidades` |
| 1 | 2 | Sujeto a retención definitiva ISR | `opcional_simplificado` sin resolución |
| 1 | 3 | Sujeto a pago directo ISR (número de resolución y fecha) | `opcional_simplificado` con resolución vigente ese día |
| 1 | 4 | Exento del ISR | `exento`. Otras fuentes usan el tipo 8 |
| 2 | 1 | Agente de Retención del IVA | Lo es ese mes |
| 3 | 1 | No genera derecho a crédito fiscal | `FPEQ`, `FCAP`; confirmar los demás |
| 4 | 1 a 20 | Tabla siguiente | Cada línea sin IVA |
| 5 | 1 | Factura especial (art. 52 Ley del IVA) | Reservada |
| 6, 7 | 1 y 2 | Regímenes derogados | Cerradas; solo para leer |
| 8 | — | Exento de ISR | Sin catálogo |
| 9 | 22 | Nota de crédito tardía | Desde el tercer mes calendario siguiente |

**Tipo 4 (base legal que se imprime):**

| Esc. | Base | Esc. | Base |
|---|---|---|---|
| 1 | Exportaciones, art. 7 núm. 2 | 11 | Maquilas, Dto. 29-89 |
| 2 | Fiscalizadas por la SIB, art. 7 núm. 4 | 12 | Zonas francas, Dto. 65-89 |
| 3 | Cooperativas, art. 7 núm. 5 | 13 | Vivienda, art. 7 núm. 12 |
| 4 | Donaciones, art. 7 núm. 9 | 14 | Títulos y acciones, art. 7 núm. 6 |
| 5 | Cuotas de asociaciones, art. 7 núm. 10 | 15 | Menudeo en mercados, art. 7 núm. 11 |
| 6 | Servicios exentos, art. 7 núm. 13 | 16 | Universidades, art. 8 núm. 2 |
| 7 | Activos de bancos, art. 7 núm. 14 | 17 | Zolic, art. 32 lit. c |
| 8 | Centros educativos, art. 8 núm. 1 | 18 | Exentos con resolución específica |
| 9 | Medicamentos genéricos, art. 7 núm. 15 | 19 | Faltante de inventario, art. 3 núm. 7 |
| 10 | Vehículos usados, art. 55 | 20 | Emprendimiento, art. 35 de su ley |

- El texto completo se copia del [archivo de la SAT](https://github.com/fel-sat-gob-gt/cat/blob/desa/json/CatalogoFrases-0.2.0.json).
- En 2020, `FACT` y `FCAM` solo admitían los escenarios 1, 2, 3, 7, 9, 10, 11 y 12 (`FEL_RCP326`). El conjunto por DTE es otro dato [PC].
- Hoy hay unos 32 escenarios. Los que faltan se cargan en R1.

**Cómo se resuelven** (función pura `resolverFrases`; el cajero nunca las elige):
1. Se lee el historial fiscal del mes de emisión.
2. Se aplican los tipos 1, 2 y 3 según el DTE.
3. Cada línea sin IVA en régimen general aporta su escenario. Sin él: `falta_la_base_legal_de_la_exencion`, con el nombre del producto.
4. En notas se compara el **mes calendario** de la factura con el de la nota. No se reutiliza el aviso del Libro, que cuenta dos meses por fecha.
5. Sin repetidas y en orden fijo.

### 4.4 Documento neutral

Contrato en `core/contratos/facturacion-fel.contratos.ts`:

```ts
interface DocumentoNeutral {
  tipoDte: string;
  emitidoEn: string;                       // con -06:00, sin milésimas
  fechaDeEntrega: string | null;
  emisor: { nit; razonSocial; nombreComercial; codigoDeEstablecimiento; direccion; regimenIva };
  receptor: { clase: 'nit' | 'cui' | 'cf'; identificacion; nombre; correo | null; direccion | null };
  lineas: Array<{ clase: 'bien' | 'servicio'; descripcion; unidad; cantidad; precioUnitario;
                  descuentoCentavos; totalCentavos; claseFiscal; escenarioDeExencion: number | null }>;
  totalCentavos: number;
  abonos: Array<{ numero; venceEl; montoCentavos }>;            // cambiarias
  notaSobre: { autorizacion; serie; numero; fechaDeEmision; motivo } | null;
}
```

El emisor es una **foto** tomada al encolar, porque el trabajador no tiene alcance de localidades. Los errores salen por campo antes de guardar la venta.

### 4.5 Decimales e IVA

- Aritmética exacta con `bigint`, nunca `number`.
- Gravable de la línea = total ÷ 1.12 a 6 decimales. IVA de la línea = total − gravable. Suman exacto.
- **Se redondea una sola vez,** al pasar al Libro: IVA del XML a centavos; base = total − IVA.
- **N6:** si cantidad × precio no da centavos justos, el XML lleva `PrecioUnitario` = total ÷ cantidad, con 10 decimales, para que la factura diga **lo mismo que se cobró**. La tolerancia de la SAT es [PC]; lo revisa el contador.
- Los decimales son un dato del catálogo [PC]: una librería de terceros redondea cada línea a 2.

### 4.6 Armado del XML

Ejemplo (10 sacos a Q112.00, según el esquema 0.2.0 [PC]):

```xml
<dte:GTDocumento xmlns:dte="http://www.sat.gob.gt/dte/fel/0.2.0" Version="0.1">
 <dte:SAT ClaseDocumento="dte"><dte:DTE ID="DatosCertificados"><dte:DatosEmision ID="DatosEmision">
  <dte:DatosGenerales CodigoMoneda="GTQ" FechaHoraEmision="2027-01-04T10:15:00-06:00" Tipo="FACT"/>
  <dte:Emisor AfiliacionIVA="GEN" CodigoEstablecimiento="1" NITEmisor="…" NombreComercial="…" NombreEmisor="…">
   <dte:DireccionEmisor><dte:Direccion>…</dte:Direccion><dte:CodigoPostal>01001</dte:CodigoPostal>
    <dte:Municipio>…</dte:Municipio><dte:Departamento>…</dte:Departamento><dte:Pais>GT</dte:Pais></dte:DireccionEmisor>
  </dte:Emisor>
  <dte:Receptor IDReceptor="…" NombreReceptor="…"/>
  <dte:Frases><dte:Frase TipoFrase="1" CodigoEscenario="1"/></dte:Frases>
  <dte:Items><dte:Item BienOServicio="B" NumeroLinea="1">
   <dte:Cantidad>10</dte:Cantidad><dte:UnidadMedida>UND</dte:UnidadMedida><dte:Descripcion>…</dte:Descripcion>
   <dte:PrecioUnitario>112.00</dte:PrecioUnitario><dte:Precio>1120.00</dte:Precio><dte:Descuento>0.00</dte:Descuento>
   <dte:Impuestos><dte:Impuesto><dte:NombreCorto>IVA</dte:NombreCorto><dte:CodigoUnidadGravable>1</dte:CodigoUnidadGravable>
    <dte:MontoGravable>1000.000000</dte:MontoGravable><dte:MontoImpuesto>120.000000</dte:MontoImpuesto></dte:Impuesto></dte:Impuestos>
   <dte:Total>1120.00</dte:Total></dte:Item></dte:Items>
  <dte:Totales><dte:TotalImpuestos><dte:TotalImpuesto NombreCorto="IVA" TotalMontoImpuesto="120.000000"/></dte:TotalImpuestos>
   <dte:GranTotal>1120.00</dte:GranTotal></dte:Totales>
 </dte:DatosEmision></dte:DTE></dte:SAT></dte:GTDocumento>
```

| Pieza | Espacio de nombres |
|---|---|
| Referencia de notas (`ReferenciasNota`) | `http://www.sat.gob.gt/face2/ComplementoReferenciaNota/0.1.0` |
| Abonos (`AbonosFacturaCambiaria`: número, vencimiento, monto) | `http://www.sat.gob.gt/dte/fel/CompCambiaria/0.1.0` |
| Anulación (`GTAnulacionDocumento`; motivo de 1 a 255 caracteres) | `http://www.sat.gob.gt/dte/fel/0.1.0` |

- **Límites principales:** razón social y nombres 255, dirección 200, unidad 3, descripción 10,000. CUI con `TipoEspecial="CUI"`.
- **Firma del emisor:** la pone el certificador. Lo común entrega el XML sin firma.
- **Escritor propio, sin biblioteca** (M9): un árbol que escapa todo y rechaza caracteres que XML 1.0 no admite. Nunca concatena texto ni usa CDATA.
- Antes de enviar, se relee lo generado y se compara con el documento.

### 4.7 Lectura y comparación

1. **Filtro previo** (reglas de ARC-X): solo UTF-8; sin `DOCTYPE`, `ENTITY` ni otras instrucciones; 1 MB ya decodificado; topes de profundidad y de elementos.
2. **Lector:** `@xmldom/xmldom` 0.9.12 o posterior, en modo estricto. Se elige porque el verificador de firmas también lo necesita. `npm audit` el día que se instale.
3. **La misma tabla de estructura** del escritor valida la lectura: rechaza elementos repetidos, desconocidos o fuera de lugar. Antes de operar se suma la validación con los esquemas vigentes (R1).
4. **Comparador** (M3): NIT del emisor, establecimiento, tipo, fecha y hora, moneda, receptor, líneas, IVA, total y, en notas, la autorización de origen. Tolerancia **cero** si se devuelve nuestro XML; para clases que traducen, la fija el contador.
5. Si la serie no coincide con los 8 primeros caracteres de la autorización, o el número con los 8 siguientes en decimal, **solo avisa**.

## 5. Simulador y empresa de práctica

| | «Enviar factura de prueba» | Empresa de práctica |
|---|---|---|
| Para | Comprobar la conexión real en su ambiente de pruebas | Enseñar el sistema completo |
| Efectos | Ninguno: solo la solicitud | Todos, en esa empresa ficticia |
| Certificador | El real, uso `pruebas` | Solo el simulado |
| Marca | «PRUEBA» | «PRÁCTICA: SIN VALIDEZ FISCAL» en pantalla, PDF y nombre del archivo |

- La marca la pone soporte (`soloSuperacceso`) y no cambia después de la primera solicitud. Exige que no haya ventas, documentos del Libro ni partidas (B2). Se pregunta por el mediador; contestan el Libro y Contabilidad en A4, y Ventas en C1.
- El simulador deja elegir la próxima respuesta: certifica, rechaza, tarda, se corta después o antes de certificar, credencial mala, XML distinto, XML ilegible, o rechazo posterior de la SAT. Firma como «SIMULADOR».

## 6. Datos

Todas llevan `empresa_id uuid not null` → `core.empresas` (`cascade`), `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria`, salvo donde se diga. Las llaves entre ellas son compuestas con `empresa_id`, `no action`. Tablas nuevas: **no hay datos que convertir**.

### 6.1 `datos_del_emisor` (A4)

| Columna | Tipo | Nulo |
|---|---|---|
| `empresa_id` | uuid, llave primaria | no |
| `es_de_practica` | boolean, `false` | no |
| `correo_de_copia` | text, 1 a 254 | sí |

Único `(empresa_id, es_de_practica)`. NIT, razón social, régimen y establecimientos no se repiten: ya existen.

### 6.2 `resoluciones_fiscales` (A4)

Conserva la historia que una sola fila perdería (C3).

| Columna | Tipo | Nulo |
|---|---|---|
| `id` | uuid | no |
| `clase` | text: `pago_directo_isr`, `exencion_de_isr` | no |
| `numero` | text, 4 a 50 | no |
| `fecha` | date | no |
| `vigente_desde` | date | no |
| `vigente_hasta` | date, `>= vigente_desde` | sí |

Una restricción de exclusión impide dos vigencias cruzadas de la misma clase. Sin `delete`: se cierra. **Requiere `btree_gist`**; si no está instalada, lo revisa un disparador con candado.

### 6.3 `conexiones` (A4)

| Columna | Tipo | Nulo |
|---|---|---|
| `id` | uuid | no |
| `nombre` | text, 1 a 80 | no |
| `certificador` | text, `^[a-z][a-z0-9-]{1,30}$` | no |
| `uso` | text: `operacion`, `pruebas` | no |
| `es_de_practica` | boolean | no |
| `estado` | text: `borrador`, `activa`, `solo_consulta`, `cerrada` | no |
| `nit_del_emisor` | text, 1 a 20 | sí; obligatorio desde `activa` |
| `detenida_en` | timestamptz | sí |
| `motivo_de_detencion` | text: `credencial`, `restauracion`, `nit`, `a_mano` | sí; los dos o ninguno |
| `probada_en`, `resultado_de_la_prueba` | timestamptz, text | sí |
| `fecha_del_contrato` | date | sí |

- Llave `(empresa_id, es_de_practica)` → `datos_del_emisor`; check `(certificador = 'simulador') = es_de_practica`.
- Únicos: `(id, empresa_id)`, `(id, empresa_id, uso)` y `(empresa_id, nombre normalizado)`. Índice `(empresa_id, estado)`.
- Un disparador deja inmutables `certificador`, `uso`, `es_de_practica` y, desde `activa`, `nit_del_emisor`. Sin `delete`.
- **NIT (M2):** se compara con el de la empresa al activar, encolar y enviar. Empresas pregunta `empresas.impedimentos_al_cambiar_el_nit` antes de cambiarlo.

### 6.4 `credenciales` (A4)

| Columna | Tipo | Nulo |
|---|---|---|
| `conexion_id`, `campo` | uuid, text; llave primaria | no |
| `cifrado`, `iv` | bytea | no |
| `version_de_clave` | smallint | no |

- AES-256-GCM con contexto `facturacion-fel.credenciales|empresa|conexión|campo`.
- La API responde solo `{ campo, guardada, cambiadaEn, cambiadaPor }`.
- Se borran únicamente al cerrar la conexión; se audita qué campo, sin su valor.

### 6.5 `solicitudes` (B1)

| Columna | Tipo | Nulo |
|---|---|---|
| `id` | uuid; **es la referencia** que se envía | no |
| `cuenta_id` | uuid → `core.cuentas` | no |
| `conexion_id` | uuid | no |
| `operacion` | text: `emitir`, `anular` | no |
| `clase` | text: `documento`, `prueba` | no |
| `uso_requerido` | text, **generada**: `pruebas` si `clase = 'prueba'`; si no, `operacion` | no |
| `recurso_dueno`, `documento_dueno_id` | text, uuid, sin llave | nulos solo en `prueba` |
| `tipo_dte` | text, `^[A-Z]{3,4}$` | no |
| `version_del_catalogo` | text | no |
| `huella_del_documento` | text (sha256) | no |
| `emitido_en` | timestamptz | no |
| `estado` | text (§7.1) | no |
| `motivo_de_revision` | text: `sin_respuesta`, `no_coincide`, `ilegible` | solo en `en_revision` |
| `campos_con_diferencias` | text[] | sí |
| `intentos` | integer, 0 | no |
| `proximo_intento_en` | timestamptz | no |
| `toma_id`, `tomada_hasta` | uuid, timestamptz | sí; los dos o ninguno |
| `enviada_en`, `entregada_al_dueno_en` | timestamptz | sí |
| `error_de_entrega` | text | sí |
| `codigo_de_rechazo`, `motivo_de_rechazo` | text, hasta 1000 | sí |
| `autorizacion`, `serie`, `numero` | uuid, text, text | sí |
| `certificado_en`, `anulado_en` | timestamptz | sí |
| `nit_del_certificador`, `nombre_del_certificador` | text | sí |
| `xml_archivo_id`, `pdf_archivo_id` | uuid → `core.archivos (id, empresa_id)` | sí |
| `captura` | text: `automatica`, `manual` | no |
| `aceptacion`, `aceptacion_en`, `motivo_de_la_sat` | text, timestamptz, text | sí |
| `sustituida_en` | timestamptz; solo con `aceptacion = 'rechazada'` | sí |
| `solicitud_anulada_id`, `reemplaza_a_id` | uuid, a la misma tabla | sí |
| `numero_de_acceso`, `en_contingencia_desde` | integer (100000000 a 999999999), timestamptz | sí; **reservadas** |
| `solicitada_por` | uuid → `core.usuarios` | no |

- **Única viva:** único `(empresa_id, recurso_dueno, documento_dueno_id, operacion)` donde `clase = 'documento'`, `estado not in ('rechazada', 'cancelada')` y `sustituida_en is null`. Es la garantía contra la doble factura.
- Llave `(conexion_id, empresa_id, uso_requerido)` → `conexiones (id, empresa_id, uso)` (H7).
- Único `(empresa_id, autorizacion)` donde `operacion = 'emitir'` y no es nula.
- Checks:
  - `certificada` de `emitir` exige autorización, serie, número, fecha, certificador y XML;
  - `anular` exige `solicitud_anulada_id`;
  - con autorización de `emitir`, el estado solo puede ser `recibida`, `en_revision` o `certificada`.
- Índices: `(proximo_intento_en)` parcial de lo que falta enviar, consultar o entregar; `(empresa_id, estado, creado_en)`; uno por llave.
- Un disparador permite solo las transiciones de §7.1 y deja inmutables dueño, huella, tipo y referencia. La conexión cambia solo en `pendiente` con `intentos = 0`. Sin `delete`.

### 6.6 `contenidos_de_solicitud`, `respuestas` e `intentos` (B1)

| Tabla | Columnas | Reglas |
|---|---|---|
| `contenidos_de_solicitud` | `solicitud_id` (PK), `documento` jsonb hasta 512 KB, `xml_enviado` text hasta 1 MB, `frases` jsonb | Solo agregar |
| `respuestas` | `id`, `solicitud_id`, `toma_id`, `bytes` bytea hasta 5 MB, `sha256`, `recibida_en` | Los bytes pasan a nulo cuando el XML ya está archivado y su huella coincide |
| `intentos` | `id`, `solicitud_id`, `numero`, `accion`, `empezo_en`, `duracion_ms`, `resultado`, `codigo`, `mensaje` depurado hasta 1000 | Solo agregar; único `(solicitud_id, numero)` |

**Montos y clientes no se saltan el permiso por caja (M1).** Las dos primeras tienen política de `select` en `false`. Se leen únicamente con `facturacion_fel.leer_contenido(solicitud, toma_id)`, que exige la toma vigente. XML y PDF se bajan **solo** por la ruta de la venta.

### 6.7 Funciones `security definer`

Sin `execute` para `public`, `search_path` terminado en `pg_temp`, declaradas en `ejecucion-de-funciones*.ts`.

| Función | Qué hace |
|---|---|
| `tomar_solicitudes(limite, segundos, por_empresa, pausados)` | `for update skip locked`, por turnos entre empresas. Pone `enviando` y `toma_id` **en la misma sentencia**. Devuelve solo ids, empresa, cuenta, solicitante y acción |
| `vencer_tomas()` | Lo vencido en `enviando` pasa a `incierta`, **nunca** a `pendiente` |
| `leer_contenido(solicitud, toma)` | §6.6 |
| `detener_tras_restaurar()` | Solo el dueño de la base (§7.5) |

Todas las tablas del esquema se clasifican en `RESTRICCIONES_DE_PRIVILEGIOS` (B4).

## 7. Motor de envío

### 7.1 Estados

| Estado | Se lee | Sigue |
|---|---|---|
| `pendiente` | «Pendiente de certificar» | `enviando`, `cancelada` |
| `enviando` | «Certificando…» | `recibida`, `rechazada`, `incierta`, `pendiente` (solo con `no_llego` o credencial inválida) |
| `incierta` | «Se cortó la conexión: estamos revisando» | `recibida`, `rechazada`, `enviando` con la misma referencia, `en_revision` |
| `recibida` | «Certificada: guardando el documento» | `certificada`, `en_revision` (`no_coincide`, `ilegible`) |
| `en_revision` | «Necesita que alguien la revise» | `certificada`; `enviando` **solo** con motivo `sin_respuesta` |
| `certificada`, `rechazada`, `cancelada` | — | Final |

### 7.2 Recorrido

1. **Encolar,** dentro de la transacción del dueño: valida, arma el XML, guarda y despierta al trabajador al confirmar.
2. **Tomar:** transacción corta.
3. **Llamar,** siempre fuera de la unidad de trabajo (lo comprueba `hayUnidadDeTrabajoEnCurso()`).
4. **Guardar la respuesta tal como llegó** y la autorización, en una transacción mínima (H5).
5. **Leer, comparar y archivar** el XML; pasa a `certificada`.
6. **Entregar al dueño** con el aviso `facturacion-fel.solicitud_resuelta`, en una transacción que registra en Ventas y marca `entregada_al_dueno_en`. Si falla, la factura no se pierde.
7. **PDF:** opcional y posterior, revisado con `qpdf`. Si se rechaza: «El PDF no está disponible»; la factura sigue válida.

### 7.3 Reglas contra la doble factura

1. Desde `incierta` se consulta. Si no existe, se espera un margen y se reenvía con **la misma referencia**.
2. Si no se puede consultar, pero devuelve el original al repetir, se reenvía. Si no hace ninguna de las dos, pasa a `en_revision`.
3. Cada actualización lleva el `toma_id`; si no coincide, no escribe (M4). El turno dura más que la espera total.
4. Solo tras un rechazo seguro nace otra referencia; antes se consulta la anterior, si se puede.
5. **«No salió: enviarla de nuevo»** existe solo con motivo `sin_respuesta`: vuelve a consultar, exige margen mínimo y otra persona.
6. **«Sí salió»** recibe el XML con `captura = 'manual'`. Mientras no exista el verificador de firmas, queda **sin verificar** y el cruce con la bandeja de la SAT es obligatorio (H3).
7. Nadie resuelve lo que él mismo vendió, salvo un negocio de una persona, con motivo y aviso.

### 7.4 Trabajador

- Corre a nombre de quien pidió. Una sola función arma el contexto a partir de la fila tomada; una prueba impide importarla desde `http/`. `esSuperacceso` falso; `recursosParaAsignar` y `lecturasReservadas` vacíos.
- Alcance por lista: certificar usa solo `cuentas-por-cobrar.cajas`; los trámites que mueven mercadería suman `inventarios.bodegas`.
- Si esa persona fue dada de baja, lo pendiente se termina, sin decisiones nuevas a su nombre.
- Cupos de partida: 4 llamadas a la vez, 2 por empresa (M5). Corte automático por certificador, azar en las esperas y respeto de `Retry-After`.
- Una credencial mala detiene la conexión sin gastar intentos.

### 7.5 Copias restauradas (H1)

- `FEL_ENVIO_HABILITADO`, en el entorno y **apagado por omisión**. Fuera de producción solo corre el simulador.
- `restaurar` llama a `detener_tras_restaurar()`: `pendiente` y `enviando` pasan a `incierta`, y las conexiones quedan detenidas. Hace falta aunque la copia traiga el `.env`.
- Una persona las reactiva después de cruzar con la SAT lo emitido tras la copia. Paso nuevo en `docs/INSTALACION.md`.

### 7.6 Cliente HTTP y secretos

- `ClienteHttpSaliente` es obligatorio para toda clase: HTTPS, TLS 1.2 o más, certificado siempre verificado, sin redirecciones, tiempo total y tope de 5 MB. Solo hosts de la clase, también para un PDF que venga como enlace.
- El secreto viaja en una clase que se imprime `[oculto]`. Nunca se lanza el error original de `fetch`. El mensaje del certificador se depura (M7).
- `registro-seguro.ts` suma `llave`, `cifrado`, `valor` y las cabeceras de salida.

### 7.7 Configuración

| Clave | Nivel | Por omisión |
|---|---|---|
| `facturacion-fel.certificadores.habilitados` | instalación | Los programados |
| `facturacion-fel.envio.segundos_de_espera` | instalación | 30 |
| `facturacion-fel.envio.minutos_entre_intentos` | instalación | 1, 2, 5, 15, 30 y luego cada 60 |
| `facturacion-fel.envio.minutos_antes_de_reenviar` | instalación | 5 |
| `facturacion-fel.emision.dias_de_aviso`, `.dias_maximos` | instalación | 3 y 5 [PC] |
| `facturacion-fel.aceptacion.dias_para_revisar` | instalación | 6 |
| `facturacion-fel.avisos.minutos_pendiente` | instalación, empresa | 30 |
| `cuentas-por-cobrar.fel.notas_a_consumidor_final` | instalación | no [PC] |
| `cuentas-por-cobrar.fel.dias_para_anular_consumidor_final` | instalación | 1 [PC] |

El tope de Q2,500 ya existe: `cuentas-por-cobrar.fel.tope_consumidor_final`.

## 8. Unión con Ventas, Libro y Contabilidad

### 8.1 Tablas de Ventas

| Tabla | Cambio |
|---|---|
| `formas_de_venta` | `uso_de_conexion` generada (`operacion` si hay conexión) y llave `(conexion_fel_id, empresa_id, uso_de_conexion)`. Check: `RECI` nunca con `certificador` |
| `productos` | `escenario_de_exencion` smallint nulo (1 a 99), solo si es `exenta`. En pantalla y en Excel |
| `lineas_de_venta` | Copia de `escenario_de_exencion` |
| `ventas` | `clase_de_receptor` text nulo (`nit`, `cui`, `cf`). La fecha de entrega ya es una columna aparte |
| `certificaciones_fel` | Notas con `medio = 'certificador'`; `NDEB`; origen `nota_de_venta`; `estado_sat` suma `rechazado`; `captura` (`automatica`, `manual`). Con `manual` nace `sin_verificar`: cambian el disparador y sus checks |
| `tramites_fel` (nueva) | §8.4 |
| `notas_de_venta` (nueva) | `venta_id`, `clase` (`debito`, `rebaja`), `concepto_de_ingreso_id`, `monto numeric(14,2) > 0`, `motivo`, `solicitud_id`, `certificacion_id`, `cargo_id`, `estado`. Alcance por caja |

Las columnas nuevas nacen nulas o con valor por omisión. La migración vuelve a comprobar que no haya formas con `certificador` antes de crear la llave.

### 8.2 Vender y registrar

**Transacción 1.** Lo mismo que hoy, más las validaciones de §4. Guarda venta, salida de inventario, pagos y solicitud. Sin cargo ni recibo. La solicitud nace también en **«Entregar pedido»**.

**Transacción 2, al entregar la respuesta:** certificación, documento del Libro, cargo y recibo, en ese orden. Cargo y recibo nacen juntos, para que el recibo no diga «Anticipo». El recibo lleva la fecha en que entró el dinero.

- El Libro acepta el IVA del XML también en facturas; hoy solo en notas.
- **Mes declarado (C8):** tras el primer rechazo por período pasa a «Necesita que usted haga algo»: registrar en su mes, con motivo y aviso de rectificar. Nunca se cambia de mes.
- El crédito pendiente **sí ocupa** el límite del cliente.
- **Fecha de emisión:** la de la venta. Desde el tercer día se avisa. «Emitir con la fecha de hoy» recalcula régimen, tipo y frases, y avisa si cambia de mes.

### 8.3 Corregir una rechazada

| Causa | Qué se hace |
|---|---|
| Receptor | Cambia NIT, CUI, nombre o dirección; **nunca el cliente de la cartera** (M14) |
| Frase, establecimiento o afiliación | Se corrige en su configuración y se reenvía, sin anular la venta |
| Producto, monto o deudor | Se anula y se vende de nuevo |
| Se cancela | `update … where estado = 'pendiente'`; si ya la tomó el trabajador, `solicitud_en_curso` |

### 8.4 Anular

**Antes de pedirla** se revisa: plazo (vencimiento de la declaración del IVA del mes; ya está en `plazo-de-anulacion-en-la-sat.ts`), que no haya notas vigentes, retención de IVA (aviso, N5) y si el mes ya se declaró.

**`tramites_fel`:** `id`, `venta_id`, `caja_id`, `clase_de_caja`, `clase` (`anular_venta`, `devolver`, `anular_devolucion`, `anulacion_extemporanea`), `causa`, `motivo`, `datos` jsonb, `huella_de_datos`, `autorizacion_id`, `solicitud_id`, `estado` (`en_tramite`, `esperando_confirmacion`, `por_completar`, `hecho`, `rechazado`), `fiscal_hecho_en`, `dinero_hecho_en`, `mercaderia_hecha_en`. Único: un trámite vivo por venta. Alcance por caja.

1. **La autorización se gasta al pedir,** en la misma transacción que crea el trámite. Se guarda la huella de lo autorizado (H8).
2. **Al confirmarse, primero lo fiscal** (libro, IVA y cargo) y **después** dinero y mercadería (C6). Lo cobrado queda como saldo a favor hasta devolverlo.
3. Se ejecuta **exactamente** lo autorizado. Si algo cambió (turno cerrado, abono nuevo), queda `por_completar` y pide otra autorización.
4. Un disparador bloquea cobros, devoluciones, notas y otro trámite mientras haya uno vivo.
5. La única puerta es `ventas.anular` o la devolución. Con certificador se prohíbe `error_de_captura`, en el dominio y en la base.
6. No se reutiliza `AnularVenta`: casos de uso internos ejecutan lo ya autorizado.
7. Si queda incierta, no se devuelve dinero. «Sí se anuló» exige constancia y otra persona.
8. `esperando_confirmacion` queda reservado por si la SAT pregunta al receptor [PC].

### 8.5 Devolver

| Receptor | Qué se ofrece |
|---|---|
| Con NIT o CUI | Primero la nota; al certificarse se registra la devolución ya programada |
| **CF dentro del plazo** | Anular y facturar de nuevo lo que sí se llevó |
| **CF vencido** | Trámite `anulacion_extemporanea`, que se pide en la Agencia Virtual. La mercadería puede volver, pero **el libro y el IVA no bajan**; lo devuelto queda en una cuenta por regularizar |

Nota de débito y rebaja sin devolver salen de la ficha, con motivo, sin tocar inventario.

### 8.6 Aceptación y rechazo de la SAT (C2)

- **NC-P10 se mantiene:** se registra al certificar. Pero `sin_confirmar` y `rechazada` cuentan como pendientes del mes, y no se dice «aceptada» sin acuse o cruce.
- **Rechazada:** no se envía anulación. Entra en una lista que no se apaga, bloquea PDF y notas, y ofrece **«Emitir la factura que la sustituye»**.
- Orden nueva `libro-de-ventas.sustituir_documento`, con causa `rechazado_por_la_sat`. En una transacción cambia el documento y la certificación, **sin segundo ingreso, cargo ni salida de inventario**.

### 8.7 Cambiar de certificador

- Se crea y prueba la nueva y se mueven todas las formas juntas. La anterior queda `solo_consulta`.
- Notas y anulaciones de lo viejo salen por la anterior (N4). **Conviene no cancelar ese contrato** hasta que venza el plazo de anular; la pantalla lo dice.
- Lo nunca enviado pasa a la nueva; lo incierto se resuelve en la vieja.
- Volver al portal: se inactivan esas formas y se sigue con «Venta con factura».

### 8.8 Partidas (las valida `contador-guatemala`)

Roles nuevos: `ventas_por_certificar`, `clientes_por_facturar`, `iva_pendiente_de_documentar`, `devoluciones_por_regularizar`.

| Momento | Debe | Haber |
|---|---|---|
| Entregada y pendiente | Caja o banco (pagado) + Clientes por facturar (crédito) | Ventas por certificar, **por el total** |
| Costo, a la entrega | Costo de ventas | Inventario |
| Certificada (la hace el Libro) | Clientes | Ventas e IVA débito |
| Certificada, cierre del puente | Ventas por certificar (total) | Clientes (pagado) + Clientes por facturar (crédito) |
| Fin de mes, aún sin certificar | Ventas por certificar | Ventas + IVA pendiente de documentar |
| Al certificarse después | Reversa del ajuste anterior | |
| Anulada sin certificar | Ventas por certificar | Caja o saldo a favor + Clientes por facturar |
| Si volvió la mercadería | Inventario | Costo de ventas |

- **Desde C6 no hay asiento de cierre del puente:** al certificar se deshace entera la partida pendiente y corren las
  reglas normales del Libro y del recibo (dictamen resumido en §14 y «FEL-C6 y C7: hechos»).
- El ajuste de fin de mes lo propone el sistema y lo confirma el contador. En regímenes sin débito, todo va a Ventas.
- **Medios de pago:** la tarjeta no tiene partida hoy. Si el banco ya asentó el dinero contra Clientes, el puente lo contaría dos veces. C6 define cada medio, los anticipos y las retenciones; lo no definido queda «por clasificar» con su explicación.
- **Al declarar el mes** se avisan: pendientes, inciertas o en revisión, rechazadas, certificadas sin registrar, sin confirmar y anulaciones en trámite. Se sigue con confirmación y motivo.

## 9. Permisos, auditoría, Excel y errores

| Permiso | Para |
|---|---|
| `facturacion-fel.conexiones.ver`, `.crear`, `.editar` | Ver, crear, cambiar nombre o contrato |
| `facturacion-fel.conexiones.cambiar-credenciales` | Escribir credenciales; pide la contraseña y avisa al dueño de la cuenta |
| `facturacion-fel.conexiones.activar`, `.probar` | Activar, retirar, cerrar; probar y enviar factura de prueba |
| `facturacion-fel.datos-del-emisor.ver`, `.editar` | Correo y resoluciones |
| `facturacion-fel.solicitudes.ver`, `.reintentar`, `.resolver` | Bandeja |
| `facturacion-fel.practica.marcar` | `soloSuperacceso` |
| `cuentas-por-cobrar.ventas.corregir-factura` | Corregir una rechazada, emitir con fecha de hoy, sustituir |
| `cuentas-por-cobrar.notas-de-venta.ver`, `.crear` | Débito y rebaja |

- Los dos de Ventas llevan `requiereModulo: 'facturacion-fel'`. Ninguna migración reparte permisos.
- **Soporte:** ve el estado y prueba la conexión; no toca credenciales, no resuelve ni anula certificadas.
- La consulta de NIT exige permiso de vender, con límite por usuario **y** por cuenta (M13).
- **Auditoría permanente:** `facturacion-fel.conexiones`, `.solicitudes` y `.datos-del-emisor`. Lo del trabajador dice «sistema, a petición de X» (B3).
- **Excel:** las conexiones no importan ni exportan, porque llevan secretos. La bandeja es operación, tampoco. Los reportes imprimen y exportan.
- **Errores:** `catalogo_por_confirmar`, `falta_la_base_legal_de_la_exencion`, `regimen_no_coincide`, `receptor_no_valido`, `consumidor_final_no_admitido`, `tipo_de_dte_no_admitido`, `linea_no_facturable`, `conexion_no_disponible`, `credencial_no_aceptada`, `llave_de_secretos_no_disponible`, `solicitud_en_curso`, `solicitud_no_cancelable`, `solicitud_ya_resuelta`, `xml_no_coincide`, `anulacion_en_tramite`, `plazo_de_anulacion_vencido`, `conexion_con_solicitudes_sin_resolver`, `nit_con_conexion_activa`, `empresa_de_practica`.

## 10. Pantallas

1. **Conectar mi certificador** (tres pasos, a 360 px): ¿cuál es? → escriba los datos que le dieron → «Probar». Los secretos muestran «Guardada el 28/12/2026 · Cambiar».
2. **Mostrador:** sin campos nuevos. «Certificando…» y luego «Factura lista», con **Ver**, **Imprimir** y **Compartir**. La pantalla pregunta cada 2 segundos, hasta 20. Si tarda: «La venta quedó guardada, pero el cliente aún no tiene factura. Si se la lleva ahora, entréguesela en cuanto salga».
3. **Constancia de pago. No es factura:** sin IVA desglosado, sin serie y sin la palabra «contingencia».
4. **Ficha de la venta:** bloque «Factura» con estado, PDF, XML, notas y anulación.
5. **Facturas por certificar:** «Se resuelven solas», «Necesitan que usted haga algo» y «La SAT las rechazó». Un botón por fila. Si es de otra caja: «Documento de otra caja», sin cliente ni monto.
6. **Aviso general:** «Sus facturas no están saliendo desde las 9:10. Revise la clave de su certificador».

## 11. Casos con cifras (son pruebas obligatorias)

| Caso | Resultado esperado |
|---|---|
| **A. Contado.** 10 × Q112.00 = Q1,120.00; costo Q700.00 | Caja 1,120.00; Ventas 1,000.00; IVA 120.00; Clientes 0.00; puente 0.00 |
| **B. Mixta** (`FCAM`). Q400.00 en efectivo, Q720.00 al crédito | Pendiente: Caja 400.00 + Clientes por facturar 720.00 contra puente 1,120.00. Certificada: Clientes **720.00**, puente 0.00. Complemento: un abono de Q720.00 |
| **C. Corte.** Se envía 14:00:05; sin respuesta 14:00:35 | Se consulta y aparece: **una** factura, dos intentos |
| **D. Devolver 3 de 10** con NIT | `NCRE` Q336.00: base 300.00, IVA 36.00. Inventario +210.00. Baja la deuda; si no hay, dinero o saldo a favor |
| **E. Nota de débito** Q56.00 | Base 50.00, IVA 6.00; inventario igual |
| **F. Redondeo.** Tres líneas de Q5.00 | IVA 0.535714 × 3 = 1.607142 → **Q1.61**; base Q13.39 |
| **G. CF** | Q2,499.99 pasa; Q2,500.00 pide NIT o CUI |
| **H. `FPEQ`** Q500.00 | Ventas 500.00, sin IVA, frase 3-1 |
| **I. Exenta.** Q112.00 gravada + Q200.00 exenta (4-9) | Total 312.00; base 300.00; IVA 12.00; sin escenario, no deja vender |
| **J. Cruza el mes.** Caso A, 31 de enero; emitida el 2 de febrero con fecha de ese día | Enero: Ventas 1,000.00 e IVA pendiente 120.00. Febrero: reversa y factura; puente 0.00 |
| **K. Devolver 1 de 3 a CF** (Q336.00) | En plazo: anula 336.00 y emite 224.00 (200.00 + 24.00). Vencido: inventario +70.00, Q112.00 por regularizar, libro sin cambio |
| **L. Cliente que retiene** 15 % del IVA en Q11,200.00 | IVA 1,200.00; retención 180.00; paga 11,020.00. Quedan Q180.00 en Clientes hasta la constancia |
| **M. Decimales.** 1.2345 × Q3.33 | Cobra 4.11 y la factura dice 4.11 |
| **N. Sustitución** del caso A | Un ingreso, un IVA, un cargo y una salida |

## 12. Pasos (un commit cada uno, con sus pruebas)

Los agentes corren `revisar:rapido` y `probar:cola` solo de lo tocado. Los permisos sin pantalla llevan `enPreparacion`.

### Tanda A: lo común, sin tocar Ventas

| Paso | Qué | Pruebas clave | Revisa |
|---|---|---|---|
| **A1** | `core/secretos`: mover el cifrador sin cambiar su comportamiento; `Secreto` que se imprime oculto; **recifrar todo lo registrado** y contar «faltan N»; ampliar `registro-seguro.ts` | El correo sigue igual; copiar a otra fila no abre | `seguridad` |
| **A2** | Clase `xml` en `core.archivos`: filtro previo, topes, descarga solo adjunta, depurador de huérfanos | DOCTYPE, UTF-16, 1 MB, huérfano borrado | `seguridad` |
| **A3** | `ClienteHttpSaliente` | Redirección interna, cuerpo sin fin, host ajeno, credencial en el error | `seguridad` |
| **A4** | Módulo, migración de las 4 tablas, permisos, privilegios, configuración, auditoría; datos del emisor, resoluciones y marca de práctica | Empresa A no ve B; checks; vigencias cruzadas | `seguridad` |
| **A5** | `empresas.localidades.codigo_postal` (`char(5)` nulo), con pantalla y Excel | Formato; lo existente queda igual | — |
| **A6** | Catálogo de la SAT y `faltaPorConfirmar` | Una vigencia por fecha; todo [PC] frena la operación | `contador-guatemala` |
| **A7** | Documento neutral, cálculo, resolución de frases, validación por campo | Casos F, G, H, I y M; nota al tercer mes | `contador-guatemala` |
| **A8** | Estructura y escritor: factura, notas, abonos y anulación | `<`, `&`, `]]>`, tildes, control; un archivo esperado por tipo | — |
| **A9** | Lector y comparador; instala `@xmldom/xmldom` | Repetidos, NIT ajeno, IVA distinto, ida y vuelta | `seguridad` |
| **A10** | Puerto, `CertificadorBase`, capacidades, simulador y **prueba de contrato** | 5xx, 429, HTML con 200, cuerpo cortado; una clase que traduce a otro formato | `seguridad` |
| **A11** | Conexiones: crear, credenciales, probar, activar con sus puertas, cerrar; freno al cambio de NIT | La credencial no sale en API, registros ni auditoría | `seguridad` |
| **A12** | Pantallas de conexión, emisor, resoluciones y práctica | Lógica pura; 360 px | — |

A1, A2, A3, A5 y A6 no dependen entre sí. Orden de lo demás: A1 → A4 → A11 → A12; A6 → A7 → A8 → A9 → A10; A11 espera también a A10.

#### FEL-A: hecho (28/12/2026)

A1 a A12 están programados en el servidor y en el cliente. Nada certifica de verdad: solo existe el simulador y todo
dato de la SAT sigue [PC].

**Decisiones al programar**

- El módulo se muestra como «Facturación electrónica»: «Factura electrónica (FEL)» ya es un encabezado del Libro, que
  esta tanda no toca, y la prueba de nombres de módulos lo impide.
- La marca de práctica lee las tablas del Libro de compras, del Libro de ventas y de Contabilidad (`usaTablasDe`), en
  vez de preguntar por el mediador. Ventas se suma en C1.
- El NIT se pregunta a todos los módulos instalados, también a los apagados: la conexión guardada sigue mandando.
- Activar una conexión de operación exige confirmados el núcleo y todos los tipos que emite el certificador. Las frases
  de cada empresa se revisan al encolar (tanda B).
- Cambiar una credencial borra el resultado de la prueba. El aviso es un correo a quienes tienen acceso total.
- Las resoluciones no se editan ni se borran: se cierran.
- El XML se escribe con un escritor propio; se lee con `@xmldom/xmldom` 0.9.12. El simulador pasa por la misma base y la
  misma clasificación que un certificador real, con un transporte en memoria.

**Pendientes**

- Revisiones de `seguridad` (A1 a A4, A9 a A11) y de `contador-guatemala` (A6 y A7).
- Probar las pantallas en el navegador a 360 px.
- Correr `npm install` al integrar (dependencia nueva).
- Mostrar «PRÁCTICA: SIN VALIDEZ FISCAL» en el PDF y en el nombre del archivo (tanda B).
- Impedir apagar el módulo con formas activas o solicitudes sin resolver (tandas B y C).
- Quitar `enPreparacion` de la configuración cuando tenga pantalla.
- Con la nota tardía, confirmar si la de débito lleva también la frase (hoy solo la de crédito).

### Tanda B: motor de envío

| Paso | Qué | Pruebas clave | Revisa |
|---|---|---|---|
| **B1** | Migración de `solicitudes`, `contenidos_de_solicitud`, `respuestas`, `intentos`; funciones, disparador, privilegios | Transiciones prohibidas; doble solicitud; prueba por conexión de operación | `seguridad` |
| **B2** | Contratos y órdenes `solicitar_emision`, `solicitar_anulacion`, `cancelar`, `estado`, con un dueño de prueba | Se deshace con la transacción del dueño; cancelar y enviar a la vez | — |
| **B3** | Enviar, clasificar, guardar, leer, certificar, consultar, entregar y PDF | **Matar el proceso en cada punto: siempre una factura** | `seguridad` |
| **B4** | Trabajador, contexto interno, cupos, corte e interruptor | Dos trabajadores; uno lento con turno vencido; una empresa no frena a otra | `seguridad` |
| **B5** | «Enviar factura de prueba» | Bloqueada si no separa ambientes por dirección; sin efectos | — |
| **B6** | Bandeja en la API: listar, reintentar, resolver, subir XML | Dos cajas; quien vendió no resuelve; `no_coincide` no se reenvía | `seguridad` |
| **B7** (hecho) | Pantalla «Facturas por certificar» y aviso general | Textos por estado | — |
| **B8** | Restauración: función, `restaurar.sh`, `INSTALACION.md` | Restaurar una copia y ver que **nada sale** | `seguridad` |

Orden: B1 → B2 → B3 → B4; luego B5, B6 → B7 y B8.

#### FEL-B: hecho (28/12/2026), sin B7

B1 a B6 y B8 están en el servidor, probados con el certificador simulado: cortes a mitad, respuesta perdida, rechazo,
lentitud, dos trabajadores a la vez, copia restaurada y cambio de NIT. Ventas no se toca: las órdenes las usa por ahora
un dueño de prueba. La pantalla (B7) queda pendiente.

**Decisiones al programar**

- `solicitudes` lleva además `reenvio_autorizado_por`: una persona dijo «no salió» de un certificador que no deja
  consultar ni devuelve el original.
- `detener_tras_restaurar()` no es `security definer`: la ejecuta solo el dueño de la base.
- El módulo dueño confirma la entrega con `acusarRecibo()`; sin eso se le vuelve a avisar, así que debe poder recibir
  dos veces lo mismo. Además, él manda el tope de consumidor final.
- La anulación toma la fecha de emisión y el receptor del XML certificado, no de lo que se pidió.
- Quien perdió su turno no escribe nada.
- El número de cada intento del historial lo pone la base (el que sigue); `solicitudes.intentos` solo rige las esperas.
- Un rechazo que llega tras un envío que pudo haber salido queda `incierta` con su código y, pasado el margen, se
  confirma con una consulta; «no existe» lo confirma sin reenviar. Sin consulta, pasa a `en_revision`
  (`sin_respuesta`). Un reenvío autorizado por una persona no se vuelve a confirmar.
  «Reintentar» adelanta la consulta, pero un «no existe» dentro del margen no confirma el rechazo: se vuelve a esperar.
- La bandeja solo muestra el motivo de una entrega fallida si es un error previsto; lo demás va al registro del servidor.
- No se cierra una conexión con solicitudes sin terminar. Guardar la credencial quita la detención por credencial.
- El simulador tiene direcciones de pruebas aparte, para poder probar «Enviar factura de prueba». La factura de prueba es
  de Q1.00 a consumidor final (`FACT` o `FPEQ`).
- Reanudar una conexión detenida (`POST …/conexiones/:id/reanudar`) usa el permiso `.activar`, pide motivo y queda en la
  auditoría. `restaurar.sh` llama a la función apenas carga la base.
- Los permisos de la bandeja van con `enPreparacion`: no se ofrecen al armar roles, aunque el acceso total ya los tiene.
- Fuera de producción, o sin `FEL_ENVIO_HABILITADO=true`, solo corre el simulador.

**Pendientes**

- B7: pantalla «Facturas por certificar», aviso general, y botones de factura de prueba y de reanudar.
- Revisiones de `seguridad` (B1, B3, B4, B6 y B8).
- Restaurar una copia de verdad con Docker: aquí se probó la función, no `restaurar.sh`.
- Resolver a mano una anulación en revisión (C9 y C10).
- El aviso al resolver lo propio en un negocio de una persona (hoy solo se exige el motivo).
- La factura de prueba usa una dirección de relleno y el establecimiento que se le diga: tomarlos del establecimiento.
- Impedir apagar el módulo con solicitudes sin resolver (C14).
- Quitar `enPreparacion` de la configuración y de los permisos cuando tengan pantalla.
- Correr `npm install` al integrar (`@xmldom/xmldom`, de FEL-A).

### Tanda C: Ventas, Libro, Contabilidad, notas y anulación

| Paso | Qué | Depende de |
|---|---|---|
| **C1** (hecho) | Ventas: `usaTablasDe`, llave de la forma, formas con certificador, escenario de exención en productos | B4 |
| **C2** (hecho) | Migración de `certificaciones_fel` y `ventas` | C1 |
| **C3** (hecho) | Venta pendiente: vender, entregar pedido, límite de crédito, CF por tipo, bloqueo de lo no facturable | C2 |
| **C4** (hecho) | Registrar al certificar; IVA del XML en el Libro; «falta registrarla» con mes declarado | C3 |
| **C5** (hecho) | Corregir, emitir con fecha de hoy y cancelar | C4 |
| **C6** (hecho) | Contabilidad: roles, puente y medios de pago (`contador-guatemala`) | C4 |
| **C7** (hecho) | Contabilidad y Libro: ajuste de fin de mes y pendientes al declarar (`contador-guatemala`) | C6 |
| **C8** (hecho) | Pantallas: mostrador, ficha, constancia de pago | C5 |
| **C9** (hecho) | `tramites_fel` y anulación, servidor (`seguridad`) | C4, C6 |
| **C10** (hecho) | Pantallas de anulación | C9 |
| **C11** (hecho) | Devolución con nota y los dos caminos de CF (`seguridad`, `contador-guatemala`) | C10 |
| **C12** (hecho) | `notas_de_venta`: débito y rebaja (`seguridad`, `contador-guatemala`) | C11 |
| **C13** (hecho) | Aceptación: cruce con la bandeja, lista de rechazadas y sustitución (`contador-guatemala`) | C9 |
| **C14** (hecho) | Cambio de certificador, volver al portal, impedimentos al apagar | C9 |
| **C15** (hecho) | Reportes: certificaciones y anulaciones por usuario, caja y tiempo desde la venta; aviso al dueño | C9 |
| **C16** (hecho; FEL-16-R) | `pruebas-qa`: recorrido con el simulador, y la empresa del portal **sin ningún cambio** | C15 |
| **C17** (hecho en parte; FEL-17) | Restos de C11 a C16 que se pueden cerrar con el simulador, según el dictamen y las decisiones del 31/12; lo que falta está en «FEL-C17» | C16 |
| **C18A** (hecho; FEL-18A) | La factura rechazada por la SAT de un mes anterior: mes del impuesto aparte de la emisión, sustituta sin sumar el IVA otra vez (también por fuera), anulación sin enviarla y cierre con motivo | C17 |
| **C18B** (hecho; FEL-18B) | La nota que la SAT rechaza después de certificada (deja de rebajar, partida por regularizar, decisión con motivo, emitir otra), segunda persona en la rebaja sin devolver, aviso al declarar y los bajos de C17 | C18A |
| **C18C** (hecho; FEL-18C) | Remates de C18A y C18B: avisos a quien decide, notas sin decidir al cerrar y apagar, conciliación con los montos de la SAT, llaves del cierre y las pruebas que faltaban | C18B |

Obligatorio en C: una venta certificada deja un ingreso, un IVA y una entrada de caja; las pruebas de «Venta con factura» pasan sin tocarlas; la autorización de un trámite no sirve en otra venta.

#### FEL-C1 y FEL-C2: hechos (29/12/2026), servidor

**C1.** Ventas declara `facturacion-fel` en `usaTablasDe`; la forma liga su conexión por una llave que exige el uso
`operacion` y la base no admite `RECI` con certificador (migración `cuentas-por-cobrar` 0052). El producto y la línea
llevan `escenario_de_exencion` (API y Excel; la columna solo aparece con Factura electrónica). Una empresa con ventas ya
no puede marcarse de práctica: lo responde Ventas por el mediador.

**C2.** `ventas` suma `clase_de_receptor`, `nombre_del_receptor` y `fecha_de_emision`; `certificaciones_fel`, el origen
`nota_de_venta`, `NDEB`, las notas con certificador, `captura` (la manual nace sin verificar y la verifica otra persona) y
el estado `rechazado` ante la SAT (migraciones `cuentas-por-cobrar` 0053 y 0054). Los índices que faltaban en
`solicitudes` van en `facturacion-fel` 0004.

**Decisiones al programar**

- Las formas con certificador tienen su propia ruta, `/api/cuentas-por-cobrar/formas-con-certificador` (listar, crear,
  activar o inactivar), con los permisos de las formas y 404 sin Factura electrónica o Libro de ventas. Las formas de
  control, sus listas y el mostrador no cambian.
- **Todavía no se puede vender con ellas** (la venta responde que la forma no existe) hasta C3.
- Nacen para todas las cajas y usuarios, sin numeración propia; su nombre sí puede decir «factura».

**Pendientes**

- **C3, C4 y C5 sin programar.**
- Editar y eliminar una forma con certificador, y sus cajas y usuarios (con la pantalla, C8).
- Impedir apagar Factura electrónica con formas activas con conexión (C14).
- El soporte sigue sin pasar la guardia de ruta en credenciales y bandeja, también en la empresa de práctica.
- Las tolerancias del IVA para certificadores que traducen se definen con la primera clase real (R3).
- Antes de unir la tanda C: lo que el representante puso dentro de ella (§14), con B7 antes de C8.

#### FEL-C3: hecho (29/12/2026), servidor

`POST /api/cuentas-por-cobrar/ventas/con-certificador` (permiso `ventas.crear`; 404 sin Factura electrónica o Libro de
ventas) vende con una forma con certificador. La venta queda `formal` y `por_certificar`, con su salida de inventario, sus
pagos y la solicitud de la factura en la misma transacción; **sin cargo ni recibo** (nacen al certificar, C4). Se publica
`venta_registrada` (y `venta_entregada` al entregar un pedido) con `pendienteDeCertificar`. La venta de control, la venta
con factura del portal y sus listas no cambian.

**Decisiones al programar**

- De contado a consumidor final va sin ficha; admite `nombreDelConsumidorFinal` (sin él, «Consumidor Final»). Con ficha, el
  receptor es su NIT, si no su CUI, y la razón social o el nombre. El crédito exige cliente.
- Variable `cuentas-por-cobrar.fel.nit_en_ventas_menores` (`sugerir` | `no_mostrar` | `obligar`; empresa e instalación).
  En el servidor solo `obligar` cambia algo; las otras dos son de la pantalla (C8).
- Antes de vender se revisa todo lo que haría imposible la factura: concepto de ingreso en cada línea, establecimiento,
  tope de consumidor final, identificación, cambiaria de contado o cobrada por completo (`cambiaria_sin_saldo`) y
  retención (`cobro_sobre_el_neto_de_retencion`). A quien retiene no se le toma un pedido de contado
  (`pedido_de_contado_con_retencion`): se toma mixto o al crédito.
- El pedido sin entregar se revisa igual pero no encola nada (`facturacion-fel.revisar_emision`); la solicitud nace al
  entregarlo, con la fecha de la entrega y el receptor guardado al tomar el pedido.
- El crédito pendiente de certificar ocupa el límite (sale de `por_facturar_al`).
- En un combo se facturan sus componentes; la unidad de medida es siempre `UND`; la dirección del receptor no se manda.
- `ventas.nombre_del_receptor` pasa a 255 (migración `cuentas-por-cobrar` 0058).
- Las ventas no crean movimiento de Bancos: no hay `movimientoId` que publicar en sus pagos.

**Pendientes**

- **Una venta pendiente no se puede anular, ni tampoco un pedido con certificador sin entregar** (responde «se anula desde
  su documento»): llega con C5. Mientras tanto su mercadería y su anticipo no se revierten. No usar en operación real
  antes de C5.
- C4: registrar al certificar (cargo, recibo y documento del Libro), con `for update` sobre la venta, `clienteId` opcional
  en `FacturaDeUnaVenta` para contado a consumidor final, `acusarRecibo` y el IVA del XML.
- Cobrar una venta a crédito pendiente como anticipo ligado a ella (C4 y C8): hoy no hay cargo que cobrar.
- Límite de días en ventas con fecha pasada y «emitir con la fecha de hoy» (C5).
- Avisos al declarar: la venta pendiente ya cuenta como entregada sin factura (C7), pero no se distinguen las inciertas ni
  las que están en revisión; las certificadas sin registrar existen desde C4.
- C8: pantallas (incluidos el nombre del consumidor final y la sugerencia de NIT) y el enlace de la bandeja a la venta.
- Quien vende debe ver el establecimiento de la forma; si no, la venta responde que no existe.

#### FEL-C4: hecho (29/12/2026), servidor

Cuando Factura electrónica resuelve la solicitud de una venta, Cuentas por cobrar la toma `for update` y, en la misma
transacción, registra: el documento del Libro (con el receptor de la venta y el IVA del XML), su cargo, la certificación
ligada a la solicitud, el anticipo aplicado y los recibos; marca la venta `certificado` (o `rechazado`), publica
`venta_certificada` y acusa recibo. Repetir el aviso no duplica nada.

**Decisiones al programar**

- El recibo lleva la fecha en que entró el dinero; su aplicación y `cobro_registrado.fechaContable`, la del DTE. Lo que
  pase de lo que el cargo debe (total menos retenciones) queda a favor del cliente.
- De contado sin ficha: documento sin cliente ni destino, con `cobradoEnLaVenta`, sin cargo ni recibo. Para eso se relajó
  el `check` `documentos_modulo_de_origen_valido` (migración `libro-de-ventas` 0012) y «sin aclarar» no cuenta lo que nació
  de una venta sin destino.
- La certificación del certificador exige su solicitud certificada, de la misma empresa, con la misma autorización y
  captura (columna `solicitud_id`, migraciones `cuentas-por-cobrar` 0059 y 0060). La capturada a mano nace
  `sin_verificar`; si queda `con_diferencias`, otra persona puede volver a pasarla a `verificado`.
- «Falta registrarla» con el mes declarado: la solicitud guarda el código del error y la bandeja ofrece `registrarEnSuMes`
  (`POST /api/facturacion-fel/solicitudes/:id/registrar-en-su-mes`, `{ motivo }`, permiso `solicitudes.resolver`; soporte
  solo en la empresa de práctica). Se registra en el mes de emisión, nunca en otro, con auditoría en la solicitud y en el
  documento (migración `facturacion-fel` 0006). Sin pedirlo se sigue reintentando y entra sola si reabren el mes.
- El operador del trabajador ve además todas las localidades, para anotar en el Libro la de la venta.

**Pendientes**

- Cobrar una venta a crédito pendiente como anticipo ligado a ella: no se hizo (C3 lo dejó como «C4 y C8»). Mientras tanto
  el abono se recibe como anticipo suelto y se aplica a mano.
- C8: botón «registrar en su mes» con su aviso de rectificar la declaración (el servidor responde 204).
- Una rechazada solo queda `rechazado`; corregirla, cancelarla o anular una certificada es C5 y C9.
- Falta una prueba de punta a punta con Contabilidad activa al certificar (C6 la cubre por unidad) y los demás casos de §11
  como ventas certificadas.
- Los avisos al declarar siguen sin distinguir las certificadas sin registrar.

#### FEL-C5: hecho (29/12/2026), servidor

`POST /api/cuentas-por-cobrar/ventas/:ventaId/corregir-factura` (`{ receptor?: { clase, identificacion?, nombre? },
conFechaDeHoy? }`, permiso `ventas.corregir-factura`) vuelve a pedir la factura de una venta sin certificar. La venta sin
certificar (pendiente o rechazada, y también el pedido sin entregar) se anula por `POST …/ventas/:ventaId/anular`, con
`ventas.anular` y su segunda persona. Sin Factura electrónica nada cambia.

**Decisiones al programar**

- Solo se corrige a nombre de quién sale (NIT, CUI o consumidor final, y el nombre); **una venta sin cliente solo se
  corrige a consumidor final**, porque el Libro no anota sin ficha un NIT ni un CUI. La ruta no admite cliente, líneas ni
  montos; la base no deja cambiar el receptor de una venta con factura o anulada (migración `cuentas-por-cobrar` 0062).
- La frase, el establecimiento y la afiliación se arreglan en su configuración y se llama a la misma ruta con `{}`.
- La solicitud nueva guarda en `reemplaza_a_id` la que sustituye. La rechazada queda con `atendida_en` (migración
  `facturacion-fel` 0007) y sale de «Necesitan que usted haga algo» al corregirla o al anular su venta.
- «Con la fecha de hoy» solo pasado `facturacion-fel.emision.dias_maximos` (5), y entonces es la única forma; vale para
  la rechazada y para la que aún no salió. Si el régimen de IVA cambió entre la entrega y hoy, no se recalcula: responde
  el error del régimen y lo decide el contador. Si cambia de mes, se avisa.
- Con una fecha de hace más de esos días tampoco se vende ni se entrega con certificador
  (`fuera_del_plazo_de_emision`); desde `dias_de_aviso` (3) la venta avisa.
- Anular exige que vuelva toda la mercadería (`cancelacion_exige_la_mercaderia`), no admite causa de la SAT y publica
  `venta_anulada` con `pendienteDeCertificar`. La solicitud que no ha salido se cancela en la misma transacción (orden
  `facturacion-fel.cerrar_del_documento`). Si ya salió, pudo salir, está certificada sin registrar o su rechazo no se
  ha anotado, responde `solicitud_en_curso`.
- Soporte no corrige (como no vende).

**Pendientes**

- El Libro de ventas no admite todavía NIT ni CUI sin ficha en una venta certificada: para corregir a NIT una venta sin
  cliente hay que anularla y registrarla con el cliente.
- Si un cliente empieza a retener después de tomado su pedido de contado, el pedido ya no se entrega
  (`cobro_sobre_el_neto_de_retencion`): se anula y se toma de nuevo mixto o al crédito.

- C8: botones de la ficha para corregir, emitir con la fecha de hoy y anular. La ventana de anulación no debe pedir causa
  ni ofrecer merma en una venta sin certificar (el servidor las rechaza).
- La dirección del receptor no se corrige porque no se manda (C3).
- Con Factura electrónica apagada, una venta pendiente no se puede anular ni corregir hasta encenderla (C14 impedirá
  apagarla).

#### FEL-C6 y C7: hechos (29/12/2026), servidor

Se programaron **antes que C3 a C5**, contra contratos de eventos: nadie los publica todavía desde Ventas y se probaron
publicando los eventos.

**C6.** Roles `ventas_por_certificar`, `clientes_por_facturar` y `tarjeta_por_liquidar` (solo con Factura electrónica;
migración `contabilidad` 0045). La venta entregada y pendiente asienta el dinero y lo que falta contra «Ventas por
certificar»; `venta_certificada` la deshace entera (en el mes de la entrega como si no hubiera existido, o reversada si
el mes está cerrado; en otro mes, con la fecha de la factura) y la anulación sin certificar la reversa. Un recibo que nace
al certificar lleva `fechaContable`; solo así la tarjeta tiene partida. La cuadratura informa lo que queda por facturar.

**C7.** Rol `iva_pendiente_de_documentar` (0046). `GET` y `POST /api/cuentas-por-cobrar/ventas-sin-factura[/confirmar]`
(permiso `ventas-sin-factura.confirmar`, con Factura electrónica, solo quien ve todas las cajas): el contador confirma en
lote, con el mes terminado, un asiento por venta y una sola vez (migraciones `cuentas-por-cobrar` 0055 y 0056). Si ya se
certificó o anuló, el ajuste y su reversa entran juntos. El IVA se calcula como en el XML (función común con
`calcularDocumento`). Al declarar el mes se avisan las ventas sin factura con su IVA exigible, las rechazadas y las
capturas sin confirmar; con alguna, declarar pide `motivo` y lo guarda. Sin formas con certificador no cambia nada.

**Decisiones al programar**

- Un solo permiso para ver y confirmar: un `.ver` no puede depender de un módulo.
- En un combo se toman sus componentes, que son los que llevan clase fiscal y concepto.
- IVA exigible de un servicio: solo el de lo pagado **en la venta**; sin pago, «todavía no exigible».
- «Clientes por facturar» de la cuadratura sale de una función de toda la empresa (`por_facturar_al`, migración 0057) y
  no resta el anticipo del pedido, igual que la partida pendiente: el anticipo sigue en Anticipos de clientes.
- Confirmar el ajuste toma primero las ventas del mes (`for update`, en orden de id), el mismo candado que anular.

**Pendientes**

- C3 y C4 deben publicar: `venta_registrada` y `venta_entregada` con `pendienteDeCertificar` y el `movimientoId` de los
  pagos con nota; `venta_certificada`; `venta_anulada` con la marca; `cobro_registrado.fechaContable` (y el saldo a favor
  aplicado con la fecha de la factura); y `documento_registrado.cobradoEnLaVenta` en el CF sin ficha (lo valida el
  contador). **C4 debe tomar el candado de la venta (`for update`) antes de certificarla**, para no cruzarse con el
  ajuste de fin de mes.
- C8: pantalla del ajuste y **campo de motivo al declarar** (hoy solo por la API).
- Los cobros posteriores a la venta no cuentan para la exigibilidad del IVA de un servicio.
- Cuentas sugeridas de los cuatro roles (contador).
- Cheque rechazado y devolución parcial de una venta aún pendiente; ventas pendientes anteriores al inicio de la
  contabilidad (la apertura no trae `clientes_por_facturar`).
- Inciertas, en revisión, certificadas sin registrar (C3) y anulaciones en trámite (C9) en los avisos al declarar.

#### FEL-B7: hecho (29/12/2026). C8 sin hacer

La tarea «FEL-C3» pedía B7 y C8. **Se hizo B7. C8 no se programó:** depende de C3, C4 y C5 (vender con certificador,
registrar al certificar y corregir), que no están: la venta con una forma con certificador todavía responde que la forma
no existe, así que no hay «Certificando…», ficha ni constancia que mostrar. No se tocó Ventas: el mostrador es el de antes.

**B7.** «Facturas por certificar» (`/facturacion-fel/por-certificar`, operación), aviso general sobre cualquier pantalla,
«Enviar factura de prueba» y «Reanudar» en «Mi certificador». Visto en el navegador con el simulador a 390 px, claro y
oscuro. Una empresa sin el módulo no ve menú ni aviso y no pide nada de Factura electrónica; con el módulo y sin
conexión, la bandeja sale vacía y sin aviso.

**Decisiones al programar**

- El servidor manda en cada fila lo que se puede hacer (`puede`: reintentar, desde cuándo «no salió», subir XML y quién
  resuelve); la pantalla no repite las reglas. También `proximoIntentoEn`, `aceptacion` y `autoaprobada`.
- `solicitudes.autoaprobada` (migración 0005): la resolvió quien la facturó porque nadie más podía.
- La consulta que responde «no existe» queda en el historial. Un rechazo por confirmar se lee «El certificador la
  rechazó; lo estamos confirmando».
- Un botón por fila: «Resolver», «Volver a intentar ya» o «Ver qué pasó». Grupos: necesitan que usted haga algo, la SAT
  las rechazó, se resuelven solas y, plegadas, ya terminadas. Las de prueba se marcan y nunca piden corrección.
- El aviso lo ve quien tiene `solicitudes.ver`: por una conexión de operación activa detenida (la de pruebas no), por
  algo sin certificar más de `facturacion-fel.avisos.minutos_pendiente` (30) o, con texto propio, porque algo quedó en
  revisión. Se pregunta al entrar, al cambiar de pantalla y cada minuto.
- La bandeja trae completo lo sin terminar (lo más viejo primero); solo las terminadas se cortan en 200, y la pantalla
  lo dice.
- Con la conexión detenida, lo pendiente y lo incierto pasan a «Necesitan que usted haga algo», sin «Volver a intentar
  ya» ni próximo intento.
- Los módulos pueden aportar avisos generales (`avisosGenerales` en el `modulo.ts` del cliente); con el módulo apagado o
  sin permiso no se montan.
- El simulador solo se ofrece a la empresa de práctica; a las demás, hoy, la lista de certificadores sale vacía y lo dice.
- Se publicaron los permisos de la bandeja y `avisos.minutos_pendiente`. Ninguna migración los reparte.

**Pendientes**

- C3, C4 y C5, y después C8 (mostrador, ficha con su bloque «Factura», constancia de pago y lo que el cajero le dice al
  cliente si la factura no sale), junto con editar formas con certificador y sus cajas, la pantalla del ajuste de fin de
  mes y el campo de motivo al declarar.
- La bandeja no enlaza todavía con la venta ni muestra «Documento de otra caja» (llega con C3 y C8).
- «PRÁCTICA: SIN VALIDEZ FISCAL» está en pantalla; falta en el PDF y en el nombre del archivo (C8).
- El cajero sin `solicitudes.ver` no ve el aviso general: decidir en C8 si el mostrador se lo dice.
- La factura de prueba pide el código de establecimiento (1 por omisión) y sigue con dirección de relleno.
- Revisión de `seguridad` de B6 y B7.

#### FEL-C8: hecho (29/12/2026), pantallas

Mostrador («Certificando…», «Factura lista» con Ver, Imprimir y Compartir, qué decirle al cliente si no sale y
constancia de pago), bloque «Factura» de la ficha con corregir, emitir con la fecha de hoy y anular, editar y eliminar
formas con certificador con sus cajas y usuarios, «Ventas sin factura»
(`/ventas-y-cobros/ventas-sin-factura`), motivo al declarar, enlace de la bandeja a la venta, «Registrar en su mes», base
legal de la exención en productos, y PDF y nombre de archivo de práctica marcados. No hubo migraciones.

**Decisiones al programar**

- Vender no espera al certificador: la venta se registra y «Nueva venta» está disponible mientras se certifica. La
  pantalla pregunta cada 2 segundos hasta 20 y después ofrece «Revisar otra vez».
- El cajero sin `solicitudes.ver` no recibe el aviso general: lo de su venta se lo dice el mostrador.
- La constancia solo se ofrece si hubo pago y no hay factura; dice «NO ES FACTURA» y «Ref. interna»
  (`cuentas-por-cobrar.fel.constancia_de_pago`, `ofrecer` por omisión).
- Se recuerda la forma que eligió el cajero, solo en empresas con formas con certificador. La cambiaria no se propone
  sola, porque no sirve de contado.
- El tipo de documento de una forma no se cambia; se elimina solo si no tiene ventas. Las formas con certificador no
  tienen «primera» por caja ni piden motivo de control.
- Una venta sin certificar se anula solo con la mercadería de vuelta (o que nunca salió): no se ofrece merma ni salida
  especial. Una certificada no ofrece devolver ni anular todavía.
- La lista de bases de exención la da `facturacion-fel` por el mediador, sin el escenario de exportación.

**Visto en el navegador** (simulador, 390 px y computadora, claro y oscuro): mostrador, constancia, ficha pendiente y
certificada, anular, formas, ventas sin factura con su confirmación, declarar con motivo, producto exento y la bandeja
(también lo de B7). Una empresa sin Factura electrónica ve el mostrador, las formas y las ventas como antes; la del
portal queda cubierta por las pruebas de API.

**Pendientes**

- No se vieron en el navegador (sí tienen pruebas de lógica o de API): la corrección de una rechazada, «Registrar en su
  mes», y Compartir e Imprimir en un teléfono real. Falta repasar a 360 px (§14).
- «Imprimir» la factura carga el PDF del mismo servidor (`…/factura-electronica/pdf?para=imprimir`, `inline`), no un
  `blob:`, que la política de contenido bloquea; comprobado en Edge sin ventana con las cabeceras de la app.
- Cobrar una venta a crédito pendiente como anticipo ligado a ella: sigue sin hacerse (no hay servidor desde C4).
- Devoluciones, notas y anulación de una certificada: C9 a C13.

#### FEL-C9 (FEL-9): hecho (29/12/2026), servidor

Una venta certificada se anula por la misma puerta (`POST …/ventas/:id/anular`, permiso `ventas.anular`, autorización de
segunda persona): no se mueve nada, queda un trámite en `tramites_fel` y se pide la anulación al certificador. Cuando la
SAT confirma se ejecuta lo autorizado (libro, IVA, cargo, recibos, dinero, mercadería y los eventos que Contabilidad ya
espera). Si la rechaza, no cambia nada y se puede volver a pedir. Migraciones `cuentas-por-cobrar` 0065 y 0066. Antes, en
un commit aparte, se cubrió la venta con certificador de lo hecho al momento y lo pendiente de C3 a C5.

**Decisiones al programar**

- Al pedir se **ensaya** la anulación entera y se deshace (punto de guardado): lo que no se podría hacer al confirmar se
  dice antes de pedirla.
- La causa puede no enviarse o ser `fel_anulada_en_la_sat`; la autorización se pide con lo mismo que se envía al anular.
  `error_de_captura` y la fecha escrita se rechazan, y la base no deja descartar una certificación del certificador.
- Si al confirmar el turno, los pagos o la mercadería ya no son los autorizados, la factura queda anulada (libro, IVA y
  cargo; lo cobrado, a favor del cliente) y el trámite `por_completar`: se termina con otra llamada a anular y otra
  autorización.
- Con un trámite vivo la base no deja insertar cobros, aplicaciones, retenciones aplicadas ni devoluciones de la venta
  (error `anulacion_en_tramite`, 409). Una solicitud cancelada sin salir cierra el trámite al volver a pedir.
- Sin respuesta del certificador, «Sí se anuló» es `POST /api/facturacion-fel/solicitudes/:id/confirmar-anulacion` con la
  constancia (PDF o foto) y el permiso de resolver: otra persona, o la misma con motivo si no hay nadie más. Soporte, no.
- Volver a pedir una anulación rechazada la saca de lo que la bandeja pide atender.
- El libro y la venta toman como fecha de anulación el día en que se confirma.
- Días para anular a consumidor final: `cuentas-por-cobrar.fel.dias_para_anular_consumidor_final`, solo instalación, 1
  por omisión. Los demás, hasta el vencimiento de la declaración del IVA del mes.
- Antes de declarar se avisan las anulaciones pedidas que no terminan (`anulaciones_en_tramite`), y declarar pide motivo.
- Sin factura electrónica o con factura del portal nada cambia: sus pruebas pasan sin tocarlas.

**Pendientes**

- C10: el botón en la ficha (`acciones.anular` sigue en falso para la certificada), terminar lo `por_completar`, subir la
  constancia desde la bandeja y una ruta para bajarla (se guarda como archivo de la solicitud de anulación).
- Revisión de `seguridad` de este paso; el contador confirma los días a consumidor final y la fecha contable cuando la
  SAT confirma otro día.
- Sin prueba de API del plazo vencido (está en el dominio) ni de punta a punta con Contabilidad activa al anular una
  certificada.
- Anular un cobro aplicado al cargo mientras la anulación está pedida no se bloquea (solo las altas).
- Con Factura electrónica apagada no se puede anular una certificada (C14).

#### FEL-C10 (FEL-10): hecho (29/12/2026), pantallas

La venta certificada se anula desde su ficha («Anular» → «Pedir la anulación»), la ficha dice en qué va (pedida, no se
hizo, anulada en la SAT por terminar, anulada) y se termina lo que quedó. En «Facturas por certificar», la anulación sin
respuesta se confirma con la constancia («Sí se anuló») o se vuelve a pedir, y la constancia se puede bajar. Sin
migraciones.

Servidor, lo justo para no adivinar reglas en la pantalla: `acciones.anular` vale también para la certificada vigente
sin anulación en espera y para la `por_completar`; `GET …/ventas/:id/anulacion` suma `certificada` (`razonParaNo` y
`avisos`: plazo, notas, devoluciones, mes declarado, retenciones); `puede.confirmarAnulacion` y `puede.verConstancia` en
la bandeja; y `GET /api/facturacion-fel/solicitudes/:id/constancia`, con el permiso de resolver (puede traer cliente y
monto, que la bandeja no enseña) y cerrada a soporte salvo en la práctica.

**Decisiones de interfaz**

- El botón dice «Pedir la anulación» y la ventana avisa que nada cambia hasta que la SAT confirme. Al pedirla se avisa
  «Anulación pedida», no «Venta anulada».
- No se pregunta la causa; el motivo admite 255 letras. Fuera de plazo la ventana dice por qué y no muestra campos.
- Al terminar no se vuelve a escribir el motivo (queda el de la anulación pedida); sí la mercadería y la autorización.
- Con la anulación pedida la ficha pregunta cada 3 segundos, 10 veces, y deja «Actualizar».
- Sin factura electrónica o con factura del portal las ventanas y las fichas son las de antes.

**Visto en el navegador** (simulador, 390 px, claro y oscuro): pedir y ver la confirmación llegar, terminar lo por
completar, confirmar con constancia y bajarla, «Corregir y emitir con la fecha de hoy» de punta a punta, y una empresa
sin factura electrónica (venta de control y factura transcrita, con sus ventanas de anular).

**Pendientes**

- Lo `por_completar` solo se ve al abrir la venta: ni la lista de ventas ni la bandeja lo juntan.
- Una anulación cuya solicitud se canceló sin salir no vuelve a ofrecer el botón (el servidor sí la admitiría).
- No se vieron en el navegador el plazo vencido ni la anulación que la SAT no acepta (tienen pruebas de lógica o de API).
  Falta repasar a 360 px y en un teléfono real.
- Revisión de `seguridad` de la ruta de la constancia y del paso C9.

#### FEL-C11 (FEL-11): hecho (29/12/2026), servidor y pantallas

Devolver de una venta certificada tiene tres caminos, que decide el servidor:

| Camino | Cuándo | Qué pasa |
|---|---|---|
| Nota del certificador (`NCRE`, o `NABN` si la factura es de pequeño contribuyente) | La venta tiene ficha de cliente y la factura es a NIT o CUI (o la instalación admite notas a CF) | Se pide la nota y **nada se mueve** hasta que se certifica; entonces se hace exactamente lo autorizado |
| Anular y facturar de nuevo | Sin nota posible y la factura todavía se puede anular | La pantalla lo explica y lleva a «Anular la venta» |
| Anulación extemporánea | Sin nota posible y vencido el plazo | Vuelve la mercadería y se arregla el dinero; libro e IVA no cambian (`por_regularizar`) |

- Si al certificarse la nota lo autorizado ya no se puede hacer igual (turno cerrado, por ejemplo), la nota queda en el
  libro y la devolución `por_completar`: se termina con las mismas líneas y otra persona. Rechazada, no cambia nada.
- Fuera de plazo el dinero exige `cuentas-por-cobrar.ventas.devolver-dinero-fuera-de-plazo`, motivo y otra persona; sin
  cliente, el saldo a favor pide escoger una ficha.
- Ajuste `cuentas-por-cobrar.fel.notas_a_consumidor_final` (instalación, apagado).
- Contabilidad: rol nuevo «Devoluciones por regularizar», sin cuenta sugerida.
- Migraciones: `cuentas-por-cobrar` 0069, 0070 y 0071, `contabilidad` 0048.
- Correcciones de la revisión (29/12/2026):
  - El máximo por devolver de una devolución por completar lo calcula el servidor sin contar la nota ya anotada.
  - El libro anota la nota con el receptor del DTE; el aviso del plazo y el de la nota de abono se ven antes de pedirla.
  - El saldo de una devolución por regularizar solo sale como dinero con el permiso fuera de plazo y otra persona.
  - El saldo de una nota por completar no se devuelve ni se aplica (`AR013`).
  - El saldo fuera de plazo nunca queda a nombre de una ficha genérica («Consumidor final», «CF»).
- La nota escrita a mano no se admite en la venta certificada. Venta de control y factura del portal: sin cambios.

**Decisiones de interfaz**

- La misma pantalla de devolver: arriba dice qué va a pasar; con nota no se pide ningún dato del documento y el botón
  dice «Pedir la nota de crédito». Lo que no tiene formulario (nota pedida, hay que anular) se explica con su enlace.
- Por completar, las líneas vienen escritas y bloqueadas y el botón dice «Terminar la devolución».
- La ficha de la venta dice en qué va la nota, pregunta sola un rato, y lista las notas emitidas con PDF y XML.
- Una devolución con nota del certificador no ofrece «Anular»; la por regularizar va marcada en la lista.

**Pendientes**

- `abogado` y contador no han confirmado la respuesta 2 del representante (CF fuera de plazo).
- La venta a NIT o CUI **sin ficha de cliente** se trata como CF: el Libro de ventas no anota una nota sin cliente.
- Anular en la SAT una nota ya emitida no está: esa devolución, y por tanto su venta, no se pueden anular.
- Al anular y facturar de nuevo, la venta nueva no viene llena con lo que el cliente se lleva.
- Buscar la ficha para el saldo pide además `cuentas-por-cobrar.ventas.crear`.
- Quien no tiene acceso a la bodega de la venta no puede devolver (igual que antes).
- El saldo de una devolución por regularizar es de control: a una compra facturada solo se aplica con un cruce.
- Con `notas_a_consumidor_final` encendido, el saldo de una nota a una ficha genérica todavía queda en ella.
- El contador no ha dado cuenta sugerida para «Devoluciones por regularizar».
- Las pantallas no se han visto en el navegador ni en un teléfono; falta la revisión de `seguridad`.

> **Respuesta del representante del usuario (2026-12-29): saldo de una devolución fuera de plazo.** El dueño puede cambiarla.
>
> 1. **Sacarlo en dinero:** lo autoriza otra persona, o el dueño solo, con las condiciones de CXC-DG §8 (nombrado por soporte, su contraseña otra vez, fecha de hoy, marca en el reporte) y además el permiso fuera de plazo y motivo. Un empleado, aunque sea el único usuario, necesita a otra persona. Si Bancos exige aprobación, rige la suya. Se apoya en la respuesta del dueño del 2026-12-23 («si es el dueño puede hacerlo sin problema») y aclara la respuesta 2 del 2026-12-28. El resumen para quien autoriza dice que el dinero viene de una devolución fuera de plazo.
> 2. **Ficha del saldo a favor:** NIT o DPI no es obligatorio; se avisa si falta. Ajuste por empresa `cuentas-por-cobrar.devoluciones.identificacion_del_saldo`: `avisar` (predeterminado) o `exigir`. Una ficha genérica («CF», «C.F.», «Consumidor final…», «Clientes varios», «Cliente de mostrador») nunca guarda saldo, en ningún camino; con nota del certificador se revisa antes de pedirla.
> 3. **Aplicarlo a otra compra y devolverla:** aplicar sigue libre. Al devolver, lo pagado con dinero real sigue las reglas comunes y se cuenta primero; lo pagado con ese saldo vuelve como saldo a favor con la misma marca, y solo sale en dinero con lo del punto 1. Igual al anular esa compra. No cambia lo ya registrado. Obligatorio antes de la primera empresa que certifique facturas; no frena la unión de C11 y C12.
>
> Sigue pendiente que `abogado` y contador confirmen la respuesta 2 del 2026-12-28.

**Restos cerrados antes de C13 (29/12/2026):** el punto 1 (la excepción del dueño se queda; el mensaje y el resumen que
lee quien autoriza ya lo dicen), más nombres de ficha genérica («C.F.», «Consumidores finales», «Cliente de mostrador»,
«Clientes varios»), prueba de API del aviso de plazo y del camino completo con otra persona. Los puntos 2 y 3 se programaron con C13 (31/12/2026).

#### FEL-C12 (FEL-12): hecho (29/12/2026), servidor y pantallas

En la ficha de la venta certificada se pide una **nota de débito** (cobrar de más) o una **rebaja sin devolver** (nota de
crédito, o de abono si la factura es de pequeño contribuyente), con concepto de ingreso, monto con IVA y motivo. No toca
inventario y **nada se mueve hasta que se certifica**; entonces se anota en el Libro de ventas y la cartera (cargo o
abono) con los mismos eventos de C6. Rechazada, no cambia nada.

- Tabla `cuentas_por_cobrar.notas_de_venta` (en lugar de `cargo_id` lleva `documento_id`, que sirve para cargo y abono).
  Migraciones: `cuentas-por-cobrar` 0072 a 0075.
- Permiso `cuentas-por-cobrar.notas-de-venta.crear` (requiere Factura electrónica); se ve con `ventas.ver`. No hay `.ver`
  propio porque un permiso de ver no puede depender de un módulo. Ningún rol lo recibe por migración.
- Solo ventas certificadas, entregadas y vigentes, con ficha de cliente y factura a NIT o CUI (a CF solo si la
  instalación admite notas a CF). Antes de pedirla se ensaya en el Libro (tope, concepto, período).
- Una nota en trámite por venta. Mientras tanto no se anula ni se devuelve (`AR014`) ni se documenta o condona ese
  interés; con una anulación o devolución en trámite no se piden notas.
- Clase fiscal: la de las líneas facturadas (sin el combo) si todas coinciden; si no (gravado y exento, o dos
  escenarios), la persona elige la línea que corrige y la nota hereda la suya. Nunca se supone «gravada».
- **Tope de la rebaja:** con nota de crédito o de abono, las rebajas y devoluciones más la nueva no pasan de la factura
  más sus notas de débito (el Libro no limita la de abono). La devolución se ensaya en el Libro antes de pedir su nota.
- Pedirla es idempotente (`claveDeIdempotencia`, una por cada vez que se abre la ventana).
- El interés en trámite lo ve también quien no tiene la caja (función `cargos_con_interes_en_nota`) y el cargo se toma
  antes de calcularlo.
- **Interés por mora:** solo en nota de débito, dentro de los dos meses de la factura, régimen que la admita, hasta lo
  pendiente y con `intereses.documentar`. Al certificarse queda ligado (`documentado`) con el cálculo de cuando se pidió.
- Venta de control y factura del portal: sin cambios (la ruta responde 404 y la ficha no muestra nada).

**Decisiones de interfaz**

- Una tarjeta «Notas de débito y rebajas» en la ficha, con estado, PDF y XML; pregunta sola un rato mientras espera.
- Una sola ventana: qué necesita, monto, concepto (el de la venta ya elegido) y motivo. «Revisar la nota» muestra
  el total, el IVA, el efecto y los avisos antes de pedirla.
- El interés es un interruptor que solo sale si hay pendiente cobrable y llena monto y motivo.

**Pendientes**

- Falta la revisión de `seguridad` y del contador. Preguntas: la rebaja no pide segunda persona (el diseño solo exige
  motivo y permiso); clase fiscal del interés sobre una venta exenta; cuenta de «Intereses por mora» (VCJ-12).
- Una nota emitida no se anula en la SAT: la venta que la tiene no se puede anular.
- Venta a NIT o CUI sin ficha de cliente: no admite notas.
- Las notas en trámite no salen en los avisos de antes de declarar.
- Cerrados antes de C13: la rebaja no pasa de lo que queda de las líneas del tratamiento que corrige, la nota de débito
  mayor que la factura se avisa al revisarla y la partida de las notas tiene prueba con Contabilidad encendida.
- Las pantallas no se han visto en el navegador ni en un teléfono.

#### FEL-C13 (FEL-13): hecho (31/12/2026), servidor y pantallas

- **Aceptación:** «Cruzar con la SAT» compara por autorización lo certificado con la bandeja de la SAT; también se anota a
  mano (`facturacion-fel.solicitudes.resolver`). Sin acuse ni cruce no se dice «aceptada».
- **Rechazada:** lista que no se apaga; no se anula, no se devuelve, no lleva notas ni deja bajar su PDF (el XML sí).
  «Emitir la factura que la sustituye» pide otra con los mismos datos; al certificarse cambia la numeración del
  documento del Libro y la certificación de la venta, sin segundo ingreso, cargo, recibo ni salida.
- La sustituta lleva la fecha de la rechazada mientras esté en plazo; si no, la de hoy del mismo mes.
- En la bandeja de la SAT la fila de la rechazada queda descartada («Rechazada por la SAT, sustituida por…») y no se
  restaura; la de la sustituta se enlaza. El cargo de la cartera toma la serie y el número nuevos; su fecha no cambia.
- La sustituta sale también por una conexión `solo_consulta` (después de volver al portal).
- **Saldo de una devolución fuera de plazo** (respuesta del 2026-12-29, puntos 2 y 3): lo pagado con ese saldo vuelve con
  la misma marca al devolver o anular, contando primero el dinero real; en abonos mixtos la marca se calcula del lado
  prudente. Ajuste `cuentas-por-cobrar.devoluciones.identificacion_del_saldo` (`avisar` o `exigir`) y una ficha genérica
  no guarda saldo. Migraciones `cuentas-por-cobrar` 0076 a 0079.
- El punto 2 se aplicó solo a las ventas certificadas y a la rebaja: la empresa del portal no nota cambios.

**Pendientes**

- Una nota que la SAT rechaza no tiene sustitución ni cambia su certificación.
- La sustitución de una factura de otro mes queda bloqueada (contador); mientras tanto impide apagar los módulos.
- Si la rechazada no estaba en la bandeja al sustituirla y un archivo posterior la trae vigente, entra como pendiente.
- La anulación que queda «por completar» no pasa por la revisión de la ficha del saldo.
- Falta que `abogado` y contador confirmen la respuesta 2 del 2026-12-28.

#### FEL-C14 (FEL-14): hecho (31/12/2026), servidor y pantallas

- **Cambiar de certificador** (desde la conexión con la que se vende): todas las formas pasan juntas a otra conexión de
  operación ya activa; lo nunca enviado sale por la nueva, lo incierto se resuelve en la anterior y esta queda
  `solo_consulta`, por donde salen sus notas y anulaciones. No deja si la nueva no emite un tipo que se vende.
- **Volver al portal:** se inactivan las formas y se sigue con «Venta con factura».
- **Al apagar:** Factura electrónica, Ventas y cobros y el Libro de ventas no se apagan con facturas sin terminar de
  certificar, con facturas rechazadas por la SAT sin sustituir, con pedidos con certificador sin entregar ni con ventas
  que rechazó el certificador; Factura electrónica tampoco con formas activas que certifican. Apagada, la ficha de una
  certificada solo ofrece bajar su XML.
- Volver al portal no se permite con pedidos con certificador sin entregar.
- Permiso `facturacion-fel.conexiones.activar`. Migraciones `facturacion-fel` 0008 y 0009 y
  `cuentas-por-cobrar` 0080 y 0081.
- La ventana dice antes de confirmar qué formas cambian, cuántas facturas pasan y que no conviene cancelar el contrato
  anterior hasta que venza el plazo de anular.

**Pendientes**

- Con Ventas y cobros apagado las acciones no se ofrecen; por la ruta, las formas no se moverían.
- Falta la revisión de `seguridad` y del contador; las pantallas no se han visto en el navegador ni en un teléfono.

#### FEL-C15 (FEL-15): hecho (31/12/2026), servidor y pantallas

- **Reporte «Facturas certificadas y anuladas»** (Reportes de ventas y caja): por período, caja y usuario; tres partes:
  resumen por usuario y caja (facturas que pidió, anulaciones que pidió, cuántas de días anteriores y cuánto tardó en
  promedio), anulaciones (quién vendió, quién pidió, quién autorizó, tiempo desde la venta, estado, motivo y total) y
  certificaciones, sin clientes ni montos (FEL-P4). Se imprime y se exporta. Sirve a FEL-P4 y a la medida 9 de `seguridad`.
- Entran las anulaciones pedidas al certificador, también las que la SAT no aceptó, y lo anulado antes de certificarse.
  Las anulaciones extemporáneas son devoluciones y siguen en «Devoluciones por regularizar».
- **Aviso al dueño** al pedir anular una venta de un día anterior: correo a los usuarios activos con acceso total, menos a quien la
  pidió, y aviso dentro de la aplicación (7 días, con «Entendido») para quien tiene acceso total. El correo que no sale
  no impide anular.
- Sin Factura electrónica no hay reporte, aviso ni correo (404). No depende de las funciones de Ventas: no se apaga.
- Permisos: los de reportes de ventas (`reportes-de-ventas.ver` y `.exportar`); ninguno nuevo. Sin migraciones.
- La fecha de certificación del simulador es inventada: para esas se usa la del registro.

**Pendientes**

- No se vio en el navegador ni en un teléfono; falta la revisión de `seguridad`.
- «Entendido» se recuerda en cada aparato, no en la cuenta.
- El representante no ha confirmado a quién se le avisa: hoy, los usuarios activos con acceso total de la cuenta, entren o
  no en la empresa, como al cambiar la credencial.
- Sin correo configurado o sin dirección del dueño solo queda el aviso dentro de la aplicación.
- Con Factura electrónica apagada el reporte no se ofrece, aunque haya historia certificada.

#### FEL-C16 y FEL-16-R: hechos (31/12/2026)

El recorrido con el simulador no halló errores de dinero ni de permisos. Se corrigieron los dos hallazgos medios y los
bajos cortos; el detalle está en `QA-FEL.md`.

**Decisiones**

- La ficha pregunta sola mientras la factura se certifica.
- La anulación rechazada solo informa: pasa a «Ya terminadas». La emisión rechazada sale de «Necesitan que usted haga
  algo» al corregirla o anular su venta.
- Con mercadería devuelta no se ofrece anular, como en las demás ventas.
- La columna «Venta» del reporte muestra el número de la venta.
- Sin certificador no cambia ninguna regla. Lo único que también se ve sin factura electrónica: las cifras de ventas de
  la rectificación del período tienen nombre en vez de su clave, y ya no salen dos puntos seguidos al final de la frase
  del saldo a favor.

**Pendientes**

- Elegir desde la aplicación la próxima respuesta del simulador (§5).
- Confirmar con `representante-del-usuario` lo de la anulación rechazada.
- Ver en el navegador las correcciones, y lo que quedó sin probar (`QA-FEL.md`).

#### FEL-C17 (FEL-17): hecho en parte (31/12/2026)

> **Respuesta del representante del usuario (2026-12-31): restos de C11 a C16.** El dueño puede cambiarla. Lo configurable es valor predeterminado.
>
> 1. **Correo de anulación:** a todos los usuarios activos con acceso total de la cuenta, entren o no a la empresa, menos a quien la pidió. Ajuste de cuenta, auditado, `cuentas-por-cobrar.fel.aviso_de_anulacion_a`: `toda_la_cuenta` o `solo_la_empresa` (si no queda nadie, va a todos).
> 2. **Descartar:** el aviso de días anteriores, «Entendido» de cada quien, por aparato. La anulación rechazada vuelve a pedir atención hasta «Entendido» (`ventas.anular`, sin motivo) o hasta pedirla otra vez; cambia lo de C16. La nota rechazada por el certificador, «No la voy a repetir», con motivo, por quien puede pedirla, sin segunda persona; nunca `incierta` ni `en_revision`; en devoluciones pregunta si la mercadería ya está en la bodega. La factura rechazada no se descarta. Anular la venta cierra también las rechazadas de `notas_de_venta`. Soporte no descarta.
> 3. **Cierre con motivo de una factura rechazada:** permiso propio, motivo, constancia y otra persona, o el dueño con las condiciones de CXC-DG §8. El IVA no se quita y la venta queda «sin factura válida».
> 4. **Interés sobre lo exento:** por empresa, auditado, `heredar` (predeterminado) o `gravar`, con aviso de confirmarlo con el contador. En venta mixta se reparte en proporción; mientras no salgan dos líneas, todo gravado.
> 5. **Rebaja sin devolver:** pide otra persona desde `cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion` (por empresa, auditado, 0 = siempre), sumando las de la venta y con las excepciones de la devolución. La nota de débito no.
> 6. **Nota rechazada por la SAT sin sustituir:** la persona decide con motivo; dejar sin efecto una nota de débito sigue el umbral del punto 5. En un mes declarado solo se propone. Las notas en trámite y las rechazadas sin decidir se avisan al declarar, que pide motivo y no se bloquea.
> 7. **Conexiones:** lo que el certificador rechazó se corrige también por la conexión `solo_consulta` por la que ya se envió. Cerrar una conexión cuenta las facturas rechazadas sin resolver, salvo que otra activa pueda sustituirlas; las notas solo avisan.
> 8. **Bandeja de la SAT:** la rechazada ya sustituida que llegue después entra descartada como «Sustituida». La anulación por completar revisa la ficha del saldo y deja escoger otra.
> 9. **Simulador:** se elige la próxima respuesta desde la aplicación, solo en la empresa de práctica, con `facturacion-fel.conexiones.probar`.
> 10. **Después, sin frenar:** ofrecer la ficha con el NIT o CUI de la factura al pedir una nota, y llenar la venta nueva al anular y facturar otra vez.
>
> Los puntos 1 a 9 son obligatorios antes del primer cliente que certifique de verdad. No cambian lo ya registrado ni a las empresas sin certificador.

**Hecho** (sin migraciones, sin permisos nuevos)

- Puntos 1, 2 y 7. Del 4, el predeterminado `heredar`, el ajuste `cuentas-por-cobrar.intereses.sobre_lo_exento`
  (`heredar` o `gravar`) y los avisos. Del 8, la rechazada ya sustituida.
- Descartar usa rutas propias con los permisos que ya existían (`ventas.anular`, `notas-de-venta.crear`,
  `ventas.devolver`), en la misma transacción y con auditoría.
- Bajos: el aviso de anulaciones no muestra el conteo de otra empresa al cambiar de empresa, y las notas se releen si
  se pierde la respuesta al pedir una.

**Decisiones al programar**

- El ajuste del correo es solo del nivel cuenta, como pide la respuesta, aunque lo usual es empresa o instalación. Su
  auditoría queda en `cuentas-por-cobrar.configuracion`.
- Con `gravar`, el aviso dice que el interés exento va en factura aparte; en la factura aparte el interés se escribe a
  mano y el servidor no lo exige.
- El «Confirme este criterio con su contador» sale como aviso de la nota, cada vez, no solo la primera.
- La bandeja pregunta a Factura electrónica por el mediador (`facturacion-fel.sustituidas`), aunque el módulo esté
  apagado.

**Pendientes** (obligatorios antes del primer cliente que certifique de verdad)

- Punto 3: cierre con motivo de la factura rechazada (permiso, constancia, segunda persona).
- Caso 1 del dictamen: sustituir en otro mes una factura rechazada por la SAT fuera de plazo, con la línea informativa
  en el libro y la conciliación; registrar la sustituta hecha por fuera; anular la venta rechazada con la mercadería
  devuelta sin enviar la anulación al certificador. **Hoy esa venta no tiene salida y detiene el apagado del módulo.**
  Tampoco la tiene la rechazada de una venta con nota o devolución viva.
- Caso 2 y punto 6: la nota rechazada por la SAT sin sustituir (partida «por regularizar», decisión con motivo).
  **Mientras tanto la nota de crédito rechazada sigue rebajando el IVA: el contador lo corrige a mano.**
- Punto 5: segunda persona en la rebaja sin devolver.
- Aviso al declarar de las notas en trámite y las rechazadas sin decidir.
- Punto 8, segunda parte: la anulación por completar revisa la ficha del saldo.
- Punto 9: elegir la próxima respuesta del simulador.
- Punto 10: ficha desde el NIT o CUI de la factura, y venta nueva ya llena.
- Bajos sin tocar: el reporte filtrado por usuario incluye anulaciones de otros, y «Facturas que pidió» no suma con
  «Documentos certificados».
- Con certificador real o documentos: la devolución total de lo gravado tras una rebaja que ya usó IVA y las cuentas
  «Devoluciones por regularizar» e «Intereses por mora» (`contador-guatemala`); el crédito fiscal de consumidor final
  fuera de plazo (abogado o contador); anular en la SAT una nota ya emitida (manuales del certificador).
- Ver las pantallas nuevas en el navegador.

#### FEL-C18A (FEL-18A): hecho (31/12/2026), servidor y pantallas

Caso 1 del dictamen y punto 3 de la respuesta del representante. Con esto la factura rechazada ya no impide cerrar la
conexión ni apagar el módulo. A quien factura por el portal o sin factura electrónica no le cambia nada (probado).

**Hecho**

- El documento de Libro de ventas guarda el mes del impuesto aparte de la fecha de emisión. La sustituta de otro mes no
  suma el IVA otra vez; el Libro (pantalla, PDF y Excel) y la conciliación la explican en líneas fuera de los totales.
- «Registrar la sustituta hecha por fuera» (`ventas.corregir-factura` y `dte.transcribir`).
- Anular la venta rechazada con la mercadería devuelta, con la autorización de siempre y sin enviar anulación.
- «Cerrar sin factura válida»: permiso `cuentas-por-cobrar.ventas.cerrar-sin-factura` (solo con Factura electrónica),
  motivo, constancia y otra persona; el dueño puede solo. El IVA no se quita.
- Migraciones `libro-de-ventas` 0013 y 0014, `facturacion-fel` 0010 y `cuentas-por-cobrar` 0082.

**Decisiones al programar**

- Con notas o devoluciones vivas, la rechazada solo ofrece el cierre con motivo.
- Cerrada, la venta no ofrece más acciones. La sustituida por fuera queda como factura transcrita.
- El mes del impuesto es el de la entrega; los avisos piden revisar la declaración y entregar la nueva al cliente.
- (Revisión) La sustituta no se anota si el Libro ya la tiene en otro documento: primero se anula ese registro. Un
  candado por autorización cubre a dos personas a la vez.
- (Revisión) La conciliación comprueba la sustituta contra lo importado: si no está vigente sale en «sin DTE» y no se
  afirma que esté en la SAT. Al importar, la rechazada ya sustituida entra descartada.
- (Revisión) La conciliación solo da por explicada la factura de otro mes si su documento está vigente. Si el total o
  el IVA de la SAT no son los del Libro, sale en «montos distintos» del mes de la factura. La sustituta de un registro
  anulado por error de captura queda libre para anotarla en la venta correcta.
- (Revisión) Un servicio que no estaba cobrado del todo al terminar el mes de la entrega lo decide el contador, aunque
  ya no se deba.

**Pendientes**

- Con certificador real: confirmar qué responde al rechazar, al emitir la sustituta en otro mes y al anular en la SAT.
- El ISR mensual usa el mes del impuesto; los demás reportes por fecha usan la fecha de emisión de la sustituta
  (`contador-guatemala`).
- La sustituta por fuera renumera el cargo de cartera, mientras el documento del Libro conserva el número original.
- Siguen de FEL-C17: caso 2 y punto 6 (nota rechazada por la SAT), punto 5 (segunda persona en la rebaja) y el aviso al
  declarar.
- Ver las pantallas en el navegador.

#### FEL-C18B (FEL-18B): hecho (31/12/2026), servidor y pantallas

Caso 2 del dictamen y puntos 5 y 6 de la respuesta del representante. A la empresa que factura por el portal o sin
factura electrónica no le cambia nada (probado).

**Hecho**

- La nota rechazada deja de rebajar (o de sumar) el IVA en Libro de ventas sin tocar la cartera. En Contabilidad queda
  en «Devoluciones por regularizar».
- En la ficha de la venta, «Notas que la SAT rechazó»: decidir con motivo («Mantener», «Volver a cobrar» o, en la de
  débito, dejar sin efecto con otra persona) y «Emitir otra nota». La lista de notas ya no la muestra como certificada.
- La nota que reemplaza a la rebaja se registra sin volver a mover la cartera; la de débito sustituye a la rechazada
  sin segundo cargo.
- Segunda persona en la rebaja sin devolver: `cuentas-por-cobrar.notas_de_venta.monto_sin_autorizacion` (empresa e
  instalación, auditada, solo con Factura electrónica; 0 de fábrica, o sea, siempre).
- Al declarar, las notas en trámite y las rechazadas sin decidir se avisan y piden motivo.
- Bajos de C17: «Entendido» y «No la voy a repetir» releen la venta aunque otra persona ya lo atendiera; el reporte
  filtrado por usuario trae solo las anulaciones que él pidió, y «Documentos que pidió» suma con «Documentos
  certificados».
- Migraciones `cuentas-por-cobrar` 0083 y `facturacion-fel` 0011 y 0012.

**Decisiones al programar**

- El mes queda declarable cuando alguien decide con motivo; mientras tanto solo avisa.
- El tope de la segunda persona suma todas las rebajas de la factura, también las notas de devolución, y rige para dejar
  sin efecto una nota de débito. Cambia el flujo que ya había: de fábrica toda rebaja pide autorización.
- La nota de una devolución rechazada solo se mantiene o se repite: la mercadería ya volvió.
- «Mantener» se puede deshacer después emitiendo otra nota o volviendo a cobrar.
- No se anula la venta con una rebaja rechazada sin resolver.
- Tras la revisión: «Volver a cobrar» anula el abono de la primera nota de la cadena (las que reemplazan no rebajan la
  cartera); al dejar de rebajar, las retenciones de la factura se recalculan; la rebaja rechazada sin resolver cuenta
  para el tope y la segunda persona; y con un reemplazo en trámite no se pide otra nota ni devolución, ni al revés.

**Pendientes**

- Con certificador real: emitir la nota de reemplazo, lo que exija anular en la SAT y si la nueva debe salir por el
  mismo certificador de la factura.
- Cerrar la conexión y apagar el módulo todavía no avisan de las notas rechazadas sin decidir (el representante pidió
  que solo avisen).
- La anulación por completar no revisa la ficha del saldo ni deja escoger otra.
- Si la nota de reemplazo también se rechaza, el aviso al declarar cuenta las dos hasta que se decidan.
- De FEL-C17 siguen: escoger la próxima respuesta del simulador, ofrecer la ficha con el NIT o CUI de la factura y
  llenar la venta nueva al anular y facturar otra vez.

#### FEL-C18C (FEL-18C): hecho (31/12/2026), servidor y pantallas

Remates de lo anotado al aprobar C18A y C18B. A la empresa que factura por el portal o sin factura electrónica no le
cambia nada: sin notas rechazadas no aparece ningún aviso ni texto nuevo.

**Hecho**

- La nota rechazada guarda lo que quedó por revisar (retención, mes declarado) y la ficha de la venta lo muestra, tanto
  si dejó de rebajar sola como si fue al decidir.
- Al cerrar la conexión la confirmación cuenta las notas sin decidir; al apagar Factura electrónica, Ventas o el Libro de
  ventas, Plataforma lo avisa junto al aviso fijo. Ninguno de los dos impide.
- Al declarar, una cadena con varios rechazos cuenta un documento.
- La línea de otro mes de la conciliación usa el IVA de la SAT en «Sobra» y, si los montos difieren, dice los dos.
- Anulada la venta, la original que la SAT aún da por vigente sale en «sin registrar».
- `cierres_sin_factura` tiene llaves hacia `core.archivos` y `autorizaciones_de_caja`.
- Pruebas: rechazo en un mes declarado, quién puede autorizarse solo, cartera tras el segundo rechazo y certificada
  tarde con montos distintos.
- Migraciones `cuentas-por-cobrar` 0084 y `facturacion-fel` 0013; sin permisos ni rutas nuevas.

**Decisiones al programar**

- Los avisos se guardan en la nota (no solo se devuelven al decidir): el rechazo automático no tiene a quién mostrarlos.
- El aviso al apagar es un mecanismo general (`avisosAlDesactivar` del módulo), que solo informa.
- En «Falta IVA» se mantiene el IVA del libro, que es lo que falta en ese mes en la SAT.

**Pendientes**

- Con certificador real: confirmar si la SAT puede dar por vigente una factura que rechazó y ya se sustituyó (hoy solo
  se señala si la venta se anuló) y lo demás anotado en C18A y C18B.
- Los avisos de retenciones al registrar la nota que reemplaza a la rechazada todavía no se muestran.
- La auditoría del cierre no repite quién autorizó ni la constancia (están en el cierre y en la autorización).
- La condición «rechazada sin resolver» sigue escrita en SQL y en el dominio.
- Ver las pantallas en el navegador.

### Después: lo que abre la operación real

| Paso | Qué | Espera |
|---|---|---|
| **R0** | Conseguir documentos y manuales | El dueño |
| **R1** | Cotejar el catálogo con el contador y pasar cada dato a `confirmado`; validar con los esquemas vigentes, guardando su huella | R0 |
| **R2** | `VerificadorDeDteFirmado` (VCJ-9x) | R0 |
| **R3** | **Primera clase real** | Manual y credenciales de prueba |
| **R4** | Restauración real, `npm audit` en verde y salida limitada por cortafuegos | R3 |
| **R5** | **Contingencia**, antes del primer cliente con mostrador | Texto oficial |
| **R6** | Las demás clases | Sus manuales |

## 13. Riesgos

| Riesgo | Qué se hace |
|---|---|
| Un certificador que no consulta ni responde al repetir | Cada corte pide una persona: preguntarlo **antes** de elegirlo |
| El catálogo público es de 2020 | Todo [PC]; las puertas de §4.1 |
| La SAT cambia un esquema sin cambiar su versión (ya pasó el 21/12/2026) | Se guarda la huella del archivo |
| Autorización de renovación vencida en el registro de la SAT (Infile y otros) | Pedir constancia vigente |
| Servidor propio con mal internet | Se vende y queda pendiente; la contingencia llega con R5 |

## 14. Preguntas

**Para `representante-del-usuario`** (el diseño ya usa la recomendada)

| # | Pregunta | Recomendación |
|---|---|---|
| 1 | Si el cliente pagó y la factura no sale, ¿qué se le da? (cambia NC-P8) | Constancia de pago que diga que no es factura |
| 2 | Devolver a CF fuera de plazo | Cambio o saldo a favor; dinero solo con permiso |
| 3 | ¿Pedir NIT o CUI en ventas menores de Q2,500? | No obligar; sugerirlo |
| 4 | ¿Qué cliente lleva una venta a CF? El Libro hoy exige uno | Un cliente «Consumidor final» por cuenta, sin crédito |
| 5 | Servicio al crédito: ¿facturar al vender o al cobrar? | Que lo elija la forma, «al cobrar» por omisión. Sería un paso después de C16; antes, solo aviso |
| 6 | ¿Varias conexiones por empresa? | Sí, una por forma |
| 7 | ¿Puede soporte cambiar credenciales? | No |
| 8 | Negocio de una sola persona: ¿quién resuelve? | Ella, con motivo y aviso |

**Para `contador-guatemala`:** precio con 10 decimales (N6), tolerancia del IVA en clases que traducen, partida por medio de pago, caso L y texto de las frases.

**Para el dueño**
1. ¿Puede bajar del portal de la SAT, con su navegador: la resolución SAT-DSI-1793-2026, «Reglas y Validaciones» vigentes, los esquemas, el **catálogo de frases**, el anexo 5.4 del número de acceso y las reglas de 2026 para anular y para notas a consumidor final?
2. El manual ofrecido: ¿de qué certificador será? Ese será la primera clase. Conviene pedirlo con credenciales de prueba y estas respuestas:
   - ¿se puede consultar por referencia?
   - ¿qué pasa al repetirla?
   - ¿las pruebas tienen otra dirección?
   - ¿cómo avisa que la SAT rechazó?
3. ¿Quién paga al certificador? Recomiendo que cada cliente: el contrato es entre certificador y emisor (art. 21, según resúmenes).

> **Respuesta del representante del usuario (2026-12-28).** El dueño puede cambiarla. Lo configurable es valor predeterminado.
>
> 1. Constancia de pago «No es factura», con la «Ref. interna» y sin numeración propia; por empresa, `ofrecer` (o `no_ofrecer`). Resuelve NC-P8.
> 2. CF fuera de plazo: cambio o saldo a favor con ficha a nombre de la persona; dinero solo con permiso, motivo y otra persona. `abogado` y contador lo confirman antes de C11.
> 3. Bajo el tope no se obliga NIT ni CUI; se sugiere. Por empresa: `sugerir`, `no_mostrar` u `obligar`.
> 4. Cambia la recomendación: la venta de contado a CF va **sin** ficha de cliente, con nombre opcional; no se crea el cliente «Consumidor final». Todo crédito exige cliente real (cambiaria, además, NIT o CUI). C3 y C4 hacen opcional `clienteId` en `libro-de-ventas-facturas-de-venta.contratos.ts`, solo para contado a CF; C6 define su partida con el contador (sin pasar por Clientes). Quien ya use una ficha «CF» sigue igual.
> 5. Servicio al crédito: lo elige la forma, `al_cobrar` por omisión; paso propio después de C16. Antes, aviso.
> 6. Varias conexiones, una por forma; con una sola activa no se pregunta.
> 7. Soporte no cambia credenciales, no resuelve ni anula certificadas. Es fijo, salvo la empresa de práctica con el simulador.
> 8. Resuelve la misma persona, con motivo y marca «autoaprobada», cuando no hay otra persona activa con el permiso de resolver (VJ-P12). Nunca soporte.
>
> Antes de la tanda C se corrigen diez puntos: soporte en credenciales y bandeja; quién cuenta como otra persona; doble «No salió»; largo de los motivos; regímenes derogados; precio contra lo cobrado; escenario de exención inexistente; comparador del XML; recifrado; y datos de prueba. B7 va antes de C8.
>
> Dentro de la tanda C, antes de unirla: B7 (publicar `proximoIntentoEn`, dejar en el historial la consulta «no existe», decir «El certificador la rechazó; lo estamos confirmando», marcar lo autoaprobado y ofrecer el simulador solo a la empresa de práctica); «PRÁCTICA: SIN VALIDEZ FISCAL» en el PDF y en el nombre del archivo; quitar `enPreparacion`; pantallas a 360 px; y la prueba de «Reintentar» con el caso de uso real.

> **Dictamen del contador (2026-12-28): correcto con ajustes obligatorios.**
>
> 1. (C6) Sin partida de cierre del puente: al certificarse se deshace entera la partida pendiente y corren las reglas normales del Libro y del recibo.
> 2. (C4, C6) El recibo imprime la fecha del dinero; lo que nace al certificar se asienta con una sola fecha, la de emisión del DTE. `cobro_registrado` lleva `fechaContable` aparte.
> 3. (C7) El reverso del ajuste lleva la fecha contable de la factura. 4. El ajuste de fin de mes incluye toda venta entregada en el mes sin DTE de ese mes, certificada o no.
> 5. (C3, C4) `exigirCobroDentroDelNeto` se revisa **antes** de vender; en la transacción 2 no se rechaza: el exceso queda como saldo a favor.
> 6. (C1) La base legal de la exención se admite en lo exento y en lo no afecto. 7. (C5) Con la venta entregada, cancelar es anular la venta y exige toda la mercadería; si volvió una parte, se factura lo que se llevó.
>
> Además: el contrato `FacturaDeUnaVenta` suma el receptor y el IVA del DTE (el Libro anota el NIT y el nombre del DTE aunque la deuda sea de otro); base = total − IVA del XML, redondeando una vez; «emitir con la fecha de hoy» solo se ofrece pasado el límite de días; si el régimen cambia entre la entrega y la emisión no se recalcula, decide el contador; el mes declarado registra en su mes con motivo y aviso de rectificar; cobrar una venta a crédito pendiente es un anticipo ligado a ella, que solo se aplica al certificar y ni se devuelve ni se usa en otra.

## 15. Fuentes y límites

- **Leído hoy:** repositorio de la SAT (rama `master`, commit `d930373`, y rama `desa`, commit `3bbd780`); esquema 0.2.0, desde la copia de [fel-gt-php](https://github.com/seijas1235/fel-gt-php); código de [Infile](https://github.com/aquih/fel_infile), [G4S](https://github.com/aquih/fel_g4s) y [Megaprint](https://github.com/aquih/fel_megaprint).
- **No leído:** el texto oficial de la resolución, las reglas vigentes ni ningún manual actual. El portal de la SAT no permite la descarga automática.
- Las normas y sus certezas están en los borradores FEL-1 y FEL-3.

## 16. Archivos relevantes

En `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`:
- `docs/modulos/diseno-ventas-y-caja.md` (§16, §17, §25.7, §25.17, §25.20.9)
- `docs/modulos/planes-2026-12-28/borradores/FEL-1-certificadores.md` a `FEL-4-seguridad.md`
- `docs/INSTALACION.md` e `infra/respaldo/restaurar.sh`
- `servidor/src/modulos/core/correo/infraestructura/cifrador-aes-gcm.ts`
- `servidor/src/modulos/core/correo/aplicacion/recifrar-secreto.ts`
- `servidor/src/modulos/core/archivos/infraestructura/persistencia/archivos.tablas.ts`
- `servidor/src/modulos/core/monedas/infraestructura/banguat/lector-acotado.ts`
- `servidor/src/modulos/core/contratos/libro-de-ventas-facturas-de-venta.contratos.ts`
- `servidor/src/modulos/empresas/infraestructura/persistencia/localidades.tablas.ts`
- `servidor/src/modulos/libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.ts`
- `servidor/src/modulos/libro-de-ventas/dominio/tipos-de-factura-del-regimen.ts`
- `servidor/src/modulos/libro-de-ventas/dominio/plazo-de-anulacion-en-la-sat.ts`
- `servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/certificaciones-fel.restricciones.ts`
- `servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/formas-de-venta.tablas.ts`
- `servidor/src/modulos/cuentas-por-cobrar/migraciones/0001_vyc_e1_funciones_y_auditoria.sql`
- `servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/guardar-venta-con-factura.ts`
- `servidor/src/modulos/contabilidad/dominio/hechos/reglas/ventas-de-control.ts`
