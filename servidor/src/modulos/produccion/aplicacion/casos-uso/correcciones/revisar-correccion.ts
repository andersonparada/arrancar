import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaDeAplicacion, type AvisoDeCorreccion } from '../../../dominio/correccion.js';
import { LoteNoSePuedeCorregir } from '../../../dominio/errores-de-correccion.js';
import type { CorreccionGuardada, LoteCorregible } from '../../puertos/repositorio-de-correcciones.js';
import { avisosDeLaCorreccion } from './avisos-de-correccion.js';
import { CalculadoraDeCorrecciones, cambiaAlgo, type LineaCalculada } from './calcular-correccion.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';

export interface PorRevisar {
  lote: LoteCorregible;
  pedidas: readonly { articuloId: string; cantidadCorrecta: string }[];
  boletaArchivoId: string | null;
  /** Toma el candado de todas las bodegas: solo al aprobar. */
  bloquear: boolean;
}

export interface Revision {
  lineas: LineaCalculada[];
  avisos: AvisoDeCorreccion[];
  fecha: string;
  huella: string;
}

export const pedidasDe = (correccion: CorreccionGuardada) =>
  correccion.renglones
    .filter((r) => r.cantidadAnterior !== r.cantidadCorrecta)
    .map(({ articuloId, cantidadCorrecta }) => ({ articuloId, cantidadCorrecta }));

/** Lo revisado: pesos, boleta, avisos, fecha y el costo vigente. Si algo cambia, se vuelve a mostrar (O5). */
function huellaDe({ lineas, avisos, fecha }: Omit<Revision, 'huella'>, boletaArchivoId: string | null): string {
  const pesos = lineas.map((l) => [l.articuloId, l.producto.buena, l.buenaNueva, l.costo, l.costoNuevo]);
  const contenido = JSON.stringify({ pesos, avisos, fecha, boletaArchivoId });
  return createHash('sha256').update(contenido).digest('hex');
}

/** Todos los controles de D2 §7; se corren al pedir, al ver la ficha y otra vez, completos, al aprobar. */
export class RevisorDeCorrecciones {
  private readonly calculadora: CalculadoraDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.calculadora = new CalculadoraDeCorrecciones(dependencias);
  }

  /** @throws ArticuloYaContado, CorreccionMalEscrita, LoteNoSePuedeCorregir, LoteMalEscrito. */
  async revisar(operador: Operador, porRevisar: PorRevisar): Promise<Revision> {
    const { lote, pedidas, boletaArchivoId, bloquear } = porRevisar;
    const lineas = await this.calculadora.calcular(operador, lote, pedidas);
    const conteos = await this.dependencias.deCorrecciones.revisarConteos(operador, {
      ...{ fechaDelLote: lote.fecha, anotadoEn: lote.anotadoEn, bodegaDelLote: lote.bodegaDeProductoId },
      articulos: lineas
        .filter((l) => l.diferencia !== 0n)
        .map((l) => ({ articuloId: l.articuloId, sentido: l.diferencia > 0n ? 1 : -1 })),
      ...{ ajustesDelLote: lote.ajusteIds, bloquear },
      entradasConCambioDeCosto: lineas.filter(cambiaAlgo).map((l) => l.producto.movimientoId),
    });
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = await this.fechaDe(operador, lote, hoy);
    const avisos = avisosDeLaCorreccion({
      ...{ lineas, conteos, fechaDelLote: lote.fecha, hoy, tieneBoleta: boletaArchivoId !== null },
      anotoElLote: lote.anotadoPor === operador.usuarioId,
    });
    const revision = { lineas, avisos, fecha };
    return { ...revision, huella: huellaDe(revision, boletaArchivoId) };
  }

  /** La fecha que llevaría corregir hoy el lote. @throws LoteNoSePuedeCorregir */
  async fechaDeAplicacion(operador: Operador, lote: LoteCorregible): Promise<string> {
    return this.fechaDe(operador, lote, await this.dependencias.reloj.hoy(operador));
  }

  /** Con el mes del lote abierto, su fecha; cerrado, hoy. Sin nada usado y abierto, se anula y se anota de nuevo. */
  private async fechaDe(operador: Operador, lote: LoteCorregible, hoy: string): Promise<string> {
    const { fechas } = this.dependencias;
    const mesAbierto = (await fechas.primerDiaAbierto(operador, lote.fecha)) === null;
    if (mesAbierto && lote.sinUsar) {
      throw new LoteNoSePuedeCorregir('Nada de este lote se ha usado todavía: anúlelo y anótelo de nuevo.');
    }
    return fechaDeAplicacion({ fechaDelLote: lote.fecha, hoy, mesAbierto });
  }
}
