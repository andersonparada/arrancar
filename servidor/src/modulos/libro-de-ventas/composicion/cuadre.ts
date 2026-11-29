import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ConsultarCuadre } from '../aplicacion/casos-uso/cuadre/consultar-cuadre.js';
import { CuadreControlador } from '../http/cuadre.controlador.js';
import { rutasDelCuadre } from '../http/cuadre.rutas.js';
import { CalendarioDeFeriados } from '../infraestructura/calendario-de-feriados.js';
import { ConsultasDelCuadreDrizzle } from '../infraestructura/persistencia/consultas-del-cuadre.drizzle.js';
import { ControlDePeriodosParaVentasDrizzle } from '../infraestructura/persistencia/control-de-periodos-para-ventas.drizzle.js';

/** Raíz de composición del cuadre SAT contra libro: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCuadreComponidas() {
  return rutasDelCuadre(
    new CuadreControlador(
      new ConsultarCuadre({
        unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
        consultas: new ConsultasDelCuadreDrizzle(),
        control: new ControlDePeriodosParaVentasDrizzle(),
        calendario: new CalendarioDeFeriados(),
      }),
    ),
  );
}
