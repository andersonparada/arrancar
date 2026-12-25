import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeEstados } from '../aplicacion/casos-uso/estados/dependencias-de-estados.js';
import { VerBalanceGeneral } from '../aplicacion/casos-uso/estados/ver-balance-general.js';
import { VerCambiosEnElPatrimonio } from '../aplicacion/casos-uso/estados/ver-cambios-en-el-patrimonio.js';
import { VerEstadoDeResultados } from '../aplicacion/casos-uso/estados/ver-estado-de-resultados.js';
import { VerFlujoDeEfectivo } from '../aplicacion/casos-uso/estados/ver-flujo-de-efectivo.js';
import { VerLibroDeInventarios } from '../aplicacion/casos-uso/estados/ver-libro-de-inventarios.js';
import { EstadosControlador } from '../http/estados.controlador.js';
import { rutasEstados } from '../http/estados.rutas.js';
import { ConfiguracionDeMarcoEnConfiguracion } from '../infraestructura/configuracion-de-marco-en-configuracion.js';
import { ConsultasDeEstadosDrizzle } from '../infraestructura/persistencia/consultas-de-estados.drizzle.js';
import { RepositorioDeMarcosDrizzle } from '../infraestructura/persistencia/repositorio-de-marcos.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';

/** Lo que leen los estados financieros; lo usan también sus exportaciones. */
export function dependenciasDeEstados(): DependenciasDeEstados {
  return {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    consultas: new ConsultasDeEstadosDrizzle(),
    inicios: new RepositorioIniciosDrizzle(),
    marcos: new RepositorioDeMarcosDrizzle(),
    configuracion: new ConfiguracionDeMarcoEnConfiguracion(),
  };
}

/** Raíz de composición de los estados financieros y del Libro de Inventarios. */
export function rutasDeEstados() {
  const dependencias = dependenciasDeEstados();
  return rutasEstados(
    new EstadosControlador({
      balance: new VerBalanceGeneral(dependencias),
      resultados: new VerEstadoDeResultados(dependencias),
      flujo: new VerFlujoDeEfectivo(dependencias),
      patrimonio: new VerCambiosEnElPatrimonio(dependencias),
      inventarios: new VerLibroDeInventarios(dependencias),
    }),
  );
}
