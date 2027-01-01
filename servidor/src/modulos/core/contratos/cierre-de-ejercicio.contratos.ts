/** Lo que otro módulo tiene pendiente en el año que Contabilidad va a cerrar. */
export interface PendienteDelEjercicio {
  codigo: string;
  mensaje: string;
  /** Sin él, el año se cierra escribiendo un motivo. */
  impide: boolean;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'contabilidad.revisar_cierre_del_ejercicio': {
      datos: { desde: string; hasta: string; fechaDeInicio: string };
      respuesta: PendienteDelEjercicio[] | null;
    };
  }
}
