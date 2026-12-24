import { Readable } from 'node:stream';
import type { Almacenamiento } from '../aplicacion/almacenamiento.js';
import type { Auditoria, EntradaDeAuditoria } from '../aplicacion/auditoria.js';
import type { Correlativos, NumeroAsignado } from '../aplicacion/correlativos.js';
import type { ContextoEmpresa } from '../aplicacion/contexto-empresa.js';
import type { Operador } from '../aplicacion/operador.js';
import type { PublicadorEventos } from '../aplicacion/publicador-eventos.js';
import type { Reloj } from '../aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../aplicacion/unidad-de-trabajo.js';
import type { EventoDominio } from '../dominio/evento-dominio.js';
import { CorrelativoNoPuedeBajar, exigirNumeroDeCorrelativoEnRango } from '../dominio/numero-de-correlativo.js';
import { ConsultaFueraDeUnidadDeTrabajo, EmpresaNoEsNueva } from '../infraestructura/unidad-de-trabajo-postgres.js';

/** Ejecuta el trabajo tal cual y recuerda con qué contexto se pidió, para comprobarlo en las pruebas. */
export class UnidadDeTrabajoEnMemoria implements UnidadDeTrabajo {
  readonly contextos: ContextoEmpresa[] = [];
  /** Ids con que se pidió `ejecutarEnEmpresaNueva`. */
  readonly empresasNuevas: string[] = [];

  private abiertas = 0;

  async ejecutar<Resultado>(contexto: ContextoEmpresa, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    this.contextos.push(contexto);
    this.abiertas++;
    try {
      return await trabajo();
    } finally {
      this.abiertas--;
    }
  }

  consultar<Resultado>(contexto: ContextoEmpresa, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    return this.ejecutar(contexto, trabajo);
  }

  aislar<Resultado>(trabajo: () => Promise<Resultado>): Promise<Resultado> {
    return trabajo();
  }

  ejecutarEnOtraCuenta<Resultado>(_contexto: unknown, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    return trabajo();
  }

  ejecutarEnEmpresaNueva<Resultado>(empresaId: string, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    if (this.abiertas === 0) throw new ConsultaFueraDeUnidadDeTrabajo();
    if (this.empresasNuevas.includes(empresaId)) throw new EmpresaNoEsNueva();
    this.empresasNuevas.push(empresaId);
    return trabajo();
  }
}

/** Guarda los eventos publicados en vez de enviarlos. */
export class PublicadorEventosEnMemoria implements PublicadorEventos {
  readonly publicados: EventoDominio[] = [];

  async publicar(eventos: readonly EventoDominio[]): Promise<void> {
    this.publicados.push(...eventos);
  }

  nombres(): string[] {
    return this.publicados.map((evento) => evento.nombre);
  }
}

/** Guarda lo auditado para comprobarlo en las pruebas. */
export class AuditoriaEnMemoria implements Auditoria {
  readonly entradas: EntradaDeAuditoria[] = [];

  async registrar(entrada: EntradaDeAuditoria): Promise<void> {
    this.entradas.push(entrada);
  }

  acciones(): string[] {
    return this.entradas.map(({ recurso, accion }) => `${recurso}:${accion}`);
  }
}

/**
 * Correlativos en memoria: un contador por clave (y por año, si `reiniciaCadaAnio`). No modela empresas
 * distintas ni el rollback: eso lo prueba `correlativos-postgres.prueba.ts` contra la base real.
 */
export class CorrelativosEnMemoria implements Correlativos {
  private readonly contadores = new Map<string, number>();

  constructor(private readonly reiniciaCadaAnio = false) {}

  siguiente(clave: string, fecha: string): Promise<NumeroAsignado> {
    return this.reservar(clave, fecha, 1);
  }

  async reservar(clave: string, fecha: string, cantidad: number): Promise<NumeroAsignado> {
    const { numero, anio } = await this.proximo(clave, fecha);
    this.contadores.set(`${clave}|${anio}`, numero + cantidad - 1);
    return { numero, anio };
  }

  async proximo(clave: string, fecha: string): Promise<NumeroAsignado> {
    const anio = this.reiniciaCadaAnio ? Number(fecha.slice(0, 4)) : 0;
    return { numero: (this.contadores.get(`${clave}|${anio}`) ?? 0) + 1, anio };
  }

  /** Imita las reglas de la base: rango de 1 a 9 999 999 y solo hacia arriba. */
  async fijarProximo(clave: string, fecha: string, numero: number): Promise<void> {
    exigirNumeroDeCorrelativoEnRango(numero);
    const { numero: actual, anio } = await this.proximo(clave, fecha);
    if (numero < actual) throw new CorrelativoNoPuedeBajar(actual, numero);
    this.contadores.set(`${clave}|${anio}`, numero - 1);
  }
}

/** Operador de prueba: un propietario (sin superacceso) trabajando en su empresa. */
export function operadorDePrueba(cambios: Partial<Operador> = {}): Operador {
  return {
    usuarioId: crypto.randomUUID(),
    cuentaId: crypto.randomUUID(),
    empresaId: crypto.randomUUID(),
    esSuperacceso: false,
    ...cambios,
  };
}

export class AlmacenamientoEnMemoria implements Almacenamiento {
  readonly contenidos = new Map<string, Buffer>();

  async guardar(ruta: string, contenido: Buffer): Promise<void> {
    this.contenidos.set(ruta, contenido);
  }

  async leer(ruta: string): Promise<Readable> {
    const contenido = this.contenidos.get(ruta);
    if (!contenido) throw new Error(`No existe ${ruta}`);
    return Readable.from(contenido);
  }

  async eliminar(ruta: string): Promise<void> {
    this.contenidos.delete(ruta);
  }
}

/** Un reloj parado en una fecha (`AAAA-MM-DD`) para que las pruebas no dependan del día en que corren. */
export class RelojFijo implements Reloj {
  constructor(public fecha = '2026-09-29') {}

  async hoy(_contexto: ContextoEmpresa): Promise<string> {
    return this.fecha;
  }
}
