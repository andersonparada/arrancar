import type { BaseDeEventoDeCultivos } from './cultivos.contratos.js';

/**
 * Eventos de las cosechas y las pérdidas de Cultivos (`docs/modulos/diseno-cultivos.md` §9.2, paso CU-7). Contabilidad
 * los escuchará en CU-CT. Dinero en centavos enteros.
 */

/** Un producto que entró a bodega con el tipo de inventario del artículo y el costo con que entró. */
export interface RenglonDeCosechaEvento {
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  costoCentavos: number;
}

/**
 * Lo que dicen los eventos de una cosecha. Con `valuacion` `costo` Contabilidad pasa el costo de «en proceso» al inventario;
 * con `valor_de_referencia` (plantación en formación, CU-P13 = a) lo acredita a «Ingresos por producción en formación»;
 * con `otros_ingresos` (subproducto de un ciclo ya cerrado, CU-7f) debita el inventario por el valor neto realizable y
 * acredita el rol `otros_ingresos_de_subproductos` (sin enlace, `otros_ingresos`), sin tocar el costo del ciclo. Cultivos
 * no guarda cuentas: la empresa elige la cuenta con el enlace del rol en Contabilidad (respuesta del 2026-12-21, CU-CT).
 */
export interface DatosDeCosecha extends BaseDeEventoDeCultivos {
  cosechaId: string;
  documentoDeInventarioId: string;
  valuacion: 'costo' | 'valor_de_referencia' | 'otros_ingresos';
  renglones: RenglonDeCosechaEvento[];
}

/** Lo que dicen los eventos de una pérdida: sale del ciclo a gasto (`perdidas_agricolas`). */
export interface DatosDePerdidaEvento extends BaseDeEventoDeCultivos {
  perdidaId: string;
  causa: string;
  soporte: string;
  /**
   * La pérdida tiene acta (notarial, de la SAT o denuncia): Contabilidad usa la llave `con_acta` o `sin_acta` del rol
   * `perdidas_agricolas`, para que la empresa pueda enlazar la pérdida sin acta a una cuenta no deducible.
   */
  conActa: boolean;
  montoCentavos: number;
}

/** La pérdida que ganó su acta; la deducción es del año en que ocurrió, no del día en que se adjuntó. */
export interface DatosDePerdidaReclasificada extends DatosDePerdidaEvento {
  fechaDeLaPerdida: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Una cosecha entró a bodega al costo provisional (o a valor de referencia, en una formación). */
    'cultivos.cosecha_registrada': DatosDeCosecha;
    /** Se anuló la cosecha: compensa a `cosecha_registrada`. */
    'cultivos.cosecha_anulada': DatosDeCosecha;
    /** Se dio de baja una parte del cultivo en pie por un siniestro. */
    'cultivos.perdida_registrada': DatosDePerdidaEvento;
    /** Se anuló la pérdida: compensa a `perdida_registrada`. */
    'cultivos.perdida_anulada': DatosDePerdidaEvento;
    /**
     * A una pérdida sin acta se le adjuntó después: su gasto pasa de la llave `sin_acta` a `con_acta`. `fecha` es la del
     * día en que se adjuntó; `conActa` es `true`.
     */
    'cultivos.perdida_reclasificada': DatosDePerdidaReclasificada;
  }
}
