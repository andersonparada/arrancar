import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Lo que ocupa una parcela y por eso impide reabrir: un ciclo o una plantación con su siembra. */
export interface OcupanteDeParcela {
  tipo: 'ciclo' | 'plantacion';
  codigo: string;
  desde: string;
}

const lista = (ocupantes: readonly OcupanteDeParcela[]): string =>
  ocupantes.map((o) => `${o.tipo === 'ciclo' ? 'ciclo' : 'plantación'} ${o.codigo} desde ${o.desde}`).join('; ');

/** Reabrir dejaría el área de la parcela doblemente ocupada entre la siembra y el cierre que se revierte. */
export class ParcelaOcupadaAlReabrir extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_ocupada_al_reabrir';

  constructor(entrada: { parcela: string; ocupantes: readonly OcupanteDeParcela[] }) {
    super(
      `No se puede reabrir: la parcela ${entrada.parcela} ya está ocupada (${lista(entrada.ocupantes)}). Anule o ajuste esa siembra, o cierre el otro ciclo, antes de reabrir.`,
      {
        parcela: entrada.parcela,
        ocupantes: entrada.ocupantes.map(({ tipo, codigo, desde }) => ({ tipo, codigo, desde })),
      },
    );
  }
}

/** Una plantación perdida no se reabre si su parcela ya tiene otra plantación: es una regla física del terreno. */
export class PlantacionNuevaEnLaParcela extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_nueva_en_la_parcela';

  constructor(entrada: { parcela: string; plantacion: string; desde: string }) {
    super(
      `La parcela ${entrada.parcela} ya tiene la plantación ${entrada.plantacion} sembrada el ${entrada.desde}; anule o ajuste esa siembra antes de reabrir.`,
      entrada,
    );
  }
}

/** Con `cultivos.cierre.reabrir_con_parcela_ocupada` en `rechazar`, un anual no se reabre si su parcela tiene otro ocupante posterior. */
export class ReaperturaRechazadaPorConfiguracion extends ReglaDeNegocioInfringida {
  readonly codigo = 'reapertura_con_parcela_ocupada';

  constructor(entrada: { parcela: string; ocupantes: readonly OcupanteDeParcela[] }) {
    super(
      `La empresa no permite reabrir un ciclo cuya parcela ${entrada.parcela} ya tiene otro ocupante (${lista(entrada.ocupantes)}).`,
      {
        parcela: entrada.parcela,
        ocupantes: entrada.ocupantes.map(({ tipo, codigo, desde }) => ({ tipo, codigo, desde })),
      },
    );
  }
}

/** El ciclo reabierto no admite hechos posteriores a la siembra de quien ocupa ahora su parcela. */
export class HechoPosteriorAlOcupanteNuevo extends ReglaDeNegocioInfringida {
  readonly codigo = 'hecho_posterior_a_la_nueva_siembra';

  constructor(entrada: { fecha: string; ocupanteDesde: string }) {
    super(
      `El ciclo se reabrió con su parcela ya ocupada desde el ${entrada.ocupanteDesde}: no admite hechos del ${entrada.fecha}. Use una fecha anterior o cierre el ciclo otra vez.`,
      entrada,
    );
  }
}
