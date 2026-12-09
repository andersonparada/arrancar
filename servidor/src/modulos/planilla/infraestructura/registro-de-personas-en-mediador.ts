import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/terceros.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  ConsultaDeInscripcion,
  PersonaARegistrar,
  PersonaRegistrada,
  RegistroDePersonas,
} from '../aplicacion/puertos/puertos-de-la-ficha.js';
import type { EstadoDeInscripcion } from '../dominio/datos-patronales.js';
import type { RepositorioDeDatosPatronales } from '../aplicacion/puertos/repositorio-de-datos-patronales.js';

/** Manda a Terceros la orden de registrar personas, dentro de la transacción del alta rápida. */
export class RegistroDePersonasEnMediador implements RegistroDePersonas {
  async registrar(operador: Operador, personas: PersonaARegistrar[]): Promise<PersonaRegistrada[]> {
    const respuesta = await mediador.enviar(operador, 'terceros.registrar_personas_individuales', { personas });
    return respuesta.personas;
  }
}

/** La empresa cotiza al IGSS si está inscrita o su inscripción está en trámite (D22-13, D22-19). */
export class InscripcionEnDatosPatronales implements ConsultaDeInscripcion {
  constructor(private readonly datos: RepositorioDeDatosPatronales) {}

  async estado(): Promise<EstadoDeInscripcion> {
    return (await this.datos.obtener())?.estadoDeInscripcion ?? 'no_inscrita';
  }

  async cotizaIgss(): Promise<boolean> {
    const estado = await this.estado();
    return estado === 'inscrita' || estado === 'en_tramite';
  }
}
