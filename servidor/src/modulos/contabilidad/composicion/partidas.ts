import { CorrelativosPostgres } from '../../core/compartido/infraestructura/correlativos-postgres.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AbrirRespaldoDePartida } from '../aplicacion/casos-uso/partidas/abrir-respaldo-de-partida.js';
import { AnularPartida } from '../aplicacion/casos-uso/partidas/anular-partida.js';
import { AprobarPartida } from '../aplicacion/casos-uso/partidas/aprobar-partida.js';
import { ListarPartidas, ObtenerPartida } from '../aplicacion/casos-uso/partidas/consultar-partidas.js';
import { ContabilizarPartida } from '../aplicacion/casos-uso/partidas/contabilizar-partida.js';
import { CrearPartida } from '../aplicacion/casos-uso/partidas/crear-partida.js';
import type { DependenciasDePartidas } from '../aplicacion/casos-uso/partidas/dependencias-de-partidas.js';
import { DevolverPartida } from '../aplicacion/casos-uso/partidas/devolver-partida.js';
import { EditarBorrador } from '../aplicacion/casos-uso/partidas/editar-borrador.js';
import { EliminarBorrador } from '../aplicacion/casos-uso/partidas/eliminar-borrador.js';
import { EnviarAAprobar } from '../aplicacion/casos-uso/partidas/enviar-a-aprobar.js';
import { ReversarPartida } from '../aplicacion/casos-uso/partidas/reversar-partida.js';
import { SubirRespaldoDePartida } from '../aplicacion/casos-uso/partidas/subir-respaldo-de-partida.js';
import { PartidasControlador } from '../http/partidas.controlador.js';
import { rutasPartidas } from '../http/partidas.rutas.js';
import { ConfiguracionDePartidasEnConfiguracion } from '../infraestructura/configuracion-de-partidas-en-configuracion.js';
import { ConsultasPartidasDrizzle } from '../infraestructura/persistencia/consultas-partidas.drizzle.js';
import { CuentasParaPartidasDrizzle } from '../infraestructura/persistencia/cuentas-para-partidas.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { RepositorioPartidasDrizzle } from '../infraestructura/persistencia/repositorio-partidas.drizzle.js';
import { RepositorioPeriodosDrizzle } from '../infraestructura/persistencia/repositorio-periodos.drizzle.js';
import { VerificadorDeAuxiliaresDrizzle } from '../infraestructura/persistencia/verificador-de-auxiliares.drizzle.js';

function dependenciasDePartidas(): DependenciasDePartidas {
  const { unidadDeTrabajo, auditoria, reloj, documentos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    documentos,
    // El número de la partida es del ejercicio: se reinicia cada año sin importar la configuración de la empresa.
    correlativos: new CorrelativosPostgres({ aplica: async () => true }),
    partidas: new RepositorioPartidasDrizzle(),
    consultas: new ConsultasPartidasDrizzle(),
    periodos: new RepositorioPeriodosDrizzle(),
    cuentas: new CuentasParaPartidasDrizzle(),
    auxiliares: new VerificadorDeAuxiliaresDrizzle(),
    inicios: new RepositorioIniciosDrizzle(),
    configuracion: new ConfiguracionDePartidasEnConfiguracion(),
  };
}

/** Raíz de composición de las partidas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePartidas() {
  const dependencias = dependenciasDePartidas();
  return rutasPartidas(
    new PartidasControlador({
      listar: new ListarPartidas(dependencias),
      obtener: new ObtenerPartida(dependencias),
      crear: new CrearPartida(dependencias),
      editar: new EditarBorrador(dependencias),
      eliminar: new EliminarBorrador(dependencias),
      enviar: new EnviarAAprobar(dependencias),
      aprobar: new AprobarPartida(dependencias),
      devolver: new DevolverPartida(dependencias),
      contabilizar: new ContabilizarPartida(dependencias),
      anular: new AnularPartida(dependencias),
      reversar: new ReversarPartida(dependencias),
      subirRespaldo: new SubirRespaldoDePartida(dependencias),
      abrirRespaldo: new AbrirRespaldoDePartida(dependencias),
    }),
  );
}
