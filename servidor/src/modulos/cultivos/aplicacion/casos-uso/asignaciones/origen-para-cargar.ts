import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { OrigenDeCompra } from '../../../dominio/asignacion.js';
import { LineaNoAsignable } from '../../../dominio/errores-de-asignaciones.js';
import { exigirOrigenAsignable } from '../../../dominio/reglas-de-asignacion.js';
import type { OrigenesDeCosto, OrigenLeido } from '../../puertos/asignaciones.js';
import { parteDelIva } from './parte-del-iva.js';

/** Lo común de asignar un origen y de marcarlo «ya contado»: candado, reglas y su parte del IVA. */
export class OrigenParaCargar {
  constructor(private readonly origenes: OrigenesDeCosto) {}

  /** Bloquea primero y lee después: lo que se lee ya no cambia hasta que termina la transacción. */
  async bloqueado(origen: OrigenDeCompra, id: string): Promise<OrigenLeido> {
    await this.origenes.bloquear(origen, id);
    const leido = await this.origenes.leer(origen, id);
    if (!leido) throw new RecursoNoEncontrado(origen === 'linea_de_compra' ? 'La línea de la compra' : 'El movimiento');
    if (leido.noAsignableMotivo) throw new LineaNoAsignable(leido.noAsignableMotivo);
    return leido;
  }

  /** @returns lo que quedaba por asignar del origen antes de esto. */
  async exigirReglas(origen: OrigenLeido, destino: { localidadId: string; montoCentavos: number }): Promise<number> {
    const asignado = await this.origenes.asignadoVigente(origen.origen, origen.id);
    const disponibleCentavos = origen.costoCentavos - asignado;
    exigirOrigenAsignable(
      {
        disponibleCentavos,
        localidadId: origen.localidadId,
        conceptoNoAsignable: origen.conceptoNoAsignable,
        pagaJornales: origen.pagaJornales,
      },
      destino,
    );
    return disponibleCentavos;
  }

  /** El IVA de la parte; el ya asignado solo se consulta si la línea trae IVA no acreditable. */
  async ivaDeLaParte(
    origen: OrigenLeido,
    parte: { montoCentavos: number; disponibleCentavos: number },
  ): Promise<number> {
    if (origen.ivaNoAcreditableCentavos <= 0) return 0;
    const yaAsignado = await this.origenes.ivaAsignadoVigente(origen.id);
    const pendiente = Math.max(origen.ivaNoAcreditableCentavos - yaAsignado, 0);
    return parteDelIva(origen, parte.montoCentavos, {
      pendienteCentavos: pendiente,
      completa: parte.montoCentavos === parte.disponibleCentavos,
    });
  }
}
