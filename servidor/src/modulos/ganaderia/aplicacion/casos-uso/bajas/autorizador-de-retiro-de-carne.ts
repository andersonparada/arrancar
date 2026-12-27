import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MotivoMuyCorto } from '../../../dominio/errores-de-traslados.js';
import { AnimalEnRetiro } from '../../../dominio/errores-de-salidas.js';
import { TIPOS_CON_RETIRO_DE_CARNE, type TipoDeBaja } from '../../../dominio/tipos-de-salida.js';
import type { RetiroDeCarneVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { ConsultasAplicaciones } from '../../puertos/consultas-aplicaciones.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';

const MOTIVO_MINIMO = 10;
const MOTIVO_MAXIMO = 300;

/** El error que dice cuál animal está en retiro (por su arete, para que en una venta de varios se sepa cuál quitar). */
function enRetiro(salida: SalidaParaAutorizar, retiro: RetiroDeCarneVigenteDto): AnimalEnRetiro {
  const cual = salida.arete ? `con arete ${salida.arete} ` : '';
  return new AnimalEnRetiro(
    `El animal ${cual}está en retiro de carne hasta el ${retiro.retiroDeCarneHasta} (${retiro.productoNombre}).`,
    { retiroHasta: retiro.retiroDeCarneHasta, animalId: salida.animalId, arete: salida.arete ?? null },
  );
}

/** El retiro que se aceptó forzar y por qué: lo que queda en la auditoría `autorizar` (`diseno-ganaderia.md` §3.7). */
export interface AutorizacionDeRetiroDeCarne {
  retiro: RetiroDeCarneVigenteDto;
  motivo: string;
}

/** Lo que se necesita saber de la salida para decidir sobre el retiro. */
export interface SalidaParaAutorizar {
  animalId: string;
  fecha: string;
  tipo: TipoDeBaja;
  forzarRetiro: { motivo: string } | null;
  /** El arete del animal, para decir cuál está en retiro cuando se venden varios. */
  arete?: string | null;
}

interface Dependencias {
  aplicaciones: ConsultasAplicaciones;
  permisos: PermisosDelOperador;
  auditoria: Auditoria;
}

/**
 * La carne de un animal en retiro no se vende, no se consume y no se dona (G-14): se rechaza, salvo que quien lo registra
 * traiga un motivo y tenga el permiso `ganaderia.retiros.forzar`. Las demás salidas (muerte, robo, extravío,
 * devolución) no dependen del retiro.
 */
export class AutorizadorDeRetiroDeCarne {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @returns la autorización si se forzó un retiro vigente; `null` si no había retiro que forzar.
   * @throws AnimalEnRetiro si el animal está en retiro y no se pidió forzar.
   * @throws MotivoMuyCorto si el motivo no lleva de 10 a 300 caracteres.
   * @throws AccesoDenegado si se pidió forzar sin el permiso `ganaderia.retiros.forzar`.
   */
  async revisar(operador: Operador, salida: SalidaParaAutorizar): Promise<AutorizacionDeRetiroDeCarne | null> {
    if (!TIPOS_CON_RETIRO_DE_CARNE.includes(salida.tipo)) return null;
    const retiro = await this.dependencias.aplicaciones.retiroDeCarne(salida.animalId, salida.fecha);
    if (!retiro) return null;
    return this.decidir(operador, salida.forzarRetiro, { retiro, rechazo: enRetiro(salida, retiro) });
  }

  /**
   * Con un retiro vigente: se rechaza con `rechazo`, salvo que se fuerce con motivo y permiso.
   * @throws el rechazo, MotivoMuyCorto o AccesoDenegado.
   */
  async decidir(
    operador: Operador,
    forzar: { motivo: string } | null,
    { retiro, rechazo }: { retiro: RetiroDeCarneVigenteDto; rechazo: AnimalEnRetiro },
  ): Promise<AutorizacionDeRetiroDeCarne> {
    if (forzar === null) throw rechazo;
    const motivo = forzar.motivo.trim();
    if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO)
      throw new MotivoMuyCorto(
        `El motivo para forzar el retiro lleva de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`,
      );
    if (!(await this.dependencias.permisos.tiene(operador, 'ganaderia.retiros.forzar')))
      throw new AccesoDenegado('No tiene permiso para sacar del hato un animal en retiro de carne.');
    return { retiro, motivo };
  }

  /** Deja la autorización en la auditoría (`autorizar`, recurso permanente `ganaderia.retiros`), con quién la dio. */
  async registrar(
    operador: Operador,
    autorizacion: AutorizacionDeRetiroDeCarne,
    baja: { bajaId: string; animalId?: string; loteId?: string; tipo: TipoDeBaja },
  ): Promise<void> {
    const { retiro, motivo } = autorizacion;
    await this.dependencias.auditoria.registrar({
      recurso: 'ganaderia.retiros',
      registroId: baja.bajaId,
      accion: 'autorizar',
      anterior: {
        operacion: baja.tipo === 'venta' ? 'venta' : 'baja',
        bajaId: baja.bajaId,
        ...(baja.animalId ? { animalId: baja.animalId } : { loteId: baja.loteId }),
        productoId: retiro.productoId,
        aplicacionId: retiro.aplicacionId,
        retiroHasta: retiro.retiroDeCarneHasta,
        autorizadoPor: operador.usuarioId,
      },
      motivo,
    });
  }
}
