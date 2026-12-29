import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { montoLegible } from '../../../../core/compartido/dominio/monto-legible.js';
import type {
  AvisoParaLaDeclaracion,
  CifrasParaLaDeclaracion,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import { rangoDelMes, ventasSinFacturaDe, type VentaSinFactura } from '../../../dominio/ventas-sin-factura.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { AjustesSinFactura } from '../../puertos/puertos-de-ventas-sin-factura.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ajustes: AjustesSinFactura;
  modulos: { estanActivos(operador: Operador): Promise<boolean> };
}

function avisoSinFactura(ventas: VentaSinFactura[]): AvisoParaLaDeclaracion[] {
  if (ventas.length === 0) return [];
  const exigible = ventas.reduce((suma, venta) => suma + venta.ivaExigibleCentavos, 0);
  const sinExigir = ventas.filter((venta) => venta.ivaCentavos > 0 && venta.ivaExigibleCentavos === 0).length;
  const partes = [
    `${ventas.length} venta(s) entregada(s) este mes no tienen factura con fecha del mes.`,
    exigible > 0 ? `IVA exigible de esas entregas: ${montoLegible(deCentavos(exigible))}.` : '',
    sinExigir > 0 ? `${sinExigir} es(son) de servicios al crédito, cuyo IVA todavía no es exigible.` : '',
    'Cuentan también como ingreso del mes para el ISR y para el pequeño contribuyente. Ningún libro se mueve solo.',
  ];
  return [{ codigo: 'ventas_sin_factura', mensaje: partes.filter(Boolean).join(' '), cantidad: ventas.length }];
}

const avisoDe = (
  cantidad: number,
  codigo: AvisoParaLaDeclaracion['codigo'],
  mensaje: string,
): AvisoParaLaDeclaracion[] => (cantidad > 0 ? [{ codigo, mensaje: `${cantidad} ${mensaje}`, cantidad }] : []);

/**
 * Responde a `cifras_para_la_declaracion` con lo que falta de factura electrónica; sin cifras, porque nada de esto entra
 * en los libros. Quien factura en el portal o sin factura electrónica no recibe ningún aviso.
 */
export class ResponderAvisosDeFacturacion extends CasoDeUsoConFuncion<{ periodo: string }, CifrasParaLaDeclaracion> {
  readonly requisito = exento('Lectura para avisar antes de declarar');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { periodo }: { periodo: string }): Promise<CifrasParaLaDeclaracion> {
    const respuesta = { modulo: 'cuentas-por-cobrar', clave: 'sin_factura', cifras: [] };
    const { ajustes, modulos } = this.dependencias;
    if (!(await modulos.estanActivos(operador)) || !(await ajustes.certificaDesdeLaVenta())) return respuesta;
    const rango = rangoDelMes(periodo.slice(0, 7));
    const ventas = ventasSinFacturaDe(await ajustes.lineasSinFactura(rango));
    const rechazadas = ventas.filter((venta) => venta.estadoFiscal === 'rechazado').length;
    const avisos = [
      ...avisoSinFactura(ventas),
      ...avisoDe(rechazadas, 'facturas_rechazadas', 'factura(s) del mes quedaron rechazadas.'),
      ...avisoDe(await ajustes.sinConfirmar(rango), 'facturas_sin_confirmar', 'factura(s) del mes sin confirmar.'),
      ...avisoDe(
        await ajustes.anulacionesEnTramite(rango),
        'anulaciones_en_tramite',
        'anulación(es) de facturas del mes pedida(s) al certificador que todavía no terminan.',
      ),
    ];
    return { ...respuesta, avisos };
  }
}
