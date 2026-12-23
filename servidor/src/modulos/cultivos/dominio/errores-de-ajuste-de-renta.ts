import type { ArticuloPorResolver } from './ajuste-de-renta-al-cerrar.js';
import { datosPermitidosDeRenta, type DatosDeRentaEnError } from './errores-de-cierres.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Lo que el cierre pide bajar de la renta propuesta no cabe: no es de un contrato con diferencia, o pasa de lo propuesto. */
export class AjusteDeRentaInvalido extends DatoInvalido {
  readonly codigo = 'ajuste_de_renta_invalido';
}

/** No hay de dónde sacar el valor de mercado con que devengar la renta que falta. */
export class RentaSinValorParaAjustar extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_sin_valor_para_ajustar';

  constructor(detalles: {
    contratoId: string;
    numero: number;
    articuloId?: string;
    articuloNombre?: string;
    unidad?: string;
  }) {
    super(
      `Anote el valor de mercado de la renta del contrato ${detalles.numero} para ajustarla a la cosecha al cerrar.`,
      detalles,
    );
  }
}

/** El contrato no tiene dónde cargar la renta del ajuste: ni devengos con rubro ni el rubro «Arrendamiento». */
export class RentaSinRubroParaAjustar extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_sin_rubro_para_ajustar';

  constructor(detalles: { contratoId: string; numero: number }) {
    super(
      `La renta del contrato ${detalles.numero} necesita un rubro para ajustarse: cree el rubro «Arrendamiento» o devengue su renta antes de cerrar.`,
      detalles,
    );
  }
}

/** Con `ajuste_al_cerrar` en `exigir_manual`, el cierre no ajusta: la renta se corrige antes de cerrar. */
export class RentaPorAjustarAlCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_por_ajustar_al_cerrar';

  constructor(origen: Array<DatosDeRentaEnError & { numero: number }>) {
    const contratos = origen.map((c) => ({ ...datosPermitidosDeRenta(c), numero: c.numero }));
    super(
      `La renta en porcentaje no coincide con la cosecha real en los contratos ${contratos.map((c) => c.numero).join(', ')}: devengue o anule la renta que corresponda antes de cerrar.`,
      { contratos },
    );
  }
}

/** Un contrato cuyo producto hay que confirmar o no se permite, con el texto que lo explica (sin montos). */
export interface RentaPorResolver {
  contratoId: string;
  numero: number;
  estado: ArticuloPorResolver;
  mensaje: string;
}

/** No se cierra mientras haya renta por devengar de un producto distinto del pactado sin confirmar o bloqueado. */
export class ArticuloDeRentaSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor(pendientes: readonly RentaPorResolver[]) {
    super(pendientes.map(({ mensaje }) => mensaje).join(' '), {
      contratos: pendientes.map(({ contratoId, numero }) => ({ contratoId, numero })),
    });
    const bloqueado = pendientes.some(({ estado }) => estado === 'bloqueado');
    this.codigo = bloqueado ? 'articulo_de_renta_distinto' : 'articulo_de_renta_por_confirmar';
  }
}
