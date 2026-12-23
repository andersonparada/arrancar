import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { momentoMasLleno, momentosDeOcupacion, noCabeEn } from '../../../dominio/area-disponible.js';
import {
  AreaSembradaEntreDivisiones,
  AreaSembradaMayorQueUtil,
  ParcelaConCicloAbierto,
} from '../../../dominio/errores-de-ciclos.js';
import { usoAdmiteLaClase } from '../../../dominio/reglas-de-clase.js';
import { centesimasATexto, textoACentesimas } from '../../../dominio/superficie.js';
import type { TierraSembrada } from '../../../dominio/tierra-sembrada.js';
import type { ConversorDeSuperficies } from '../../conversor-de-superficies.js';
import type { LectorDeTierraSembrada } from '../../lector-de-tierra-sembrada.js';
import type { CandadosDeParcelas, OcupacionDeParcelas, ParcelasVisibles } from '../../puertos/siembras.js';

/**
 * Lo que Cultivos responde a los cuatro avisos de Parcelas (`diseno-cultivos.md` §3.3): corren en la transacción de
 * Parcelas, así que el error que lanzan deshace el cambio que se iba a hacer.
 */
export class AtenderAvisosDeParcelas {
  constructor(
    private readonly dependencias: {
      ocupacion: OcupacionDeParcelas;
      parcelas: ParcelasVisibles;
      candados: CandadosDeParcelas;
      tierra: Pick<LectorDeTierraSembrada, 'de'>;
      superficies: Pick<ConversorDeSuperficies, 'paraMostrar'>;
    },
  ) {}

  /** Toma el mismo candado que el validador del área: un ciclo que se crea a la vez espera a este aviso. */
  private bloquear(parcelaId: string): Promise<void> {
    return this.dependencias.candados.tomar([parcelaId]);
  }

  /** @throws ParcelaConCicloAbierto si la parcela tiene un ciclo abierto o una plantación vigente. */
  async porInactivar(operador: Operador, aviso: { parcelaId: string; fecha: string }): Promise<void> {
    await this.bloquear(aviso.parcelaId);
    const { ocupacion, parcelas } = this.dependencias;
    const ciclos = await ocupacion.abiertasDe([aviso.parcelaId], null);
    const plantaciones = await ocupacion.plantacionesVigentesDe(aviso.parcelaId);
    if (ciclos.length === 0 && plantaciones.length === 0) return;
    const { codigo } = await parcelas.enFecha(operador, aviso.parcelaId, aviso.fecha);
    const usos = [
      ...ciclos.map((ciclo) => `ciclo ${ciclo.codigoDelCiclo}`),
      ...plantaciones.map((p) => `plantación ${p}`),
    ];
    throw new ParcelaConCicloAbierto(
      `La parcela ${codigo} está en uso: ${usos.join(', ')}. Ciérrelos antes de inactivarla.`,
    );
  }

  /** @throws ParcelaConCicloAbierto si algún ciclo o plantación, de cualquier estado, usó la parcela. */
  async porEliminar(operador: Operador, aviso: { parcelaId: string }): Promise<void> {
    await this.bloquear(aviso.parcelaId);
    if ((await this.dependencias.ocupacion.usosEnHistorial(aviso.parcelaId)) === 0) return;
    throw new ParcelaConCicloAbierto(
      'La parcela tiene ciclos o plantaciones en su historia: inactívela en vez de eliminarla.',
    );
  }

  /** @throws ParcelaConCicloAbierto si un ciclo abierto que necesita ese uso sigue después de `hasta`. */
  async usoPorCerrar(operador: Operador, aviso: { parcelaId: string; uso: string; hasta: string }): Promise<void> {
    await this.bloquear(aviso.parcelaId);
    const abiertos = await this.dependencias.ocupacion.abiertasDe([aviso.parcelaId], null);
    const siguen = abiertos.filter(
      (ciclo) => usoAdmiteLaClase(aviso.uso, ciclo.clase) && (ciclo.hasta === null || ciclo.hasta > aviso.hasta),
    );
    if (siguen.length === 0) return;
    throw new ParcelaConCicloAbierto(
      `El uso no se puede cerrar el ${aviso.hasta}: el ciclo ${siguen.map((c) => c.codigoDelCiclo).join(', ')} sigue después.`,
    );
  }

  /**
   * Lo sembrado en la parcela y en sus divisiones tiene que caber en la medida nueva; una división que baja la suya
   * solo mira lo propio (y lo que tenga debajo).
   * @throws AreaSembradaMayorQueUtil o AreaSembradaEntreDivisiones si ya no cabe.
   */
  async superficiePorCambiar(
    operador: Operador,
    aviso: { parcelaId: string; desde: string; superficieUtilM2: string },
  ): Promise<void> {
    await this.bloquear(aviso.parcelaId);
    const pedido = { parcelaIds: [aviso.parcelaId], fecha: aviso.desde };
    const tierra = await this.dependencias.tierra.de(operador, pedido);
    const abiertos = tierra.ocupacionDe(aviso.parcelaId);
    const momentos = momentosDeOcupacion(abiertos, { desde: aviso.desde, hasta: null });
    const peor = momentoMasLleno(aviso.parcelaId, momentos);
    const util = textoACentesimas(aviso.superficieUtilM2);
    if (!noCabeEn(peor, util)) return;
    const { ocupadaCentesimas: ocupada, entreDivisiones } = peor;
    throw await this.noCabe(operador, { tierra, parcelaId: aviso.parcelaId, ocupada, util, entreDivisiones });
  }

  private async noCabe(
    operador: Operador,
    caso: { tierra: TierraSembrada; parcelaId: string; ocupada: number; util: number; entreDivisiones: boolean },
  ): Promise<AreaSembradaMayorQueUtil> {
    const nodo = caso.tierra.conAncestros(caso.parcelaId)[0]!;
    const detalles = { utilM2: centesimasATexto(caso.util), ocupadaM2: centesimasATexto(caso.ocupada) };
    if (!caso.entreDivisiones) return new AreaSembradaMayorQueUtil(nodo.codigo, detalles);
    const { superficies } = this.dependencias;
    const ocupada = await superficies.paraMostrar(operador, caso.ocupada);
    const util = await superficies.paraMostrar(operador, caso.util);
    const mensaje = `${nodo.nombre} tiene ${ocupada} sembradas entre todas sus divisiones, y con esta medida solo mediría ${util}.`;
    return new AreaSembradaEntreDivisiones(nodo.codigo, detalles, { mensaje });
  }
}
