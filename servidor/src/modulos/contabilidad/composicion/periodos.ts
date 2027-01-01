import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CerrarPeriodo } from '../aplicacion/casos-uso/cierre/cerrar-periodo.js';
import type { DependenciasDeCierre } from '../aplicacion/casos-uso/cierre/dependencias-de-cierre.js';
import { ListarPeriodos } from '../aplicacion/casos-uso/cierre/listar-periodos.js';
import { ReabrirPeriodo } from '../aplicacion/casos-uso/cierre/reabrir-periodo.js';
import { RegenerarPeriodo } from '../aplicacion/casos-uso/cierre/regenerar-periodo.js';
import { RevisarCierre } from '../aplicacion/casos-uso/cierre/revisar-cierre.js';
import { VariacionEnEspera } from '../aplicacion/casos-uso/cierre/variacion-en-espera.js';
import { ReprocesarHechos } from '../aplicacion/casos-uso/hechos/reprocesar-hechos.js';
import { PeriodosControlador } from '../http/periodos.controlador.js';
import { rutasPeriodos } from '../http/periodos.rutas.js';
import { AvisoDeVariacionEnConfiguracion } from '../infraestructura/aviso-de-variacion-en-configuracion.js';
import { ConfiguracionDeMarcoEnConfiguracion } from '../infraestructura/configuracion-de-marco-en-configuracion.js';
import { ModulosActivosEnRegistro } from '../infraestructura/modulos-activos-en-registro.js';
import { RepositorioDeMarcosDrizzle } from '../infraestructura/persistencia/repositorio-de-marcos.drizzle.js';
import { SaldosDeLosModulosEnMediador } from '../infraestructura/saldos-de-los-modulos-en-mediador.js';
import { ConsultasDelCierreDrizzle } from '../infraestructura/persistencia/consultas-del-cierre.drizzle.js';
import { CuentasParaPartidasDrizzle } from '../infraestructura/persistencia/cuentas-para-partidas.drizzle.js';
import { NumeracionDelDiarioDrizzle } from '../infraestructura/persistencia/numeracion-del-diario.drizzle.js';
import { PartidasAutomaticasDelPeriodoDrizzle } from '../infraestructura/persistencia/partidas-automaticas-del-periodo.drizzle.js';
import { PeriodosDelCierreDrizzle } from '../infraestructura/persistencia/periodos-del-cierre.drizzle.js';
import { PoliticasDeContabilizacionEnConfiguracion } from '../infraestructura/politicas-de-contabilizacion-en-configuracion.js';
import { AvisosDeLosModulosEnMediador } from '../infraestructura/avisos-de-modulos-en-mediador.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';
import { SaldosDePeriodoDrizzle } from '../infraestructura/persistencia/saldos-de-periodo.drizzle.js';
import { VentasSinFacturaEnMediador } from '../infraestructura/ventas-sin-factura-en-mediador.js';
import { dependenciasDeHechos } from './hechos.js';

/** Lo que el cierre pregunta a los demás módulos. */
const lecturasDeOtrosModulos = () => ({
  modulos: new SaldosDeLosModulosEnMediador(),
  avisosDeModulos: new AvisosDeLosModulosEnMediador(),
  ventasSinFactura: new VentasSinFacturaEnMediador(),
});

export function dependenciasDeCierre() {
  const hechos = dependenciasDeHechos();
  const cierre: DependenciasDeCierre = {
    ...dependenciasCompartidas(),
    inicios: new RepositorioIniciosDrizzle(),
    periodos: new PeriodosDelCierreDrizzle(),
    saldos: new SaldosDePeriodoDrizzle(),
    diario: new NumeracionDelDiarioDrizzle(),
    consultas: new ConsultasDelCierreDrizzle(),
    politicas: new PoliticasDeContabilizacionEnConfiguracion(),
    ...lecturasDeOtrosModulos(),
    enlaces: new ResolutorDeEnlacesDrizzle(),
    cuentas: new CuentasParaPartidasDrizzle(),
    reprocesador: new ReprocesarHechos(hechos),
    marcos: new RepositorioDeMarcosDrizzle(),
    configuracionDeMarco: new ConfiguracionDeMarcoEnConfiguracion(),
    modulosActivos: new ModulosActivosEnRegistro(),
    variacionEnEspera: new VariacionEnEspera(hechos, new AvisoDeVariacionEnConfiguracion()),
    nombresDeEventos: hechos.catalogo.nombres,
  };
  return { cierre, hechos };
}

/** Raíz de composición del cierre mensual: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePeriodos() {
  const { cierre, hechos } = dependenciasDeCierre();
  return rutasPeriodos(
    new PeriodosControlador({
      listar: new ListarPeriodos(cierre),
      revisar: new RevisarCierre(cierre),
      cerrar: new CerrarPeriodo(cierre),
      reabrir: new ReabrirPeriodo(cierre),
      regenerar: new RegenerarPeriodo({
        ...cierre,
        automaticas: new PartidasAutomaticasDelPeriodoDrizzle(),
        hechos: hechos.hechos,
        partidas: hechos.partidas,
        consultasDePartidas: hechos.consultas,
      }),
    }),
  );
}
