import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CatalogoDeCerradosParaSubproductos } from '../aplicacion/casos-uso/catalogos/ciclos-cerrados-para-subproductos.js';
import { ObtenerCatalogosDeCultivos } from '../aplicacion/casos-uso/catalogos/obtener-catalogos-de-cultivos.js';
import { rutasDeCatalogos } from '../http/catalogos.rutas.js';
import { ConfiguracionDeCosechasEnConfiguracion } from '../infraestructura/configuracion-de-cosechas-en-configuracion.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import { ConsultasDeReferenciasDeSiembraDrizzle } from '../infraestructura/persistencia/consultas-de-referencias-de-siembra.drizzle.js';
import { ConsultasDeBodegasParaCosecharDrizzle } from '../infraestructura/persistencia/consultas-de-bodegas-para-cosechar.drizzle.js';
import { ConsultasDeProductosDeCultivoDrizzle } from '../infraestructura/persistencia/consultas-de-productos-de-cultivo.drizzle.js';
import { ConsultasDestinosDrizzle } from '../infraestructura/persistencia/consultas-destinos.drizzle.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { ConsultasTiposDeLaborDrizzle } from '../infraestructura/persistencia/consultas-tipos-de-labor.drizzle.js';
import { ConsultasVariedadesDrizzle } from '../infraestructura/persistencia/consultas-variedades.drizzle.js';
import { avisoDeGanado, siembraDeCatalogos } from './semillas.js';

/** Raíz de composición de las listas para elegir de las ventanas de Cultivos. */
export const rutasDeCatalogosDeCultivos = () => {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  const productos = new ConsultasDeProductosDeCultivoDrizzle();
  return rutasDeCatalogos(
    new ObtenerCatalogosDeCultivos({
      unidadDeTrabajo,
      siembra: siembraDeCatalogos(),
      referencias: new ConsultasDeReferenciasDeSiembraDrizzle(),
      cultivos: new ConsultasCultivosDrizzle(),
      variedades: new ConsultasVariedadesDrizzle(),
      destinos: new ConsultasDestinosDrizzle(),
      rubros: new ConsultasRubrosDrizzle(),
      tiposDeLabor: new ConsultasTiposDeLaborDrizzle(),
      ciclos: new ConsultasCiclosDrizzle(),
      productos,
      bodegasParaCosechar: new ConsultasDeBodegasParaCosecharDrizzle(),
      cerrados: new CatalogoDeCerradosParaSubproductos({
        configuracion: new ConfiguracionDeCosechasEnConfiguracion(),
        reloj,
        productos,
      }),
    }),
    avisoDeGanado(),
  );
};
