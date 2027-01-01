import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { unidadSegun } from '../../../core/compartido/dominio/unidades-en-frase.js';

/** De dónde viene el faltante: el movimiento que no alcanza y, cuando se sabe, su artículo. */
export interface OrigenDelFaltante {
  movimientoId?: string;
  articuloId?: string;
}

/** Cómo se llama lo que no alcanza. */
export interface ArticuloDeUnError {
  nombre: string;
  unidad: string;
}

const enDias = (fecha: string): string => fecha.split('-').reverse().join('/');

/** De diezmilésimas a como se escribe: `205000n` → «20.5». */
const enUnidades = (diezmilesimas: bigint): string => String(Number(diezmilesimas) / 10_000);

function mensajeDelFaltante(fecha: string, faltante: bigint, articulo?: ArticuloDeUnError): string {
  if (!articulo) return `La existencia quedaría negativa el ${fecha}.`;
  const numero = enUnidades(faltante);
  const verbo = numero === '1' ? 'falta' : 'faltan';
  const cuanto = `el ${enDias(fecha)} ${verbo} ${numero} ${unidadSegun(Number(numero), articulo.unidad)}`;
  return `No alcanza la existencia de «${articulo.nombre}»: ${cuanto}. Anote primero lo que entró o corrija la cantidad.`;
}

/** En algún punto de la línea del tiempo la existencia quedaría negativa (INV-P4: nunca se permite). */
export class ExistenciaNegativa extends ReglaDeNegocioInfringida {
  readonly codigo = 'existencia_negativa';

  constructor(
    readonly fecha: string,
    readonly faltante: bigint,
    readonly origen: OrigenDelFaltante & { articulo?: ArticuloDeUnError } = {},
  ) {
    const { articulo, ...deDonde } = origen;
    super(mensajeDelFaltante(fecha, faltante, articulo), { fecha, faltante: faltante.toString(), ...deDonde });
  }

  /** El mismo error, diciendo de qué artículo se trata (el motor no conoce el artículo). */
  paraElArticulo(articuloId: string, articulo?: ArticuloDeUnError): ExistenciaNegativa {
    return new ExistenciaNegativa(this.fecha, this.faltante, { ...this.origen, articuloId, articulo });
  }
}

/** Un movimiento de valor apunta a una entrada que no tiene capa con existencia. */
export class CapaNoDisponible extends DatoInvalido {
  readonly codigo = 'capa_no_disponible';

  constructor(capaId: string | undefined) {
    super('El valor se aplica a una entrada que ya no tiene existencia.', { capaId });
  }
}

/** No hay de dónde tomar el costo del sobrante: hay que escribirlo a mano. */
export class CostoManualRequerido extends DatoInvalido {
  readonly codigo = 'costo_manual_requerido';

  constructor() {
    super('El artículo no tiene costo de referencia: escriba el costo total del sobrante.');
  }
}

/** La base del reparto suma cero o no hay entradas entre las que repartir. */
export class RepartoInvalido extends DatoInvalido {
  readonly codigo = 'reparto_invalido';

  constructor() {
    super('La base del reparto debe sumar más de cero.');
  }
}

/** Una entrada con reparto no aparece en el recorrido y no se conoce su factor de absorción de partida. */
export class FactorInicialFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'factor_inicial_faltante';

  constructor(entradaId: string) {
    super('El recálculo debe empezar en la entrada más antigua que recibe un reparto.', { entradaId });
  }
}
