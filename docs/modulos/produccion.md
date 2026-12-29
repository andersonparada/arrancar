# Módulo `produccion` — se muestra como **Recetas y producción**

Diseño definitivo, decisiones y estado de cada paso: [`planes-2026-12-28/PRODUCCION.md`](planes-2026-12-28/PRODUCCION.md).

## Propósito

Lo que se hace aquí con sus ingredientes y su costo: recetas con versiones, lotes («Hice un lote») y, más adelante, lo que
se hace al vender. Depende de Inventarios y le pide todo lo que mueve existencias por el mediador.

## Permisos

| Permiso | Permite |
|---|---|
| `produccion.recetas.ver` / `.crear` / `.editar` / `.eliminar` | Recetas; eliminar solo las que nunca se usaron |
| `produccion.recetas.publicar` | Poner en uso una receta desde una fecha |
| `produccion.recetas.exportar` | Exportar recetas a Excel, sin costos |
| `produccion.ordenes.ver` / `.crear` / `.anular` | Lotes; soporte no anota ni anula |
| `produccion.costos.ver` | Sueldos, gas y costos; sin él el servidor no los manda |
| `produccion.costos.actualizar` | Contestar una vez si los sueldos y el gas entran al costo; soporte no lo ejerce |
