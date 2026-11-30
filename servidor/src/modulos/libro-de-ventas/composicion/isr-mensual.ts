import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ConsultarIsrMensual } from '../aplicacion/casos-uso/isr-mensual/consultar-isr-mensual.js';
import {
  AnularPagoDeIsrMensual,
  MarcarIsrMensualPagado,
} from '../aplicacion/casos-uso/isr-mensual/pagos-de-isr-mensual.js';
import { IsrMensualControlador } from '../http/isr-mensual.controlador.js';
import { rutasDelIsrMensual } from '../http/isr-mensual.rutas.js';
import { ConfiguracionDeRetencionesEnConfiguracion } from '../infraestructura/configuracion-de-retenciones-en-configuracion.js';
import { ConsultasDelIsrDrizzle } from '../infraestructura/persistencia/consultas-del-isr.drizzle.js';
import { HistorialFiscalParaVentasDrizzle } from '../infraestructura/persistencia/historial-fiscal-para-ventas.drizzle.js';
import { RepositorioDePagosDeIsrDrizzle } from '../infraestructura/persistencia/repositorio-de-pagos-de-isr.drizzle.js';
import { VencimientosDelIsrEnCalendario } from '../infraestructura/vencimientos-del-isr-en-calendario.js';

/** Raíz de composición del ISR mensual: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeIsrMensualComponidas() {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    consultas: new ConsultasDelIsrDrizzle(),
    historial: new HistorialFiscalParaVentasDrizzle(),
    configuracion: new ConfiguracionDeRetencionesEnConfiguracion(),
    pagos: new RepositorioDePagosDeIsrDrizzle(),
    vencimientos: new VencimientosDelIsrEnCalendario(),
  };
  return rutasDelIsrMensual(
    new IsrMensualControlador({
      consultar: new ConsultarIsrMensual(dependencias),
      marcarPagado: new MarcarIsrMensualPagado(dependencias),
      anularPago: new AnularPagoDeIsrMensual(dependencias),
    }),
  );
}
