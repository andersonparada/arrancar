import type { Certificado, ResultadoDeLaConsulta } from '../puertos/certificador-fel.js';
import type { CambiosDelEnvio } from '../puertos/repositorio-del-envio.js';
import { proximoIntento } from './plazos.js';

export interface SituacionDelEnvio {
  /** A dónde vuelve si no llegó: `pendiente` solo si nunca antes pudo haber llegado. */
  siNoSalio: 'pendiente' | 'incierta';
  intentosAntes: number;
  intentos: number;
  minutos: readonly number[];
  /**
   * Un envío anterior pudo haber llegado: un rechazo de ahora no es final hasta confirmarlo, a partir de esta fecha
   * (§7.3). `null` si el rechazo ya es seguro.
   */
  confirmarRechazoEn: Date | null;
  /** Ya hay un rechazo guardado esperando esa confirmación. */
  rechazoPorConfirmar: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sigue tomada: el que la recibió la lee enseguida. */
function recibida({ autorizacion, serie, numero }: Certificado): CambiosDelEnvio {
  const valida = autorizacion && UUID.test(autorizacion) ? autorizacion : null;
  return { estado: 'recibida', autorizacion: valida, serie, numero, codigoDeRechazo: null, motivoDeRechazo: null };
}

type De<R extends ResultadoDeLaConsulta['resultado']> = Extract<ResultadoDeLaConsulta, { resultado: R }>;

const espera = ({ minutos, intentos }: SituacionDelEnvio, reintentarEnSegundos: number | null = null) =>
  proximoIntento(new Date(), { minutos, intentos, reintentarEnSegundos });

const soltar = true as const;

const CAMBIOS: {
  [R in ResultadoDeLaConsulta['resultado']]: (resultado: De<R>, situacion: SituacionDelEnvio) => CambiosDelEnvio;
} = {
  certificado: (resultado) => recibida(resultado),
  rechazado: ({ codigo, mensaje }, { confirmarRechazoEn }) => ({
    estado: confirmarRechazoEn ? 'incierta' : 'rechazada',
    codigoDeRechazo: codigo,
    motivoDeRechazo: mensaje,
    proximoIntentoEn: confirmarRechazoEn ?? new Date(),
    soltar,
  }),
  // Sin gastar intentos: en cuanto se corrija la credencial vuelve a salir.
  credenciales_invalidas: (_resultado, { siNoSalio, intentosAntes }) => ({
    estado: siNoSalio,
    intentos: intentosAntes,
    soltar,
  }),
  no_llego: (_resultado, situacion) => ({
    estado: situacion.siNoSalio,
    proximoIntentoEn: espera(situacion),
    soltar,
  }),
  incierto: ({ reintentarEnSegundos }, situacion) => ({
    estado: 'incierta',
    proximoIntentoEn: espera(situacion, reintentarEnSegundos),
    soltar,
  }),
  // Un envío nunca contesta esto: solo una consulta. Confirma un rechazo pendiente; si no, sigue sin saberse.
  no_existe: (_resultado, situacion) =>
    situacion.rechazoPorConfirmar
      ? { estado: 'rechazada', proximoIntentoEn: new Date(), soltar }
      : { estado: 'incierta', proximoIntentoEn: espera(situacion), soltar },
  rechazado_por_la_sat: () => ({
    estado: 'en_revision',
    motivoDeRevision: 'sin_respuesta',
    motivoDeLaSat: 'El certificador dice que la SAT rechazó este documento.',
    soltar,
  }),
};

export function cambiosPorResultado(resultado: ResultadoDeLaConsulta, situacion: SituacionDelEnvio): CambiosDelEnvio {
  const cambios = CAMBIOS[resultado.resultado] as (r: ResultadoDeLaConsulta, s: SituacionDelEnvio) => CambiosDelEnvio;
  return cambios(resultado, situacion);
}
