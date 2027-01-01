import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VentasSinFacturaAlCorte } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { libroDe } from '../../../dominio/reportes-de-ventas/pendientes-de-factura/en-contabilidad.js';
import {
  totalPendiente,
  ventasConIvaPendiente,
} from '../../../dominio/reportes-de-ventas/pendientes-de-factura/general.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type {
  ConsultasDePendientesDeFactura,
  ContabilidadDeVentasSinFactura,
} from '../../puertos/puertos-de-pendientes-de-factura.js';
import { RECURSO_DE_CAJAS } from '../../ve-todas-las-cajas.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  consultas: Pick<ConsultasDePendientesDeFactura, 'ventas'>;
  contabilidad: ContabilidadDeVentasSinFactura;
  modulos: { activosPara(cuentaId: string): Promise<ReadonlySet<string>> };
}

/** Lo que Contabilidad pregunta al cerrar un mes: cuántas ventas seguían sin factura y con cuánto IVA. */
export class ResponderVentasSinFactura extends CasoDeUsoConFuncion<{ hasta: string }, VentasSinFacturaAlCorte> {
  readonly requisito = exento('Lectura para avisar al cerrar el mes');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { hasta }: { hasta: string }): Promise<VentasSinFacturaAlCorte> {
    const { consultas, contabilidad, modulos } = this.dependencias;
    const conLibro = (await modulos.activosPara(operador.cuentaId)).has('libro-de-ventas');
    // De las cajas que no ve no se sabe: ni se cuenta ni se compara.
    if (!(operador.recursosAlcanceTotal ?? []).includes(RECURSO_DE_CAJAS)) {
      return { completo: false, cuantas: 0, ivaCentavos: 0, conLibro };
    }
    const libro = libroDe(await contabilidad.leer(operador));
    const { suman } = ventasConIvaPendiente(await consultas.ventas(hasta), { libro, hasta });
    const cuantas = suman.filter(({ pendienteCentavos }) => pendienteCentavos > 0).length;
    return { completo: true, cuantas, ivaCentavos: totalPendiente(suman), conLibro };
  }
}
