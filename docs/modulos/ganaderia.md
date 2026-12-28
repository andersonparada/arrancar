# Módulo `ganaderia` — se muestra como **Ganadería**

Estado: **en construcción** (GAN-1 hecho el 2026-12-02: catálogos). El diseño completo, los pasos y las decisiones están en
`docs/modulos/diseno-ganaderia.md`; este documento resume lo que ya existe.

## Propósito

Hato y lotes, sanidad, reproducción y leche de las especies que la empresa habilite (por omisión, bovinos y búfalos).

**Es de este módulo:** los establecimientos pecuarios, fierros, razas y productos sanitarios (y, en los pasos siguientes, el hato).
**No es de este módulo:** las fincas (Empresas), las parcelas y potreros (Parcelas), los terceros, los artículos y bodegas
(Inventarios) ni la contabilidad.

## Recursos (GAN-1)

Se describen en `generador/definiciones/ganaderia/<entidad>.ts`; lo que el generador no sabe hacer se completó a mano.

| Recurso | Pantalla | Baja | Excel |
|---|---|---|---|
| Establecimientos | Administración | Eliminar | Solo exporta |
| Fierros | Administración | Inactivar y eliminar | Importa y exporta |
| Razas | Administración | Inactivar y eliminar | Importa y exporta |
| Productos sanitarios | Administración | Inactivar y eliminar | Importa y exporta |

Las pantallas llegan en GAN-1c.

## Tablas (esquema `ganaderia`)

`establecimientos`, `fierros`, `razas` y `productos_sanitarios`, todas con RLS por empresa (la primera, además, por alcance de
localidades) y clasificadas en `core/base-datos/restricciones-de-ganaderia.ts`.

## Reglas (las garantiza el dominio)

- Las especies son un catálogo cerrado en el código (`dominio/especies.ts`); solo bovino y búfalo se pueden habilitar por ahora.
- Los umbrales (gestación, destete, reemplazo…) son configuración por especie con el catálogo como valor por omisión.
- El CUE lleva 13 dígitos; la inscripción en el MAGA y su fecha van juntas; una finca arrendada o ajena necesita titular.
- Los días de retiro van de 0 a 365; la dosis sugerida es positiva y siempre con su unidad.
- Las fechas no son futuras.

## GAN-4: lotes, traslados y jornadas

Rutas `/ganaderia/lotes` (con `/animales`, `/animales/salidas`, `/cierre`, `/reapertura` y Excel), `/ganaderia/traslados` (con `/:id/anulacion`) y `/ganaderia/jornadas` (con `/:id/cierre`). Permisos por acción, más `ganaderia.traslados.anular`. Un animal está en un solo lote a la vez; los animales que salen de su lote al trasladarse vuelven a él al anular el traslado, salvo los que se sacaron a propósito.

## GAN-5: pesajes

Rutas `/ganaderia/pesajes` (lista con filtros, `/:id`, `/serie` para la manga, corregir y eliminar), `/ganaderia/animales/:id/pesos` (historial con ganancia diaria), `/ganaderia/lotes/:id/pesajes` (pesar el lote e historial con el avance del plan de levante) y `/ganaderia/pesajes-de-lote/:id` (corregir y eliminar). Permisos `ganaderia.pesajes.ver`, `.crear`, `.editar` y `.eliminar` para ambos. Cada captura puede llevar `claveDeCaptura` (uuid del cliente): repetir la misma solicitud devuelve el pesaje ya guardado y no duplica. El peso no puede ser anterior al alta del animal ni futuro, y una jornada cerrada no admite más pesajes. La ganancia diaria no se informa con menos de 7 días entre pesajes.

## GAN-7: sanidad y retiros

Rutas `/ganaderia/aplicaciones` (lista con filtros, `/:id`, `/serie` para la manga, `/en-retiro?clase=leche|carne`, `/:id/anulacion` y eliminar) y `/ganaderia/animales/:id/sanidad` (aplicaciones del animal y hasta cuándo sigue en retiro). Permisos `ganaderia.sanidad.ver`, `.crear`, `.anular` (las que descargaron inventario) y `.eliminar` (las demás); `ganaderia.retiros.forzar` queda declarado y lo usa GAN-9. Los retiros de leche y de carne se calculan al aplicar con los días del producto (o los de la etiqueta, si se escriben) y se guardan con la aplicación. El animal está en retiro hasta el último día inclusive. Una aplicación anulada no cuenta. La misma `claveDeCaptura` repetida con el mismo contenido devuelve la aplicación ya creada. Un animal con aplicaciones ya no se elimina ni cambia su fecha de alta, y un producto con aplicaciones se inactiva en vez de eliminarse.
