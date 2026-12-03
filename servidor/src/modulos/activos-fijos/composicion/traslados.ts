import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AbrirBoletaFirmada } from '../aplicacion/casos-uso/traslados/abrir-boleta-firmada.js';
import { AnularTraslado } from '../aplicacion/casos-uso/traslados/anular-traslado.js';
import { ObtenerBoleta } from '../aplicacion/casos-uso/traslados/obtener-boleta.js';
import { SubirBoletaFirmada } from '../aplicacion/casos-uso/traslados/subir-boleta-firmada.js';
import { TrasladarActivos } from '../aplicacion/casos-uso/traslados/trasladar-activos.js';
import { TrasladosControlador } from '../http/traslados.controlador.js';
import { rutasTraslados } from '../http/traslados.rutas.js';
import { RepositorioBoletasFirmadasDrizzle } from '../infraestructura/persistencia/repositorio-boletas-firmadas.drizzle.js';
import { CierresDrizzle } from '../infraestructura/persistencia/cierres.drizzle.js';
import { ConsultasActivosDrizzle } from '../infraestructura/persistencia/consultas-activos.drizzle.js';
import { ConsultasInventariosDrizzle } from '../infraestructura/persistencia/consultas-inventarios.drizzle.js';
import { ConsultasTrasladosDrizzle } from '../infraestructura/persistencia/consultas-traslados.drizzle.js';
import { RepositorioActivosDrizzle } from '../infraestructura/persistencia/repositorio-activos.drizzle.js';
import { RepositorioClasesDrizzle } from '../infraestructura/persistencia/repositorio-clases.drizzle.js';
import { RepositorioTrasladosDrizzle } from '../infraestructura/persistencia/repositorio-traslados.drizzle.js';
import { UbicacionesEnEmpresas } from '../infraestructura/persistencia/ubicaciones-en-empresas.drizzle.js';
import { separadorDePartes } from './divisiones.js';

function dependenciasDeTraslados() {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    correlativos: compartidas.correlativos,
    reloj: compartidas.reloj,
    documentos: compartidas.documentos,
    publicadorEventos: compartidas.publicadorDeEventos,
    repositorio: new RepositorioActivosDrizzle(),
    consultas: new ConsultasActivosDrizzle(),
    clases: new RepositorioClasesDrizzle(),
    ubicaciones: new UbicacionesEnEmpresas(),
    cierres: new CierresDrizzle(),
    traslados: new RepositorioTrasladosDrizzle(),
    consultasDeTraslados: new ConsultasTrasladosDrizzle(),
    boletasFirmadas: new RepositorioBoletasFirmadasDrizzle(),
    separador: separadorDePartes(),
    consultasDeInventarios: new ConsultasInventariosDrizzle(),
  };
}

/** Raíz de composición de los traslados y sus boletas. */
export function rutasDeTraslados() {
  const dependencias = dependenciasDeTraslados();
  return rutasTraslados(
    new TrasladosControlador({
      trasladar: new TrasladarActivos(dependencias),
      anular: new AnularTraslado(dependencias),
      obtenerBoleta: new ObtenerBoleta(dependencias),
      subirFirmada: new SubirBoletaFirmada(dependencias),
      abrirFirmada: new AbrirBoletaFirmada(dependencias),
    }),
  );
}
