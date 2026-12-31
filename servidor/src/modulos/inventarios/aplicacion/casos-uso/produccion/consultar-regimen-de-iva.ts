import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { sinDebitoFiscal } from '../../../dominio/factura-del-faltante.js';
import type { DatosFiscalesParaIva } from '../../puertos/entorno-de-ajustes.js';

type Orden = OrdenesEntreModulos['inventarios.regimen_de_iva_en'];

/** La orden `inventarios.regimen_de_iva_en`: si en esa fecha hay débito de IVA. */
export class ConsultarRegimenDeIva {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; fiscal: DatosFiscalesParaIva }) {}

  ejecutar(operador: Operador, { fecha }: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, fiscal } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      conDebito: !sinDebitoFiscal(await fiscal.regimenDeIvaEn(fecha)),
    }));
  }
}
