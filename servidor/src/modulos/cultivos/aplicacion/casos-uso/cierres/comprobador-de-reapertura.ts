import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { seTraslapan, type RangoDeFechas } from '../../../dominio/area-disponible.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AreaSembradaEntreDivisiones, AreaSembradaMayorQueUtil } from '../../../dominio/errores-de-ciclos.js';
import {
  ParcelaOcupadaAlReabrir,
  PlantacionNuevaEnLaParcela,
  ReaperturaRechazadaPorConfiguracion,
  type OcupanteDeParcela,
} from '../../../dominio/errores-de-reapertura.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { ValidadorDeAreaSembrada } from '../../validador-de-area-sembrada.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ConfiguracionDeCierre } from '../../puertos/cierres.js';
import type { OcupacionDeParcelas, ParcelasVisibles } from '../../puertos/siembras.js';
import { fechaLegible } from './resumen-de-renta-del-contrato.js';

export interface DependenciasDeReapertura {
  validador: Pick<ValidadorDeAreaSembrada, 'validar'>;
  ocupacion: Pick<OcupacionDeParcelas, 'abiertasDe' | 'plantacionesOcupantesDe'>;
  parcelas: ParcelasVisibles;
  configuracion: Pick<ConfiguracionDeCierre, 'reabrirConParcelaOcupada'>;
}

/** La parcela de un ciclo que se quiere reabrir, con lo que la ocupa hoy. */
interface ParcelaPorReabrir {
  parcela: ParcelaDeCiclo;
  nombre: string;
  rango: RangoDeFechas;
  ocupantes: Ocupante[];
}

/** Quien ocupa la parcela y hasta cuándo (nulo si sigue abierto). */
type Ocupante = OcupanteDeParcela & { hasta: string | null };

/**
 * Reabrir un ciclo no deja la parcela con el área doble (`diseno-cultivos.md`, CU-8: tercera revisión). La ocupación del
 * ciclo reabierto se mide con sus fechas reales, de la siembra a la fecha del cierre que se revierte, y pasa por el mismo
 * validador del área que se exige al sembrar. Una formación perdida no se reabre si la parcela ya tiene otra plantación.
 */
export class ComprobadorDeReapertura {
  constructor(private readonly dependencias: DependenciasDeReapertura) {}

  /**
   * @returns los avisos de traslape permitido (siembra en relevo).
   * @throws PlantacionNuevaEnLaParcela si una formación perdida ya tiene otra plantación en su parcela.
   * @throws ReaperturaRechazadaPorConfiguracion con `rechazar` y otro ocupante posterior.
   * @throws ParcelaOcupadaAlReabrir si el área quedaría doble.
   */
  async comprobar(operador: Operador, entrada: { ciclo: Ciclo; hasta: string }): Promise<AvisoDeCierre[]> {
    const datos = entrada.ciclo.instantanea();
    if (datos.clase === 'campana') return [];
    // La formación nunca dejó el terreno: su ocupación es continua, sin corte en la fecha del cierre.
    const hasta = datos.clase === 'formacion' ? null : entrada.hasta;
    const rango = { desde: datos.fechaDeSiembra ?? datos.fechaDeSiembraPlaneada, hasta };
    const modo = await this.dependencias.configuracion.reabrirConParcelaOcupada(operador);
    const casos: ParcelaPorReabrir[] = [];
    for (const parcela of datos.parcelas) {
      const caso = await this.parcelaPorReabrir(operador, { ciclo: entrada.ciclo, parcela, rango });
      if (datos.clase === 'formacion') this.exigirSinPlantacion(caso);
      else if (modo === 'rechazar') this.exigirSinOcupantePosterior(caso);
      casos.push(caso);
    }
    await this.exigirAreaLibre(operador, { ciclo: entrada.ciclo, rango, casos });
    return casos.flatMap((caso) => this.avisosDe(caso));
  }

  private async parcelaPorReabrir(
    operador: Operador,
    entrada: { ciclo: Ciclo; parcela: ParcelaDeCiclo; rango: RangoDeFechas },
  ): Promise<ParcelaPorReabrir> {
    const { ocupacion } = this.dependencias;
    const { ciclo, parcela, rango } = entrada;
    const ciclos = await ocupacion.abiertasDe([parcela.parcelaId], ciclo.id.valor);
    const plantaciones = await ocupacion.plantacionesOcupantesDe(parcela.parcelaId);
    const deCiclos = ciclos
      .filter((c) => !c.asociado)
      .map((c): Ocupante => ({ tipo: 'ciclo', codigo: c.codigoDelCiclo, desde: c.desde, hasta: c.hasta }));
    const dePlantaciones = plantaciones.map((p): Ocupante => ({ tipo: 'plantacion', ...p, hasta: null }));
    const nombre = await this.nombreDe(operador, { parcelaId: parcela.parcelaId, fecha: rango.desde });
    return { parcela, nombre, rango, ocupantes: [...deCiclos, ...dePlantaciones] };
  }

  /** Una formación perdida no se reabre con otra plantación en la parcela, sin importar la configuración. */
  private exigirSinPlantacion(caso: ParcelaPorReabrir): void {
    const otra = caso.ocupantes.find((ocupante) => ocupante.tipo === 'plantacion');
    if (otra)
      throw new PlantacionNuevaEnLaParcela({ parcela: caso.nombre, plantacion: otra.codigo, desde: otra.desde });
  }

  /** Con `rechazar`, cualquier plantación o ciclo que empiece después de la siembra impide reabrir un anual. */
  private exigirSinOcupantePosterior(caso: ParcelaPorReabrir): void {
    const posteriores = caso.ocupantes.filter((o) => o.tipo === 'plantacion' || o.desde > caso.rango.desde);
    if (posteriores.length > 0)
      throw new ReaperturaRechazadaPorConfiguracion({ parcela: caso.nombre, ocupantes: posteriores });
  }

  /**
   * Todas las parcelas juntas: dos divisiones del mismo ciclo suman en su terreno. Si lo que no cabe es el terreno con
   * sus divisiones, el error del validador ya lo dice.
   */
  private async exigirAreaLibre(
    operador: Operador,
    { ciclo, rango, casos }: { ciclo: Ciclo; rango: RangoDeFechas; casos: ParcelaPorReabrir[] },
  ): Promise<void> {
    const datos = ciclo.instantanea();
    const parcelas = casos.map(({ parcela }) => ({
      parcelaId: parcela.parcelaId,
      areaCentesimas: parcela.areaSembradaCentesimas,
    }));
    try {
      await this.dependencias.validador.validar(operador, {
        ...{ localidadId: datos.localidadId, clase: datos.clase, rango, parcelas },
        ...{ asociadoACicloId: datos.asociadoACicloId, excluirCicloId: datos.id.valor },
      });
    } catch (error) {
      if (!(error instanceof AreaSembradaMayorQueUtil) || error instanceof AreaSembradaEntreDivisiones) throw error;
      const caso = casos.find(({ parcela }) => parcela.parcelaId === error.parcelaId) ?? casos[0]!;
      throw new ParcelaOcupadaAlReabrir({ parcela: caso.nombre, ocupantes: this.queTraslapan(caso) });
    }
  }

  /** Lo que tiene la parcela en el rango del ciclo reabierto: si pasó el validador es un traslape permitido (relevo). */
  private avisosDe(caso: ParcelaPorReabrir): AvisoDeCierre[] {
    return this.queTraslapan(caso).map((ocupante) => ({
      codigo: 'parcela_con_otro_ocupante',
      mensaje: `La parcela ${caso.nombre} ya tiene ${ocupante.tipo === 'ciclo' ? 'el ciclo' : 'la plantación'} ${ocupante.codigo} desde ${fechaLegible(ocupante.desde)}.`,
    }));
  }

  private queTraslapan(caso: ParcelaPorReabrir): Ocupante[] {
    return caso.ocupantes.filter((ocupante) => seTraslapan(ocupante, caso.rango));
  }

  private async nombreDe(operador: Operador, entrada: { parcelaId: string; fecha: string }): Promise<string> {
    try {
      return (await this.dependencias.parcelas.enFecha(operador, entrada.parcelaId, entrada.fecha)).nombre;
    } catch (error) {
      if (error instanceof RecursoNoEncontrado) return entrada.parcelaId;
      throw error;
    }
  }
}
