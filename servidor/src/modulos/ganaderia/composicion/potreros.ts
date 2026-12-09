import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/ganaderia.contratos.js';
import '../../core/contratos/parcelas.contratos.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnimalesEnParcela } from '../aplicacion/casos-uso/potreros/animales-en-parcela.js';
import { GuardarPotrero } from '../aplicacion/casos-uso/potreros/guardar-potrero.js';
import { ListarPotreros } from '../aplicacion/casos-uso/potreros/listar-potreros.js';
import { ObtenerPotrero } from '../aplicacion/casos-uso/potreros/obtener-potrero.js';
import { RechazarParcelaConAnimales } from '../aplicacion/casos-uso/potreros/rechazar-parcela-con-animales.js';
import type { PotreroDto, SolicitudDePotrero } from '../aplicacion/dto/potrero.dto.js';
import { columnasDePotreros } from '../http/potreros.columnas.js';
import { PotrerosControlador } from '../http/potreros.controlador.js';
import { esquemaPotrero } from '../http/potreros.esquemas-http.js';
import { rutasPotreros } from '../http/potreros.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ParcelasDeGanaderiaEnMediador } from '../infraestructura/parcelas-de-ganaderia-en-mediador.js';
import { ConsultasPotrerosDrizzle } from '../infraestructura/persistencia/consultas-potreros.drizzle.js';
import { RepositorioPotrerosDrizzle } from '../infraestructura/persistencia/repositorio-potreros.drizzle.js';

const MODULO = 'ganaderia';

const dependenciasDePotreros = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  reloj: dependenciasCompartidas().reloj,
  repositorio: new RepositorioPotrerosDrizzle(),
  consultas: new ConsultasPotrerosDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  parcelas: new ParcelasDeGanaderiaEnMediador(),
});

type Dependencias = ReturnType<typeof dependenciasDePotreros>;

/** La orden para Cultivos y el panel, y los avisos de Parcelas que Ganadería escucha (con el módulo apagado no se llaman). */
function conectarConElMediador(dependencias: Dependencias): void {
  const animalesEnParcela = new AnimalesEnParcela(dependencias);
  const rechazar = new RechazarParcelaConAnimales(dependencias);
  mediador.atender(MODULO, 'ganaderia.animales_en_parcela', (datos, operador) =>
    animalesEnParcela.ejecutar(operador, datos),
  );
  mediador.escuchar(MODULO, 'parcelas.parcela_por_inactivar', (aviso) => rechazar.alInactivar(aviso));
  mediador.escuchar(MODULO, 'parcelas.parcela_por_eliminar', (aviso) => rechazar.alEliminar(aviso));
}

/** Solo exporta (el potrero nace con su parcela); el Excel lleva la carga de hoy. */
function intercambioDePotreros(listar: ListarPotreros) {
  return crearIntercambio<PotreroDto, SolicitudDePotrero>({
    nombre: 'Potreros',
    columnas: columnasDePotreros(),
    validar: validadorDeZod(esquemaPotrero),
    listar: (operador) => listar.ejecutar(operador),
    crear: () => Promise.reject(new Error('Los potreros no se importan.')),
    soloExportar: true,
  });
}

/** Raíz de composición de los potreros: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePotreros() {
  const dependencias = dependenciasDePotreros();
  conectarConElMediador(dependencias);
  const listar = new ListarPotreros(dependencias);
  const casos = { listar, obtener: new ObtenerPotrero(dependencias), guardar: new GuardarPotrero(dependencias) };
  return rutasPotreros(new PotrerosControlador(casos), intercambioDePotreros(listar));
}
