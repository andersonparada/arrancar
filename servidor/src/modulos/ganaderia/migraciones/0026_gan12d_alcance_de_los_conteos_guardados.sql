-- GAN-12d: el alcance de los conteos ya guardados se deduce de sus líneas: si alguna lleva potrero, se contó por potrero;
-- si no (o no tiene líneas), por finca, que es el valor de la columna. Las líneas y la foto de los cerrados no se tocan.
UPDATE ganaderia.conteos c SET alcance = 'potrero'
 WHERE EXISTS (
   SELECT 1 FROM ganaderia.lineas_de_conteo l WHERE l.conteo_id = c.id AND l.parcela_id IS NOT NULL
 );
