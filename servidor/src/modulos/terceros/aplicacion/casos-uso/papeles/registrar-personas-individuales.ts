import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Dpi } from '../../../../core/compartido/dominio/objetos-valor/dpi.js';
import { Nit } from '../../../../core/compartido/dominio/objetos-valor/nit.js';
import { FaltaElApellido, LoteDePersonasInvalido, TerceroInactivo } from '../../../dominio/errores.js';
import { IdentidadDeTercero } from '../../../dominio/identidad-de-tercero.js';
import { Tercero } from '../../../dominio/tercero.js';
import { NitYaRegistrado } from '../../errores.js';
import type { RepositorioTerceros } from '../../puertos/repositorios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioTerceros;
}

export interface PersonaIndividualPedida {
  nombres: string;
  apellidos: string;
  dpi: string | null;
  nit: string | null;
}

export interface PersonaIndividualRegistrada {
  terceroId: string;
  creado: boolean;
  nombre: string;
}

/** Persona ya validada, lista para guardar. */
interface PersonaValidada {
  identidad: IdentidadDeTercero;
  dpi: Dpi | null;
  nit: Nit | null;
}

/** Máximo de personas por lote (el mismo del alta rápida de Planilla). */
export const MAXIMO_DE_PERSONAS_POR_LOTE = 200;

/**
 * Atiende la orden `terceros.registrar_personas_individuales`: el alta rápida de Planilla crea de un golpe a las
 * personas que llegan a trabajar. Corre en la transacción de quien la manda (cualquier rechazo deshace todo el lote).
 * Con DPI reutiliza al tercero que ya lo tenga; una persona repetida dentro del mismo lote por DPI sale una sola vez.
 * El alta no audita (no es baja, inactivación ni anulación); la autoría la fija la transacción y los eventos de
 * dominio no se publican porque la transacción aún no está confirmada.
 */
export class RegistrarPersonasIndividuales {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws LoteDePersonasInvalido si el lote viene vacío o pasa de 200.
   * @throws FaltaElNombre o FaltaElApellido si a alguien le falta.
   * @throws DpiInvalido o NitInvalido si un número no sirve.
   * @throws TerceroInactivo si el DPI es de un tercero inactivo.
   * @throws NitYaRegistrado si el NIT es de otro tercero.
   */
  async ejecutar(
    operador: Operador,
    personas: PersonaIndividualPedida[],
  ): Promise<{ personas: PersonaIndividualRegistrada[] }> {
    this.exigirLoteValido(personas);
    const validadas = personas.map((persona) => this.validar(persona));
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const registradas: PersonaIndividualRegistrada[] = [];
      for (const persona of validadas) registradas.push(await this.registrar(operador, persona));
      return { personas: registradas };
    });
  }

  private exigirLoteValido(personas: PersonaIndividualPedida[]): void {
    if (personas.length === 0 || personas.length > MAXIMO_DE_PERSONAS_POR_LOTE) {
      throw new LoteDePersonasInvalido(`El lote debe traer de 1 a ${MAXIMO_DE_PERSONAS_POR_LOTE} personas.`);
    }
  }

  private validar({ nombres, apellidos, dpi, nit }: PersonaIndividualPedida): PersonaValidada {
    const identidad = IdentidadDeTercero.crear('individual', {
      nombres,
      apellidos: apellidos.trim() || null,
      razonSocial: null,
      nombreComercial: null,
    });
    if (!apellidos.trim()) throw new FaltaElApellido('Escriba al menos un apellido de la persona.');
    return { identidad, dpi: dpi?.trim() ? Dpi.crear(dpi) : null, nit: nit?.trim() ? Nit.crear(nit) : null };
  }

  private async registrar(operador: Operador, persona: PersonaValidada): Promise<PersonaIndividualRegistrada> {
    const { repositorio } = this.dependencias;
    const existente = persona.dpi ? await repositorio.buscarPorDpi(persona.dpi.valor) : null;
    if (existente) return this.reutilizar(existente);
    await this.exigirNitLibre(persona.nit);
    const tercero = Tercero.registrar(Identificador.desde(operador.cuentaId), {
      ...persona,
      telefono: null,
      whatsapp: null,
      correo: null,
      ubicacion: { departamentoCodigo: null, municipioCodigo: null, direccion: null },
      fotoArchivoId: null,
      notas: null,
      activo: true,
    });
    await repositorio.agregar(tercero);
    return { terceroId: tercero.id.valor, creado: true, nombre: tercero.nombreParaMostrar };
  }

  private reutilizar(tercero: Tercero): PersonaIndividualRegistrada {
    if (!tercero.instantanea().activo) throw new TerceroInactivo();
    return { terceroId: tercero.id.valor, creado: false, nombre: tercero.nombreParaMostrar };
  }

  private async exigirNitLibre(nit: Nit | null): Promise<void> {
    if (!nit || nit.esConsumidorFinal()) return;
    const otro = await this.dependencias.repositorio.buscarPorNit(nit.valor);
    if (otro) throw new NitYaRegistrado(otro.nombreParaMostrar);
  }
}
