import type { ResultadoDeLaConsulta } from '../puertos/certificador-fel.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import type { AnotadorDeResultados } from './anotar-resultado.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import type { Emisor } from './enviar.js';
import { puedeReenviarseDesde } from './plazos.js';
import type { Llamada } from './preparar-llamada.js';

interface Piezas {
  emisor: Emisor;
  anotador: AnotadorDeResultados;
}

/** Lo que se hace con algo que no se sabe si llegó: preguntar antes de repetir (§7.3). */
export class Consultor {
  constructor(
    private readonly dependencias: DependenciasDelMotor,
    private readonly piezas: Piezas,
  ) {}

  /** @returns si quedó recibida y falta leerla. */
  async consultar(tomada: Tomada, llamada: Llamada): Promise<boolean> {
    const { certificador, solicitud, acceso } = llamada;
    if (!certificador.capacidades.consultaPorReferencia) return this.sinConsulta(tomada, llamada);
    const empezoEn = new Date();
    const resultado = await certificador.consultar(solicitud.id, acceso);
    const hecho = { tomada, llamada, resultado, intento: { accion: 'consultar' as const, empezoEn } };
    if (resultado.resultado === 'no_existe' && !solicitud.codigoDeRechazo) {
      await this.piezas.anotador.dejarConstancia(hecho);
      return this.reenviar(tomada, llamada);
    }
    const anotarlo = async () => {
      await this.anotar(tomada, llamada, { resultado, empezoEn });
      return resultado.resultado === 'certificado';
    };
    // Con un rechazo por confirmar, «no existe» lo confirma sin reenviar, pero no antes del margen: «Reintentar» solo
    // adelanta la consulta y el certificador puede seguir trabajando en el primer envío.
    if (resultado.resultado !== 'no_existe') return anotarlo();
    return this.trasElMargen(tomada, llamada, {
      seguir: anotarlo,
      alEsperar: () => this.piezas.anotador.dejarConstancia(hecho),
    });
  }

  /**
   * Sin poder preguntar, solo se repite si devuelve el original o si una persona lo decidió. Un rechazo tras un envío
   * que pudo haber llegado lo revisa una persona.
   */
  private async sinConsulta(tomada: Tomada, llamada: Llamada): Promise<boolean> {
    const { certificador, solicitud, operador } = llamada;
    const devuelveElOriginal = certificador.capacidades.alRepetirReferencia === 'devuelve_el_original';
    const sePuedeRepetir = devuelveElOriginal && !solicitud.codigoDeRechazo;
    if (sePuedeRepetir || solicitud.reenvioAutorizadoPor) return this.reenviar(tomada, llamada);
    const { unidadDeTrabajo, envio } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () =>
      cambiarConMiToma(envio, tomada, { estado: 'en_revision', motivoDeRevision: 'sin_respuesta', soltar: true }),
    );
    return false;
  }

  private reenviar(tomada: Tomada, llamada: Llamada): Promise<boolean> {
    return this.trasElMargen(tomada, llamada, { seguir: () => this.piezas.emisor.enviar(tomada, llamada) });
  }

  /** Se espera un margen desde el último envío: el certificador puede seguir trabajando en él. */
  private async trasElMargen(
    tomada: Tomada,
    llamada: Llamada,
    { seguir, alEsperar }: { seguir: () => Promise<boolean>; alEsperar?: () => Promise<void> },
  ): Promise<boolean> {
    const { politica, unidadDeTrabajo, envio } = this.dependencias;
    const margen = await politica.minutosAntesDeReenviar(llamada.operador);
    const desde = puedeReenviarseDesde(llamada.solicitud.enviadaEn, margen);
    if (desde <= new Date()) return seguir();
    await alEsperar?.();
    await unidadDeTrabajo.ejecutar(llamada.operador, () =>
      cambiarConMiToma(envio, tomada, { proximoIntentoEn: desde, soltar: true }),
    );
    return false;
  }

  private anotar(
    tomada: Tomada,
    llamada: Llamada,
    { resultado, empezoEn }: { resultado: ResultadoDeLaConsulta; empezoEn: Date },
  ): Promise<void> {
    const intentos = llamada.solicitud.intentos + 1;
    const intento = { accion: 'consultar' as const, empezoEn };
    return this.dependencias.unidadDeTrabajo.ejecutar(llamada.operador, async () => {
      await cambiarConMiToma(this.dependencias.envio, tomada, { intentos });
      await this.piezas.anotador.anotar({ tomada, llamada, resultado, intento, intentos, siNoSalio: 'incierta' });
    });
  }
}
