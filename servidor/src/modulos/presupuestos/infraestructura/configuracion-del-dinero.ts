import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDelDinero } from '../aplicacion/puertos/lecturas-del-dinero.js';
import { CALCULAR_IMPUESTOS, RESTO_QUE_SE_IGNORA } from '../configuracion.js';
import type { Parametros } from '../dominio/dinero/entrada.js';
import type { Tasas } from '../dominio/dinero/impuestos.js';

const obtener = <Valor>(clave: string, { cuentaId, empresaId }: Operador) =>
  configuracion.lector.obtener<Valor>(clave, { cuentaId, empresaId });

/** Las tasas son las de los libros de compras y de ventas: la ley es una sola y soporte la cambia en un lugar. */
export class ConfiguracionDelDineroEnConfiguracion implements ConfiguracionDelDinero {
  async parametros(operador: Operador): Promise<Parametros> {
    const resto = await obtener<number>(RESTO_QUE_SE_IGNORA, operador);
    return {
      restoQueSeIgnora: aCentavos(resto.toFixed(2)),
      calcularImpuestos: await obtener<boolean>(CALCULAR_IMPUESTOS, operador),
    };
  }

  async tasas(operador: Operador): Promise<Tasas> {
    const tasa = (clave: string) => obtener<number>(clave, operador);
    const limite = await tasa('libro-de-compras.retenciones_isr.limite_primer_tramo');
    return {
      iva: await tasa('libro-de-compras.iva.tasa'),
      pequeno: await tasa('libro-de-compras.iva.tasa_de_pequeno_contribuyente'),
      ict: await tasa('libro-de-ventas.ict.tasa_general'),
      ictExportacion: await tasa('libro-de-ventas.ict.tasa_exportacion'),
      isrPrimerTramo: await tasa('libro-de-compras.retenciones_isr.tasa_primer_tramo'),
      isrExcedente: await tasa('libro-de-compras.retenciones_isr.tasa_excedente'),
      isrLimiteCentavos: aCentavos(limite.toFixed(2)),
    };
  }
}
