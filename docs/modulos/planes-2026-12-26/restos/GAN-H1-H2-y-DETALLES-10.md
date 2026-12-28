# GAN-H1-H2 y DETALLES-10: lo anotado que no se programó

## Huevos (antes de H3 o H4)

- Corregir en la finca A un registro del mismo día en que el lote viajó a B deja el nuevo en B: conservar la finca del corregido.
- El reintento no compara categoría ni causa. Las muertes del registro se muestran aunque ya estén anuladas en el libro.
- `clase=carne` en «En retiro» trae lotes que ya solo están en retiro de huevos.
- Excel de lotes: falta la finalidad «postura». Anular la entrada de las gallinas no revisa si hay huevos anotados.
- Quien solo tiene `ganaderia.sanidad.eliminar` no puede corregir una aplicación con retiro de huevos (reparto en H6). Solo toca a aves.
- El resumen bajo el producto no suma los días de huevos, y el error de número inválido dice «o déjelo vacío» donde es obligatorio.
- Falta el aviso «más huevos que ponedoras por los días desde la última recogida» (regla 8).
- Pruebas: mes cerrado, registro anterior a un traslado completo, y huevos recogidos en retiro.

## DETALLES-10

- Excel de animales: si la primera fila con raza falla, las demás dicen «La raza no existe». Sembrar antes de recorrer las filas.
- La base de la mortalidad compensa por día todos los cambios del corte; una ida y vuelta en días distintos cuenta dos veces.
- Muertes del día no mira las cabezas exactas de un día pasado. El aviso al anular una compra o venta de lotes todavía dice «animales».
- Dos constantes `CATEGORIAS_DE_CRIA` con distinto contenido, y otra copia en el cliente sin prueba que las compare.
