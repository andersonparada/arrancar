import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { BajaInvalida } from '../../../dominio/errores-de-baja.js';
import { CAUSAS_DE_BAJA, type CausaDeBaja } from '../../../dominio/tipos-de-baja.js';
import type { RegistradorDeBajas } from '../bajas/registrador-de-bajas.js';
import type { LectorDeOrigen } from '../../puertos/lector-de-origen.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';

/** Lo que manda el módulo de origen (la orden `activos-fijos.dar_de_baja`). */
export interface BajaDeOrigenPedida {
  modulo: string;
  origenId: string;
  fecha: string;
  causa: string;
  descripcion: string;
  autorizadaPor: string;
}

function causaValida(causa: string): CausaDeBaja {
  const conocida = CAUSAS_DE_BAJA.find((candidata) => candidata === causa);
  if (!conocida || conocida === 'venta')
    throw new BajaInvalida('La causa de la baja no es válida (la venta se registra con sus datos de venta).');
  return conocida;
}

export class DarDeBajaDeOrigen {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      origen: LectorDeOrigen;
      registrador: RegistradorDeBajas;
    },
  ) {}

  /**
   * Da de baja el activo que creó el módulo de origen (la plantación retirada), con el acta de siempre. El activo se
   * busca por el módulo y el id de origen **juntos**; es el único camino para dar de baja un activo ajeno.
   * @throws RecursoNoEncontrado si no hay activo de ese módulo y origen (o no se ve): no dice más.
   * @throws BajaInvalida si la causa no vale o es la venta; y los errores de dar de baja (mes cerrado, no está en uso…).
   */
  ejecutar(operador: Operador, pedido: BajaDeOrigenPedida): Promise<{ activoId: string; bajaId: string }> {
    const { unidadDeTrabajo, origen, registrador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const causa = causaValida(pedido.causa);
      const activo = await origen.activoDeOrigenBloqueando({ modulo: pedido.modulo, origenId: pedido.origenId });
      if (!activo) throw new RecursoNoEncontrado('El activo de origen');
      const { id } = activo.instantanea();
      const { fecha, descripcion, autorizadaPor } = pedido;
      const solicitud = {
        ...{ activoId: id.valor, fecha, causa, descripcion, autorizadaPor },
        ...{ destinoDelBien: null, numeroDeDenuncia: null, inventarioId: null, venta: null },
      };
      const baja = await registrador.ejecutar(operador, solicitud, { desdeOrigen: true });
      return { activoId: id.valor, bajaId: baja.id };
    });
  }
}
