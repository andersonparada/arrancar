import '../../core/contratos/parcelas.contratos.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AnularCiclo } from '../aplicacion/casos-uso/ciclos/anular-ciclo.js';
import { CrearCiclo } from '../aplicacion/casos-uso/ciclos/crear-ciclo.js';
import { CrearCicloDeExcel } from '../aplicacion/casos-uso/ciclos/crear-ciclo-de-excel.js';
import { EliminarCiclo } from '../aplicacion/casos-uso/ciclos/eliminar-ciclo.js';
import { EditarCiclo } from '../aplicacion/casos-uso/ciclos/editar-ciclo.js';
import { ListarCiclos } from '../aplicacion/casos-uso/ciclos/listar-ciclos.js';
import { ListarFilasDeCiclos } from '../aplicacion/casos-uso/ciclos/listar-filas-de-ciclos.js';
import { ObtenerCiclo } from '../aplicacion/casos-uso/ciclos/obtener-ciclo.js';
import { RegistrarSiembra } from '../aplicacion/casos-uso/ciclos/registrar-siembra.js';
import { AtenderAvisosDeParcelas } from '../aplicacion/casos-uso/avisos/atender-avisos-de-parcelas.js';
import type { FilaDeCicloDto, SolicitudDeFilaDeCiclo } from '../aplicacion/dto/ciclo.dto.js';
import { columnasDeCiclos } from '../http/ciclos.columnas.js';
import { CiclosControlador } from '../http/ciclos.controlador.js';
import { esquemaFilaDeCiclo } from '../http/ciclos.esquemas-http.js';
import { rutasCiclos } from '../http/ciclos.rutas.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import { ConsultasDestinosDrizzle } from '../infraestructura/persistencia/consultas-destinos.drizzle.js';
import {
  opcionesDeLocalidades,
  opcionesDeParcelas,
  opcionesDePlantaciones,
} from '../infraestructura/persistencia/opciones-de-referencias.drizzle.js';
import {
  CargarFilaDeCiclo,
  type FilaDeCicloCargada,
} from '../aplicacion/casos-uso/carga-inicial/cargar-fila-de-ciclo.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { casoDeCargaDeSaldoInicial } from './carga-inicial.js';
import { dependenciasDeCiclos, piezasDeSiembras } from './siembras.js';

type Piezas = ReturnType<typeof piezasDeSiembras>;

/** Los cuatro avisos de Parcelas: Cultivos impide lo que dejaría un ciclo o una plantación sin su parcela. */
export function escucharAvisosDeParcelas(piezas: Piezas): void {
  const avisos = new AtenderAvisosDeParcelas({
    ocupacion: piezas.ocupacion,
    parcelas: piezas.parcelas,
    tierra: piezas.tierra,
    superficies: piezas.conversor,
    candados: piezas.candados,
  });
  mediador.escuchar('cultivos', 'parcelas.parcela_por_inactivar', (aviso, operador) =>
    avisos.porInactivar(operador, aviso),
  );
  mediador.escuchar('cultivos', 'parcelas.parcela_por_eliminar', (aviso, operador) =>
    avisos.porEliminar(operador, aviso),
  );
  mediador.escuchar('cultivos', 'parcelas.uso_por_cerrar', (aviso, operador) => avisos.usoPorCerrar(operador, aviso));
  mediador.escuchar('cultivos', 'parcelas.superficie_por_cambiar', (aviso, operador) =>
    avisos.superficiePorCambiar(operador, aviso),
  );
}

/** Los casos de uso de los ciclos, para que las plantaciones abran el suyo de formación. */
export function casosDeUsoDeCiclos(piezas: Piezas) {
  const dependencias = dependenciasDeCiclos(piezas);
  return {
    dependencias,
    listar: new ListarCiclos(dependencias),
    obtener: new ObtenerCiclo(dependencias),
    crear: new CrearCiclo(dependencias),
    editar: new EditarCiclo(dependencias),
    sembrar: new RegistrarSiembra(dependencias),
    anular: new AnularCiclo(dependencias),
    eliminar: new EliminarCiclo(dependencias),
  };
}

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeCiclos(casos: ReturnType<typeof casosDeUsoDeCiclos>) {
  const filas = new ListarFilasDeCiclos(casos.dependencias);
  const cargaInicial = new CargarFilaDeCiclo(casos.sembrar, casoDeCargaDeSaldoInicial());
  const deExcel = new CrearCicloDeExcel(casos.dependencias, { crear: casos.crear, editar: casos.editar, cargaInicial });
  return crearIntercambio<FilaDeCicloDto, SolicitudDeFilaDeCiclo>({
    nombre: 'Ciclos',
    columnas: columnasDeCiclos({
      rubros: opcionesDe(new ConsultasRubrosDrizzle(), 'nombre'),
      localidades: opcionesDeLocalidades,
      cultivos: opcionesDe(new ConsultasCultivosDrizzle(), 'nombre'),
      destinos: opcionesDe(new ConsultasDestinosDrizzle(), 'nombre'),
      plantaciones: opcionesDePlantaciones,
      parcelas: opcionesDeParcelas,
    }),
    validar: validadorDeZod(esquemaFilaDeCiclo),
    listar: (operador) => filas.ejecutar(operador),
    crear: (operador, solicitud) => deExcel.ejecutar(operador, solicitud),
    avisarDeFila: (_solicitud, creado) => (creado as FilaDeCicloCargada).avisos,
  });
}

/** Raíz de composición de los ciclos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCiclos() {
  const piezas = piezasDeSiembras();
  escucharAvisosDeParcelas(piezas);
  const casos = casosDeUsoDeCiclos(piezas);
  return rutasCiclos(new CiclosControlador(casos), intercambioDeCiclos(casos));
}
