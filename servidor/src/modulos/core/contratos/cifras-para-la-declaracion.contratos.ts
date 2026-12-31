/** Lo que los módulos de ventas responden a `libro-de-compras.cifras_para_la_declaracion`. */

/** Una cifra de ventas para la declaración del período (monto con dos decimales y signo, o cantidad entera). */
export interface CifraDeDeclaracion {
  /** Clave propia del módulo que responde: `debito_por_rubro`, `ventas_exentas`... */
  clave: string;
  /** «Ventas exentas». */
  etiqueta: string;
  tipo: 'monto' | 'cantidad';
  valor: string;
}

/** Lo que un módulo de ventas quiere que se mire antes de declarar. No bloquea ni se guarda en la foto. */
export interface AvisoParaLaDeclaracion {
  codigo:
    | 'constancias_por_pedir'
    | 'ventas_sin_factura'
    | 'facturas_rechazadas'
    | 'facturas_sin_confirmar'
    | 'anulaciones_en_tramite'
    | 'notas_en_tramite'
    | 'notas_rechazadas_sin_decidir';
  mensaje: string;
  cantidad: number;
}

/** Lo que un módulo de ventas dice de un período para la foto de la declaración. */
export interface CifrasParaLaDeclaracion {
  modulo: string;
  /** Qué conjunto de cifras es (`ventas`). */
  clave: string;
  cifras: CifraDeDeclaracion[];
  avisos?: AvisoParaLaDeclaracion[];
}
