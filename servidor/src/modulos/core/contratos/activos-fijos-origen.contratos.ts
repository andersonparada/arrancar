/**
 * Órdenes de `activos-fijos` para los módulos que le entregan sus activos (Cultivos con sus plantaciones; ver
 * `mediador.contratos.ts` y `docs/modulos/diseno-cultivos.md` §4.2). Corren dentro de la transacción de quien manda y no
 * revisan permisos de Activos fijos: el permiso lo exige la ruta del módulo que origina (CU-P23 a). A cambio, el activo
 * queda con `modulo_de_origen` y `origen_id`, y solo ese módulo, con estas órdenes, lo anula o lo da de baja.
 * Las órdenes que tocan un activo lo buscan por `modulo` y `origenId` **juntos**: con uno ajeno, de otro registro o que
 * no se ve, responden «no encontrado», sin decir más. El dinero va en centavos enteros.
 */
declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Da de alta un activo del balance ya disponible para uso, con un solo costo (el acumulado) y sin pasar por la
     * bandeja del libro: toma la primera clase activa del inciso fiscal (`plantaciones`, por ejemplo) y sus parámetros
     * de depreciación. Es idempotente: si ese `modulo` y `origenId` ya tienen activo, responde el mismo.
     * **El módulo que la use trae su propia partida** del traslado del costo al activo: Contabilidad no asienta ni la
     * capitalización ni la puesta en uso de un activo con módulo de origen.
     */
    'activos-fijos.recibir_activo_de_origen': {
      datos: {
        modulo: string;
        origenId: string;
        claseIncisoFiscal: string;
        descripcion: string;
        localidadId: string;
        fechaDisponible: string;
        costoCentavos: number;
      };
      respuesta: { activoId: string; claseDeActivoId: string };
    };
    /**
     * Deshace el alta: borra el activo, su costo y sus tramos, y deja la auditoría con cómo estaba. Solo si ningún cierre
     * de depreciación lo usó (`activo_con_libros_usados`) y el mes del uso está abierto.
     */
    'activos-fijos.anular_activo_de_origen': {
      datos: { modulo: string; origenId: string; motivo: string };
      respuesta: { activoId: string };
    };
    /** Da de baja el activo con su acta (la baja que ya existe en Activos fijos), por la causa dada (no la venta). */
    'activos-fijos.dar_de_baja': {
      datos: {
        modulo: string;
        origenId: string;
        fecha: string;
        causa: string;
        descripcion: string;
        autorizadaPor: string;
      };
      respuesta: { activoId: string; bajaId: string };
    };
    /**
     * La depreciación contable del mes (`mes` es `aaaa-mm-01`) de cada activo pedido o, sin `activoIds`, de los que
     * tuvieron cuota. Si el mes todavía no se cierra en Activos fijos, el activo viene con `cerrada: false` y monto cero:
     * quien carga no carga.
     */
    'activos-fijos.depreciacion_del_mes': {
      datos: { activoIds?: string[]; localidadId?: string; mes: string };
      respuesta: {
        activoId: string;
        claseIncisoFiscal: string;
        localidadId: string | null;
        montoCentavos: number;
        cerrada: boolean;
      }[];
    };
  }
}

export {};
