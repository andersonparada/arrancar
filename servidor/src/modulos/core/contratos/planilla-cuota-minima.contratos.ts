/** Lo que Cultivos pregunta a Planilla de la cuota mínima del IGSS que todavía no se reparte entre las siembras. */
declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'planilla.cuota_minima_sin_repartir': {
      datos: { desde: string; hasta: string };
      /**
       * Lo asentado como mano de obra de producción en los meses del período, en centavos. Cero si no hay nada; `null` si
       * falta repartir y quien pregunta no puede ver los montos de Planilla (`planilla.montos.ver`).
       */
      respuesta: { montoCentavos: number | null };
    };
  }
}

export {};
