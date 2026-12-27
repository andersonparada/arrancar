# Pendiente de los embargos tras el recorrido en navegador (2026-12-27)

- **Media, por corregir al unir PL-EMB-2b:** la orden que continúa a otra, recién registrada y sin nada retenido, muestra
  «Corregir» y «Anular» bloqueados con «Ya se descontó en una planilla…». `acciones-de-descuento.ts` usa `descontado`, que
  suma toda la cadena; debe mirar lo retenido por la propia orden. La API sí deja anularla. Falta comprobar si también deja
  corregirla, y la prueba.
- **Baja:** para pasar lo retenido a otra orden, el botón y la ventana dicen «Pedir liberación».
