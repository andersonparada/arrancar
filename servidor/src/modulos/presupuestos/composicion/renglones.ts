import { configuracion } from '../../core/configuracion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ListarCambios } from '../aplicacion/casos-uso/cambios/listar-cambios.js';
import { AgregarNoPrevisto } from '../aplicacion/casos-uso/cambios/agregar-no-previsto.js';
import { RegistrarCambio } from '../aplicacion/casos-uso/cambios/registrar-cambio.js';
import { ActualizarRenglon } from '../aplicacion/casos-uso/renglones/actualizar-renglon.js';
import { AgregarRenglon } from '../aplicacion/casos-uso/renglones/agregar-renglon.js';
import { EliminarRenglon } from '../aplicacion/casos-uso/renglones/eliminar-renglon.js';
import { GuardarRenglonesEnLote } from '../aplicacion/casos-uso/renglones/guardar-renglones-en-lote.js';
import { ListarRenglones } from '../aplicacion/casos-uso/renglones/listar-renglones.js';
import type { RenglonDto } from '../aplicacion/dto/presupuesto.dto.js';
import { EXIGIR_MOTIVO } from '../configuracion.js';
import { esquemaRenglon, type RenglonSolicitado } from '../http/presupuestos.esquemas-http.js';
import { COLUMNAS_SOLO_AL_EXPORTAR, columnasDeRenglones } from '../http/renglones.columnas.js';
import { RenglonesControlador } from '../http/renglones.controlador.js';
import { rutasRenglones } from '../http/renglones.rutas.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { RepositorioRubrosDrizzle } from '../infraestructura/persistencia/repositorio-rubros.drizzle.js';
import { dependenciasDePresupuestos } from './dependencias.js';

const exigirMotivo = ({ cuentaId, empresaId }: Operador) =>
  configuracion.lector.obtener<boolean>(EXIGIR_MOTIVO, { cuentaId, empresaId });

/** En Excel solo se eligen los rubros activos. */
const rubrosActivos = () => {
  const consultas = new ConsultasRubrosDrizzle();
  return opcionesDe({ listar: async () => (await consultas.listar()).filter((rubro) => rubro.activo) }, 'nombre');
};

function intercambioDeRenglones(agregar: AgregarRenglon, listar: ListarRenglones) {
  return (presupuestoId: string) =>
    crearIntercambio<RenglonDto, RenglonSolicitado>({
      nombre: 'Renglones',
      columnas: columnasDeRenglones(rubrosActivos()),
      columnasSoloAlExportar: COLUMNAS_SOLO_AL_EXPORTAR,
      validar: validadorDeZod(esquemaRenglon),
      listar: (operador) => listar.ejecutar(operador, presupuestoId),
      crear: (operador, solicitud) => agregar.ejecutar(operador, { presupuestoId, solicitud }),
    });
}

/** Raíz de composición de los renglones y los cambios de un presupuesto. */
export function rutasDeRenglones() {
  const dependencias = { ...dependenciasDePresupuestos(), rubros: new RepositorioRubrosDrizzle() };
  const casos = {
    agregar: new AgregarRenglon(dependencias),
    actualizar: new ActualizarRenglon(dependencias),
    eliminar: new EliminarRenglon(dependencias),
    cambiar: new RegistrarCambio({ ...dependencias, exigirMotivo }),
    noPrevisto: new AgregarNoPrevisto({ ...dependencias, exigirMotivo }),
    cambios: new ListarCambios(dependencias),
    lote: new GuardarRenglonesEnLote(dependencias),
  };
  const excel = intercambioDeRenglones(casos.agregar, new ListarRenglones(dependencias));
  return rutasRenglones(new RenglonesControlador(casos), excel);
}
