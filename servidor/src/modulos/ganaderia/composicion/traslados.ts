import { crearRevisorDelCierre } from './cierre.js';
import { controladorDeDocumentos } from './salidas.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/ganaderia.contratos.js';
import { AnularTraslado } from '../aplicacion/casos-uso/traslados/anular-traslado.js';
import { ListarTraslados } from '../aplicacion/casos-uso/traslados/listar-traslados.js';
import { ObtenerTraslado } from '../aplicacion/casos-uso/traslados/obtener-traslado.js';
import { Trasladar } from '../aplicacion/casos-uso/traslados/trasladar.js';
import { TrasladosControlador } from '../http/traslados.controlador.js';
import { rutasTraslados } from '../http/traslados.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ParcelasDeGanaderiaEnMediador } from '../infraestructura/parcelas-de-ganaderia-en-mediador.js';
import { ConsultasTrasladosDrizzle } from '../infraestructura/persistencia/consultas-traslados.drizzle.js';
import { MovimientosDelHatoDrizzle } from '../infraestructura/persistencia/movimientos-del-hato.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { ConsultasInstalacionesDrizzle } from '../infraestructura/persistencia/consultas-instalaciones.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RetirosDeLotesDrizzle } from '../infraestructura/persistencia/lotes-en-retiro.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import { RepositorioRegistrosDiariosDrizzle } from '../infraestructura/persistencia/repositorio-registros-diarios.drizzle.js';
import { RepositorioTrasladosDrizzle } from '../infraestructura/persistencia/repositorio-traslados.drizzle.js';
import { RestitucionesDeTrasladosDrizzle } from '../infraestructura/persistencia/restituciones-de-traslados.drizzle.js';

const dependenciasDeTraslados = () => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    correlativos: compartidas.correlativos,
    publicadorDeEventos: compartidas.publicadorDeEventos,
    cierre: crearRevisorDelCierre(),
    repositorio: new RepositorioTrasladosDrizzle(),
    consultas: new ConsultasTrasladosDrizzle(),
    movimientos: new MovimientosDelHatoDrizzle(),
    restituciones: new RestitucionesDeTrasladosDrizzle(),
    lotes: new RepositorioLotesDrizzle(),
    instalaciones: new ConsultasInstalacionesDrizzle(),
    libro: new RepositorioMovimientosDeLoteDrizzle(),
    retiros: new RetirosDeLotesDrizzle(),
    registros: new RepositorioRegistrosDiariosDrizzle(),
    localidades: new LocalidadesVisiblesDrizzle(),
    parcelas: new ParcelasDeGanaderiaEnMediador(),
    configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  };
};

/** Raíz de composición de los traslados: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeTraslados() {
  const dependencias = dependenciasDeTraslados();
  const casos = {
    listar: new ListarTraslados(dependencias),
    obtener: new ObtenerTraslado(dependencias),
    trasladar: new Trasladar(dependencias),
    anular: new AnularTraslado(dependencias),
  };
  return rutasTraslados(new TrasladosControlador(casos), controladorDeDocumentos());
}
