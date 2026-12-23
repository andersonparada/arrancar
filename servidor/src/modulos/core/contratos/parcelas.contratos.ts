/**
 * Órdenes y avisos del módulo `parcelas` para los módulos de rubro (Ganadería, Cultivos); ver `mediador.contratos.ts` y
 * `docs/modulos/diseno-parcelas.md` §9.1. Corren dentro de la transacción de quien pregunta, con la empresa de su
 * operador. Las superficies viajan como texto, en m² con dos decimales.
 */
/** Un contrato de tenencia visto por Cultivos: lo que dice la renta y qué parcelas cubre. */
export interface ContratoDeRenta {
  contratoId: string;
  numero: number;
  /** El nombre del arrendante (la contraparte) como estaba al registrar el contrato. */
  contraparte: string;
  localidadId: string;
  lado: string;
  /** El tercero (de la cuenta) con quien se firmó: quien recibe la renta en especie que Cultivos devenga. */
  contraparteTerceroId: string;
  clase: string;
  estado: string;
  formaDeRenta: string | null;
  periodicidad: string | null;
  producto: string | null;
  unidadDeEspecie: string | null;
  /** El artículo y la unidad de Inventarios del contrato; nulos si no se eligieron. */
  articuloId: string | null;
  unidadDeEspecieId: string | null;
  cantidadPorPeriodo: string | null;
  /** El porcentaje de la cosecha que se paga como renta (con `especie_porcentaje`), hasta 2 decimales. */
  porcentajeDeCosecha: string | null;
  fechaDeInicio: string;
  /** El último día pactado del contrato; nulo si es indefinido. Con prórroga automática no lo cierra. */
  fechaDeFin: string | null;
  /** Con prórroga, la fecha de fin no cierra el contrato: sigue rigiendo mientras esté vigente (como en Parcelas). */
  prorrogaAutomatica: boolean;
  /** El día en que se terminó antes de tiempo; nulo si no se ha terminado. Desde ahí ya no se devenga renta. */
  fechaDeTerminacion: string | null;
  /** Lo que dice el papel: las parcelas del contrato. */
  parcelaIds: string[];
  /**
   * De las parcelas pedidas, los días en que este contrato es el que manda (los dos extremos incluidos; `hasta` nulo, sin
   * fin). Vacío si no se pidió ninguna parcela (`diseno-centros-de-costo.md` §5.1).
   */
  cubiertas: CubiertaDeParcela[];
  /** Las divisiones, de cualquier nivel, bajo las parcelas completas del contrato. */
  divisiones: DivisionDeContrato[];
}

export interface CubiertaDeParcela {
  parcelaId: string;
  desde: string;
  hasta: string | null;
}

export interface DivisionDeContrato {
  parcelaId: string;
  nombre: string;
  madreId: string;
  activa: boolean;
  superficieUtilM2: string | null;
  /** La útil de la madre, para saber si queda tierra suya sin dividir. */
  madreSuperficieUtilM2: string | null;
}

/** Cómo quedará un contrato después de terminarlo o editarlo: lo que decide si la renta devengada sigue teniendo sustento. */
export interface ContratoQueQuedara {
  clase: string;
  formaDeRenta: string | null;
  periodicidad: string | null;
  cantidadPorPeriodo: string | null;
  fechaDeInicio: string;
  /** El último día en que regirá: el menor entre su fin pactado y su terminación; nulo si es indefinido. */
  ultimoDia: string | null;
  /**
   * La unidad con que quedará la cantidad, cuando la edición cambia la unidad o la forma de la renta; nula si no hay que
   * compararla con la de lo ya devengado. `confirmada`: quien edita dice que es la misma unidad escrita de otro modo.
   */
  nuevaUnidad: { texto: string | null; id: string | null; confirmada: boolean } | null;
  parcelaIds: string[];
  /** Las divisiones bajo las parcelas completas con que quedará. */
  divisiones: DivisionDeContrato[];
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Cómo es una parcela en una fecha: Ganadería (carga animal, UA/ha) y Cultivos (área sembrada menor o igual a la
     * útil) la usan para sus reglas sin leer las tablas de Parcelas. `uso`, `detalleDeUso` y `cedidaATerceros` salen del
     * período de uso que regía en la fecha (`null`, `null` y `false` si no había ninguno).
     */
    'parcelas.obtener_parcela_en_fecha': {
      datos: { parcelaId: string; fecha: string };
      respuesta: {
        codigo: string;
        nombre: string;
        localidadId: string;
        nivel: number;
        activa: boolean;
        superficieTotalM2: string | null;
        superficieUtilM2: string | null;
        uso: string | null;
        detalleDeUso: string | null;
        formaDeTenencia: string;
        cedidaATerceros: boolean;
      };
    };
    /**
     * Los árboles completos de las parcelas pedidas (desde su terreno sin madre hasta la última división, activas o
     * no), con la superficie útil que regía en la fecha: Cultivos saca de ahí los ancestros y descendientes para que un
     * terreno y sus divisiones compartan la superficie sembrada (`diseno-centros-de-costo.md` §4.2).
     */
    'parcelas.rama_de_parcelas': {
      datos: { parcelaIds: string[]; fecha: string };
      respuesta: Array<{
        parcelaId: string;
        madreId: string | null;
        codigo: string;
        nombre: string;
        activa: boolean;
        superficieUtilM2: string | null;
      }>;
    };
    /**
     * La tierra cultivable de una finca en una fecha, sin contar dos veces un terreno y sus divisiones
     * (`diseno-centros-de-costo.md` §4.1). Los avisos no bloquean.
     */
    'parcelas.superficie_cultivable_de_la_finca': {
      datos: { localidadId: string; fecha: string };
      respuesta: {
        superficieM2: string;
        avisos: Array<{ codigo: 'divisiones_mayores_que_el_terreno'; mensaje: string }>;
      };
    };
    /**
     * Lo que Cultivos necesita de un contrato para devengar su renta en especie (`diseno-cultivos.md` §5.11). Lanza
     * `RecursoNoEncontrado` si no existe o el operador no lo ve. Las cantidades van como texto. Con `parcelaIds` (las
     * de la siembra) llena `cubiertas`.
     */
    'parcelas.obtener_contrato_de_renta': {
      datos: { contratoId: string; parcelaIds?: string[] };
      respuesta: ContratoDeRenta;
    };
    /**
     * Los contratos recibidos, vigentes en la fecha y con renta en especie (cantidad o porcentaje) que mandan en alguna
     * de las parcelas, propios o de un terreno del que son división: Cultivos avisa en los costos del ciclo si su renta no está devengada. Con `hasta`, los que rigieron
     * algún día entre `fecha` y `hasta`, aunque ya hayan vencido o terminado: el cierre de un ciclo los usa para
     * ajustar la renta en porcentaje.
     */
    'parcelas.contratos_en_especie_de_parcelas': {
      datos: { parcelaIds: string[]; fecha: string; hasta?: string };
      respuesta: ContratoDeRenta[];
    };
    /**
     * Los contratos recibidos con renta, vigentes en la fecha, sobre divisiones de las parcelas pedidas que no estén entre
     * ellas: Cultivos avisa cuando se siembra el terreno y una división tiene su contrato.
     */
    'parcelas.contratos_de_divisiones': {
      datos: { parcelaIds: string[]; fecha: string };
      respuesta: Array<{ contratoId: string; numero: number; parcelaNombres: string[] }>;
    };
  }
  interface AvisosEntreModulos {
    /**
     * Una parcela se va a inactivar a partir de `fecha`. Cada módulo de rubro lanza su error si la parcela tiene una
     * ocupación o un ciclo abierto; el error deshace la inactivación. Sin escucha, se inactiva.
     */
    'parcelas.parcela_por_inactivar': { parcelaId: string; fecha: string };
    /** Una parcela se va a eliminar. Igual que `parcela_por_inactivar`; sin escucha, se elimina. */
    'parcelas.parcela_por_eliminar': { parcelaId: string };
    /**
     * Se va a cerrar (o eliminar) un período de uso: `hasta` es su último día. Cultivos impide cerrar un uso de
     * cultivo con un ciclo abierto después de `hasta`. Sin escucha, se cierra.
     */
    'parcelas.uso_por_cerrar': { parcelaId: string; usoId: string; uso: string; hasta: string };
    /**
     * La superficie útil de una parcela baja (una medición nueva o una anulada) desde `desde`. Cultivos revisa el área
     * sembrada y lanza su error si ya no cabe; Ganadería puede avisar. Sin escucha, se acepta.
     */
    'parcelas.superficie_por_cambiar': { parcelaId: string; desde: string; superficieUtilM2: string };
    /**
     * Un contrato vigente se va a anular, terminar o editar. `quedara` es cómo queda (nulo al anular). Cultivos lanza su
     * error si el cambio dejaría sin sustento la renta en especie ya devengada; el error deshace el cambio. Sin
     * escucha, se acepta.
     */
    'parcelas.contrato_por_cambiar': {
      contratoId: string;
      cambio: 'anular' | 'terminar' | 'editar';
      quedara: ContratoQueQuedara | null;
    };
  }
}

/**
 * Eventos de `parcelas` (ver `docs/modulos/diseno-parcelas.md` §9.2), del momento en que se confirma la operación.
 * Todos llevan `empresaId`, `localidadId` y `fecha`.
 */
declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /**
     * Se abrió, se cerró o se eliminó un período de uso. `usoAnterior` es el que dejó de regir (nulo si no había) y
     * `usoNuevo` el que rige desde `desde` (nulo si la parcela queda sin uso). `fecha` es el día del cambio.
     */
    'parcelas.uso_cambiado': {
      empresaId: string;
      localidadId: string;
      parcelaId: string;
      fecha: string;
      usoAnterior: string | null;
      usoNuevo: string | null;
      desde: string;
    };
    /**
     * Se registró o se editó un contrato de tenencia. Los montos van en centavos con su `moneda`; `cuotas` lleva el calendario
     * de rentas completo del contrato. `fecha` es el inicio del contrato.
     */
    'parcelas.contrato_registrado': {
      empresaId: string;
      localidadId: string;
      fecha: string;
      contratoId: string;
      clase: string;
      lado: string;
      contraparteId: string;
      fechaDeInicio: string;
      fechaDeFin: string | null;
      formaDeRenta: string | null;
      moneda: string | null;
      montoPorPeriodoCentavos: number | null;
      parcelaIds: string[];
      cuotas: Array<{
        cuotaId: string;
        vencimiento: string;
        periodoDesde: string;
        periodoHasta: string;
        montoCentavos: number | null;
        /** La moneda, el producto y la unidad con que se generó la cuota (cada cuota conserva los suyos tras editar el contrato). */
        moneda: string | null;
        producto: string | null;
        unidadDeEspecie: string | null;
        cantidad: string | null;
      }>;
    };
    /** Se terminó un contrato; `fecha` es la de terminación. */
    'parcelas.contrato_terminado': {
      empresaId: string;
      localidadId: string;
      fecha: string;
      contratoId: string;
      cuotasOmitidas: string[];
    };
    /** Se anuló un contrato registrado por error; `fecha` es el día de la anulación. */
    'parcelas.contrato_anulado': {
      empresaId: string;
      localidadId: string;
      fecha: string;
      contratoId: string;
      cuotasOmitidas: string[];
    };
    /** Se marcó, desmarcó u omitió una cuota de renta; `fecha` es el día del cambio y `estado` el que quedó. */
    'parcelas.cuota_marcada': {
      empresaId: string;
      localidadId: string;
      fecha: string;
      cuotaId: string;
      contratoId: string;
      estado: 'pendiente' | 'documentada' | 'omitida';
      referencia: string | null;
    };
  }
}

export {};
