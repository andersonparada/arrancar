# Restos de PRES-A6R: Presupuestos, dinero por mes (2026-12-29)

## PRES-A6R

- **Abierto:** El hallazgo del depósito sí quedó resuelto en su causa y con pruebas que fallarían sin el arreglo. Queda la misma falla por otro camino: marcar «Ya se hizo» en una venta prevista borra también su impuesto, sin aviso.

Causa: `aplicar` (previsto.ts) trata igual «Ya se hizo» y «quitar»: baja `pendiente` y no deja otro rastro. `actividadPorMes` solo suma ventas con documento, anticipos y depósitos (`ventasSinDocumento`) y las piezas que quedan. Una venta marcada como hecha no es ninguna de las tres. `marcaValida` (marcar-previsto.ts) acepta la marca en rubros de ingreso.

Cuándo ocurre: empresa con Libro de compras (de ahí sale el régimen), sin Libro de ventas ni Ventas y cobros, que cobró en efectivo o sin un depósito reconocible. Para sacar esa venta de lo previsto solo tiene la marca, porque «quitar» significa que ya no se espera.

Cálculo a mano siguiendo el código (no se ejecutó), con hoy 10-may-2027 y ventas previstas en mayo de Q100,000:
- Pequeño contribuyente, «Ya se hizo» por todo: junio paga Q0 y deben ser Q5,000. Con un depósito de Q100,000 el código ya da Q5,000.
- Pequeño contribuyente, depósito de Q56,000 y «Ya se hizo» por los Q44,000 restantes: paga Q2,800 y deben ser Q5,000.
- Régimen general, «Ya se hizo» por todo: IVA de Q0 y deben ser Q12,000.
- Primario o pecuario: ICT de Q0 y deben ser Q1,500.
El saldo queda alto por ese monto desde junio. «Quitar» sí debe dejar el impuesto en cero, porque esa venta no ocurrió.

Alcance: no lo introdujo el arreglo del depósito. El plan (§10, regla 3) menciona la marca para préstamos, retiros y gastos en efectivo, pero el sistema la acepta en ventas y el plan no dice qué pasa con su impuesto. §10 sí dice que el pequeño contribuyente paga el 5 % sobre sus ingresos.

Corrección propuesta: sin módulo de ventas (`conVentas` falso), lo que una marca «Ya se hizo» sacó de verdad de un rubro de ingreso se suma a la actividad (base, IVA si el rubro lo paga, y total) en el mes de origen, sin sumarlo como dinero que entra. Debe usarse lo realmente sacado y no el monto de la marca, que puede ser mayor si cambió un hecho anterior. Con módulo de ventas no se suma, porque el documento ya paga. La alternativa es rechazar la marca en ingresos con un mensaje que diga cómo registrar la venta, pero deja sin salida a quien no tiene ese módulo. Agregar pruebas de régimen general y pequeño contribuyente con «Ya se hizo», otra con depósito más marca y otra que confirme que «quitar» no paga.
- **Abierto:** El hallazgo del depósito quedó corregido cuando todos los rubros de ingreso pagan IVA, pero en régimen general el impuesto se sigue perdiendo si hay un solo rubro de ingreso con «Paga IVA» apagado. Afecta al depósito y también al anticipo.

Causa: `sinIva` (hechos.ts, línea 27) solo separa el IVA si `ingresos.every((r) => r.pagaIva)`. Si no, devuelve el monto completo como base, y `ventasSinDocumento` calcula IVA = total - base = 0. Así, la venta consumida deja de pagar IVA, que es el efecto que debía desaparecer. Basta con que el rubro exista en el catálogo, por ejemplo «Intereses»: no necesita renglones, y `PlanDelDineroDrizzle.rubros()` tampoco filtra los inactivos.

Comprobado con `armarDineroPorMes`, hoy 10-may-2027, régimen general, «Ventas» (paga IVA) con Q100,000 en mayo, y un segundo rubro de ingreso sin IVA y sin ningún renglón:
- Sin depósito: IVA de junio Q12,000.
- Depósito o anticipo de Q56,000: IVA de Q5,280 y en mayo entran Q49,280. Son las mismas cifras del hallazgo original; lo correcto es Q12,000 y Q56,000.
- Depósito o anticipo de Q112,000: el IVA queda en cero, sin aviso, y el saldo final queda Q12,000 más alto de lo real.
Sin ese segundo rubro, los tres casos dan Q12,000.

La regla «si todos los rubros de ingreso lo pagan» está escrita en el diseño, pero como forma de comparar base con base. Su efecto sobre el impuesto no está dicho, y las pruebas solo usan un rubro.

Corrección: decidir el IVA según lo que de verdad se consume. Lo más exacto es que `consumir` compare con IVA en las piezas de rubros que lo pagan y sin él en las demás, y que el débito salga de ahí. Lo más simple es mirar solo los rubros de ingreso con renglones previstos y, si hay mezcla, separar el IVA cuando alguno lo paga, que es lo prudente con el dinero. Agregar pruebas de régimen general con un depósito y con un anticipo, con un segundo rubro de ingreso sin IVA, con y sin renglones.
- Verificado, sin error. Depósito de Q56,000 sobre ventas previstas de Q100,000 en mayo: régimen general consume Q50,000, entran Q56,000 y el IVA de junio es Q12,000; pequeño contribuyente paga Q5,000; primario o pecuario, Q1,500. Un depósito de abril sin declarar paga por abril (Q2,800 en mayo) y no toca mayo.
- Verificado, sin error, en pequeño contribuyente. Depósito de Q56,000 y mover Q44,000 a junio: paga Q2,800 en junio y Q2,200 en julio. Depósito y quitar el resto: Q2,800. Anular el depósito después de mover: vuelven a faltar Q56,000 en mayo y el impuesto es Q2,800 y Q2,200. Un depósito mayor que lo previsto paga por todo lo depositado.
- Régimen general con rubros de ingreso mezclados (unos pagan IVA y otros no): `sinIva` no separa el IVA de ningún depósito ni anticipo. Con Q56,000 sobre Q100,000 que sí pagan, mayo recibe Q49,280 en vez de Q56,000 y junio paga Q5,280 en vez de Q12,000. El saldo final coincide (Q44,000); solo cambia el mes, con mayo más bajo de lo real. La regla está escrita en el plan. Con Contabilidad se podría decidir por el rubro de la cuenta del concepto.
- Con Contabilidad, un depósito a una cuenta de ingresos que no es venta (intereses ganados, por ejemplo) consume ventas previstas y paga IVA, 5 % o ICT como si lo fuera. En mi opinión de contador, los intereses bancarios no deben entrar en esa base: son renta de capital, con su propia retención, y no una venta. Suelen ser montos pequeños y ya está anotado como pendiente. Conviene que solo paguen como venta los depósitos cuyo concepto es de «Cobros a clientes» (`esCobroDeClientes`), también con Contabilidad.
- Falta una prueba del depósito en régimen primario o pecuario (ICT) y otra con Contabilidad activa que revise el impuesto. Hoy el caso con Contabilidad solo comprueba el consumo. El camino del código es el mismo.
- Hallazgo de la ronda (el impuesto del depósito): corregido en su causa cuando todos los rubros de ingreso pagan IVA. `ventasSinDocumento` suma el depósito en su propio mes, el consumo ya usa `sinIva` y no entra otra vez como dinero. Repetí los tres regímenes con Q56,000 y Q112,000: general Q12,000 en ambos; pequeño contribuyente Q5,000 y Q5,600; ICT Q1,500 y Q1,680. Las pruebas nuevas de régimen general, pequeño contribuyente y mes anterior sin declarar fallarían sin el arreglo.
- Con módulo de ventas y Contabilidad, un depósito suelto a una cuenta de ingresos (intereses, por ejemplo) consume la venta prevista y paga impuesto como venta. Está anotado como pendiente del contador en el plan; falta su respuesta.
- cliente/src/modulos/presupuestos/composables/presupuestos/usar-no-previsto.ts: el mes por omisión sale de `new Date().toISOString()`, que está en UTC. En Guatemala, desde las 18:00 del último día del mes propone el mes siguiente. La persona puede cambiarlo.
- Consumo: 20,000 secuencias propias al azar, con hechos, notas, anticipos, planilla, restos y «mover», sin ninguna violación. Lo pendiente nunca es negativo, no se consume más que los hechos, una nota total equivale a que el documento no exista y mover conserva el total.
- Algo no previsto en un aprobado: sin errores de gravedad alta o media. Exige `aprobar` y `ver`, toma el presupuesto con candado, hace todo en una transacción, revisa la clave de idempotencia después del candado, audita los renglones tocados y la base solo deja entrar renglones en cero. Sus pruebas fallarían sin el cambio.
- No corrí la suite ni modifiqué el repositorio; solo ejecuté las funciones puras con guiones fuera de él.
- Pendiente: Si se marca «Ya se hizo» y después se registra el vale o el cheque de ese mismo gasto, el segundo consume otro atraso del rubro: A7 debe avisarlo o proponer deshacer la marca.
- Pendiente: No se reconocen solos: el pago directo de Bancos sin Contabilidad, el pago de Bancos a un rubro de compra o inversión, ni los gastos sin documento de Cuentas por liquidar.
- Pendiente: El contador no ha revisado qué movimientos de Bancos cuentan como pago o cobro directo ni el IVA que se le quita al anticipo.
- Pendiente: La ventana «Agregar algo no previsto» no se probó en el navegador.
- Pendiente: Borrar las bases de pruebas del prefijo t_presg (BD_PRUEBAS=t_presg npm run bd:limpiar-pruebas -w servidor).
- Pendiente: En régimen general, si algún rubro de ingreso no paga IVA o no hay rubros de ingreso, al anticipo no se le separa IVA (es la regla de `sinIva` que pedía la corrección), así que su débito tampoco se cuenta. Queda por decidir con el contador.
- Pendiente: El anticipo de una exportación se calcula como venta local en el ICT, porque el anticipo no indica si es exportación.
- Pendiente: Por el filtro que ya existía, un anticipo con FEL propia sigue apareciendo como sin aplicar cuando el Libro de ventas está apagado. Su impuesto se cuenta en el mes pactado de entrega, no en el de la factura del anticipo.
- Pendiente: Para el contador: con Libro de ventas o Ventas y cobros activos, un depósito suelto a una cuenta de ingresos (intereses, por ejemplo) se calcula ahora como venta gravada. Puede cobrar impuesto de más en la proyección. Se siguió la regla del hallazgo y quedó anotado en el plan.
- Pendiente: Para el contador: en régimen general, si unos rubros de ingreso pagan IVA y otros no, a lo cobrado sin documento (anticipo o depósito) no se le separa IVA y no suma débito. Es la regla que ya tenía el anticipo y puede dejar el IVA proyectado por debajo.
