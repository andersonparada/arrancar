import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeReportes } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import { VerAuxiliarPorTercero } from '../aplicacion/casos-uso/reportes/ver-auxiliar-por-tercero.js';
import { VerBalanceDeComprobacion } from '../aplicacion/casos-uso/reportes/ver-balance-de-comprobacion.js';
import { VerCuadraturas } from '../aplicacion/casos-uso/reportes/ver-cuadraturas.js';
import { VerDiario } from '../aplicacion/casos-uso/reportes/ver-diario.js';
import { VerHechosSinPartida } from '../aplicacion/casos-uso/reportes/ver-hechos-sin-partida.js';
import { VerMayor } from '../aplicacion/casos-uso/reportes/ver-mayor.js';
import { VerPartidasPorOrigen } from '../aplicacion/casos-uso/reportes/ver-partidas-por-origen.js';
import { catalogoDeReglasDeContabilizacion } from '../dominio/hechos/reglas-de-contabilizacion.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasReportes } from '../http/reportes.rutas.js';
import { ConsultasDeHechosSinPartidaDrizzle } from '../infraestructura/persistencia/consultas-de-hechos-sin-partida.drizzle.js';
import { ConsultasDePartidasPorOrigenDrizzle } from '../infraestructura/persistencia/consultas-de-partidas-por-origen.drizzle.js';
import { ConsultasDeSaldosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos.drizzle.js';
import { ConsultasDelAuxiliarDrizzle } from '../infraestructura/persistencia/consultas-del-auxiliar.drizzle.js';
import { ConsultasDelDiarioDrizzle } from '../infraestructura/persistencia/consultas-del-diario.drizzle.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';
import { SaldosDeLosModulosEnMediador } from '../infraestructura/saldos-de-los-modulos-en-mediador.js';

/** Raíz de composición de los reportes: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeReportes() {
  const dependencias: DependenciasDeReportes = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    diario: new ConsultasDelDiarioDrizzle(),
    saldos: new ConsultasDeSaldosDrizzle(),
    auxiliar: new ConsultasDelAuxiliarDrizzle(),
    hechosSinPartida: new ConsultasDeHechosSinPartidaDrizzle(),
    origenes: new ConsultasDePartidasPorOrigenDrizzle(),
    modulos: new SaldosDeLosModulosEnMediador(),
    enlaces: new ResolutorDeEnlacesDrizzle(),
    nombresDeEventos: catalogoDeReglasDeContabilizacion().nombres,
    ...{ inicios: new RepositorioIniciosDrizzle(), cargaInicial: new CargaInicialEnMediador() },
  };
  return rutasReportes(
    new ReportesControlador({
      diario: new VerDiario(dependencias),
      mayor: new VerMayor(dependencias),
      balance: new VerBalanceDeComprobacion(dependencias),
      auxiliar: new VerAuxiliarPorTercero(dependencias),
      hechosSinPartida: new VerHechosSinPartida(dependencias),
      origenes: new VerPartidasPorOrigen(dependencias),
      cuadraturas: new VerCuadraturas(dependencias),
    }),
  );
}
