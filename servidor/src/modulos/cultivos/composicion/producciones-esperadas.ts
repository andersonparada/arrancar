import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AgregarProduccionEsperada } from '../aplicacion/casos-uso/producciones-esperadas/agregar-produccion-esperada.js';
import type { DependenciasDeProduccionesEsperadas } from '../aplicacion/casos-uso/producciones-esperadas/dependencias-de-producciones-esperadas.js';
import { GuardarProduccionesEsperadas } from '../aplicacion/casos-uso/producciones-esperadas/guardar-producciones-esperadas.js';
import { ListarProduccionesEsperadas } from '../aplicacion/casos-uso/producciones-esperadas/listar-producciones-esperadas.js';
import type { ProduccionEsperadaDto } from '../aplicacion/dto/produccion-esperada.dto.js';
import { columnasDeProduccionesEsperadas } from '../http/producciones-esperadas.columnas.js';
import { ProduccionesEsperadasControlador } from '../http/producciones-esperadas.controlador.js';
import {
  esquemaProduccionEsperada,
  type ProduccionEsperadaSolicitada,
} from '../http/producciones-esperadas.esquemas-http.js';
import { rutasProduccionesEsperadas } from '../http/producciones-esperadas.rutas.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasDeProduccionesEsperadasDrizzle } from '../infraestructura/persistencia/consultas-de-producciones-esperadas.drizzle.js';
import { opcionesDeArticulos } from '../infraestructura/persistencia/opciones-de-articulos.drizzle.js';
import { ReferenciasDeCosechasDrizzle } from '../infraestructura/persistencia/referencias-de-cosechas.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeProduccionesEsperadasDrizzle } from '../infraestructura/persistencia/repositorio-de-producciones-esperadas.drizzle.js';

function dependenciasDeProduccionesEsperadas(): DependenciasDeProduccionesEsperadas {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    ciclos: new RepositorioCiclosDrizzle(),
    consultasDeCiclos: new ConsultasCiclosDrizzle(),
    repositorio: new RepositorioDeProduccionesEsperadasDrizzle(),
    consultas: new ConsultasDeProduccionesEsperadasDrizzle(),
    referencias: new ReferenciasDeCosechasDrizzle(),
  };
}

/** El Excel de un ciclo: cada fila pasa por las mismas reglas que el formulario. */
function intercambioDe(agregar: AgregarProduccionEsperada, listar: ListarProduccionesEsperadas) {
  return (cicloId: string) =>
    crearIntercambio<ProduccionEsperadaDto, ProduccionEsperadaSolicitada>({
      nombre: 'Producción esperada por coproducto',
      columnas: columnasDeProduccionesEsperadas({ articulos: opcionesDeArticulos }),
      validar: validadorDeZod(esquemaProduccionEsperada),
      listar: (operador) => listar.ejecutar(operador, cicloId),
      crear: (operador, produccion) => agregar.ejecutar(operador, { cicloId, produccion }),
    });
}

/** Raíz de composición de la producción esperada por coproducto de los ciclos. */
export function rutasDeProduccionesEsperadas() {
  const dependencias = dependenciasDeProduccionesEsperadas();
  const listar = new ListarProduccionesEsperadas(dependencias);
  const guardar = new GuardarProduccionesEsperadas(dependencias);
  return rutasProduccionesEsperadas(
    new ProduccionesEsperadasControlador({ listar, guardar }),
    intercambioDe(new AgregarProduccionEsperada(guardar, listar), listar),
  );
}
