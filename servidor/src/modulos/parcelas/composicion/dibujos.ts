import { rutasDelModulo } from '../../core/modulos-sistema/rutas-del-modulo.js';
import { AnularDibujo, MostrarDibujoEnElPlano } from '../aplicacion/casos-uso/dibujos/cambiar-dibujo.js';
import { ConvertirTablaDeCoordenadas } from '../aplicacion/casos-uso/dibujos/convertir-tabla.js';
import { LeerArchivoDeKml } from '../aplicacion/casos-uso/dibujos/leer-archivo-de-kml.js';
import { ListarDibujos } from '../aplicacion/casos-uso/dibujos/listar-dibujos.js';
import { ObtenerPlano } from '../aplicacion/casos-uso/dibujos/obtener-plano.js';
import { RegistrarDibujo } from '../aplicacion/casos-uso/dibujos/registrar-dibujo.js';
import type { DependenciasDeParcelas } from '../aplicacion/casos-uso/parcelas/dependencias-de-parcelas.js';
import { DibujosControlador } from '../http/dibujos.controlador.js';
import { rutasDibujos } from '../http/dibujos.rutas.js';
import { FigurasControlador } from '../http/figuras.controlador.js';
import { rutasFiguras } from '../http/figuras.rutas.js';
import { LectorDeKmlConXmldom } from '../infraestructura/xml/lector-de-kml.xmldom.js';

function rutasDeLasFiguras(dependencias: DependenciasDeParcelas) {
  return rutasFiguras(
    new FigurasControlador({
      leerKml: new LeerArchivoDeKml(dependencias, new LectorDeKmlConXmldom()),
      convertirTabla: new ConvertirTablaDeCoordenadas(dependencias),
    }),
  );
}

function rutasDeLosGuardados(dependencias: DependenciasDeParcelas) {
  return rutasDibujos(
    new DibujosControlador({
      listar: new ListarDibujos(dependencias),
      registrar: new RegistrarDibujo(dependencias),
      mostrarEnElPlano: new MostrarDibujoEnElPlano(dependencias),
      anular: new AnularDibujo(dependencias),
      plano: new ObtenerPlano(dependencias),
    }),
  );
}

export const rutasDeDibujos = (dependencias: DependenciasDeParcelas) =>
  rutasDelModulo([rutasDeLosGuardados(dependencias), rutasDeLasFiguras(dependencias)]);
