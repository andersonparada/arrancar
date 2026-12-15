/**
 * Órdenes de `activos-fijos` para Inventarios (INV-AF y AFI-9; ver `mediador.contratos.ts` y
 * `docs/modulos/diseno-inventarios.md`). El dinero va en centavos enteros.
 */
/** El activo que Inventarios muestra y valida en una salida a obra o a mantenimiento (INV-AF). */
export interface ActivoParaInventarios {
  activoId: string;
  codigo: string;
  descripcion: string;
  estado: 'en_construccion' | 'en_uso' | 'dado_de_baja';
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * El umbral de capitalización de la empresa (`activos-fijos.capitalizacion.umbral`) en centavos, o `null` si es 0.
     * Inventarios la manda para su aviso «¿es un bien de uso?» (AFI-9); sin permiso propio, porque la ruta de quien
     * pregunta ya lo exige.
     */
    'activos-fijos.obtener_umbral_de_capitalizacion': {
      datos: { empresaId: string };
      respuesta: { umbralCentavos: number } | null;
    };
    /** El activo de una salida de Inventarios, o `null` si no existe en la empresa. */
    'activos-fijos.obtener_activo': {
      datos: { activoId: string };
      respuesta: ActivoParaInventarios | null;
    };
    /**
     * Lo que salió de Inventarios hacia un activo en construcción pasa a su costo (`origen = 'inventario'`), en la misma
     * transacción de la salida. Rechaza el activo que no está en construcción.
     */
    'activos-fijos.recibir_costo_de_inventario': {
      datos: {
        activoId: string;
        documentoDeInventarioId: string;
        fecha: string;
        /** Con signo desde U-7: la devolución de obra manda un costo negativo (`origen = 'inventario'`). */
        montoCentavos: number;
        /** U-6: `construccion` si es material de la obra y `adquisicion` si es mercadería de la empresa para uso propio. */
        claseDeCosto?: 'construccion' | 'adquisicion';
      };
      respuesta: { costoId: string };
    };
  }
}

export {};
